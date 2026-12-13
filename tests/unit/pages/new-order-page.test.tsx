import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import NuevoPedidoPage from "@/app/(app)/pedidos/nuevo/page";
import * as sessionModule from "@/lib/session/session-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("NewOrderPage - Multi-product", () => {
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
      authMode: "mock",
      signIn: vi.fn(),
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });
  });

  it("renders compact product row, opens Add Product sheet with searchable list, and adds multiple products", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByText("Productos del pedido")).toBeInTheDocument();
    }, { timeout: 4000 });

    expect(
      screen.getByRole("button", { name: /Editar producto Galletas Trigo de Oro/i }),
    ).toBeInTheDocument();

    // Add a second product via "+ Agregar producto" sheet
    fireEvent.click(screen.getByRole("button", { name: "Agregar producto" }));
    expect(screen.getByRole("heading", { name: "Agregar producto" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Producto/i }));
    fireEvent.change(screen.getByLabelText("Buscar producto"), { target: { value: "Chocolate" } });
    fireEvent.click(screen.getByRole("option", { name: /Chocolate/i }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));

    expect(screen.getByRole("button", { name: /Editar producto Galletas Trigo de Oro Chocolate/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ordenar" })).toBeInTheDocument();
  }, 15000);

  it("shows quick search filter when order scales beyond 5 products", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByText("Productos del pedido")).toBeInTheDocument();
    }, { timeout: 4000 });

    // Add 5 more products (total 6)
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Agregar producto" }));
      fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    }

    const filterInput = screen.getByLabelText("Buscar en productos del pedido");
    expect(filterInput).toBeInTheDocument();

    fireEvent.change(filterInput, { target: { value: "inexistente" } });
    expect(screen.getByText(/Ningún producto coincide/i)).toBeInTheDocument();
  }, 15000);

  it("compacts customer section 1 without open suggestions when empty, and shows direct 'Nuevo' button", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/buscar cliente por nombre/i)).toBeInTheDocument();
    });

    expect(screen.queryByText("Doña Carmen — Almacén La Esquina")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /nuevo/i })).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/buscar cliente por nombre/i);
    fireEvent.change(searchInput, { target: { value: "Carmen" } });

    await waitFor(() => {
      expect(screen.getByText(/Doña Carmen/i)).toBeInTheDocument();
    });
  }, 15000);

  it("updates financial summary when editing unit price inside the product editor sheet", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByText("3. Resumen financiero")).toBeInTheDocument();
    });

    expect(screen.getByText("Cantidad de unidades")).toBeInTheDocument();

    // Open Edit Product sheet, switch to unit price mode via chip, and set unit price to 3.50 via keypad
    fireEvent.click(screen.getByRole("button", { name: /Editar producto/i }));
    fireEvent.click(screen.getByRole("button", { name: /c\/u/i }));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Coma decimal" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Listo" }));

    await waitFor(() => {
      expect(screen.getAllByText("$3.50").length).toBeGreaterThan(0);
    });
  }, 15000);

  it("renders compact commercial condition chips (IVA, Credit Days, Discount) and allows quick-preset updates", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByTestId("chip-iva")).toBeInTheDocument();
      expect(screen.getByTestId("chip-dias-credito")).toBeInTheDocument();
      expect(screen.getByTestId("chip-descuento")).toBeInTheDocument();
    });

    expect(screen.getByTestId("chip-iva")).toHaveTextContent(/IVA\s*16%/);
    expect(screen.getByTestId("chip-dias-credito")).toHaveTextContent(/Plazo\s*15 d/);
    expect(screen.getByTestId("chip-descuento")).toHaveTextContent(/Descuento\s*\$0/);

    fireEvent.click(screen.getByTestId("chip-iva"));
    const exentoBtn = await screen.findByRole("button", { name: /0% Exento/i });
    fireEvent.click(exentoBtn);
    expect(screen.getByTestId("chip-iva")).toHaveTextContent(/IVA\s*0%/);

    fireEvent.click(screen.getByTestId("chip-dias-credito"));
    const days21Btn = await screen.findByRole("button", { name: "21d" });
    fireEvent.click(days21Btn);
    expect(screen.getByTestId("chip-dias-credito")).toHaveTextContent(/Plazo\s*21 d/);

    fireEvent.click(screen.getByTestId("chip-descuento"));
    const desc2Btn = await screen.findByRole("button", { name: "$2" });
    fireEvent.click(desc2Btn);
    expect(screen.getByTestId("chip-descuento")).toHaveTextContent(/Descuento\s*-\$2\.00/);
  }, 15000);
});
