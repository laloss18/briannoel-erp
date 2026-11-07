import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import GestionProductosPage from "@/app/(app)/mas/productos/page";
import * as sessionModule from "@/lib/session/session-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ProductsPage", () => {
  beforeEach(() => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: {
        id: "00000000-0000-4000-8000-0000000000f1",
        role: "owner",
        name: "María Pérez",
        phone: "+584121112233",
        email: "maria.perez@briannoel.com",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      ready: true,
      signIn: vi.fn(),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });
  });

  it("renders product catalog with base prices and SKUs", async () => {
    render(<GestionProductosPage />);

    await waitFor(() => {
      expect(screen.getByText("Catálogo de Productos")).toBeInTheDocument();
    });

    expect(screen.getByText("Galletas Trigo de Oro 90g")).toBeInTheDocument();
    expect(screen.getByText("GTO-90")).toBeInTheDocument();
    expect(screen.getAllByText("$2.00").length).toBeGreaterThan(0);
  });

  it("opens modal to create a new product", async () => {
    render(<GestionProductosPage />);

    await waitFor(() => {
      expect(screen.getByText("Catálogo de Productos")).toBeInTheDocument();
    });

    const newBtn = screen.getByRole("button", { name: /nuevo producto/i });
    fireEvent.click(newBtn);

    expect(screen.getByRole("heading", { name: "Nuevo Producto" })).toBeInTheDocument();
    expect(screen.getByLabelText(/nombre del producto/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/código \/ sku/i)).toBeInTheDocument();
  });
});
