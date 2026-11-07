import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import GestionZonasPage from "@/app/(app)/mas/zonas/page";
import * as sessionModule from "@/lib/session/session-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ZonesPage", () => {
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

  it("renders CardMenu context menu for each zone card", async () => {
    render(<GestionZonasPage />);

    await waitFor(() => {
      expect(screen.getByText("Gestión de Zonas")).toBeInTheDocument();
    });

    const menuButtons = screen.getAllByRole("button", { name: /más opciones/i });
    expect(menuButtons.length).toBeGreaterThan(0);

    fireEvent.click(menuButtons[0]);

    expect(screen.getByText("Editar")).toBeInTheDocument();
    expect(screen.getByText("Eliminar")).toBeInTheDocument();
  }, 15000);
});
