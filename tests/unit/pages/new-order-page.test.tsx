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
      signIn: vi.fn(),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });
  });

  it("renders order products section and allows adding multiple line items", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByText("Productos del pedido")).toBeInTheDocument();
    }, { timeout: 4000 });

    expect(screen.getByDisplayValue(/Galletas Trigo de Oro/i)).toBeInTheDocument();

    const addBtn = screen.getByRole("button", { name: /agregar producto/i });
    fireEvent.click(addBtn);

    expect(screen.getAllByRole("button", { name: /quitar renglón/i }).length).toBe(2);
  }, 15000);

  it("compacts customer section 1 without open suggestions when empty, and shows direct 'Nuevo' button", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/buscar cliente por nombre/i)).toBeInTheDocument();
    });

    // Verify suggestions are NOT shown when field is empty
    expect(screen.queryByText("Doña Carmen — Almacén La Esquina")).not.toBeInTheDocument();

    // Verify direct 'Nuevo' button is present
    expect(screen.getByRole("button", { name: /nuevo/i })).toBeInTheDocument();

    // Type query to show matching suggestions
    const searchInput = screen.getByPlaceholderText(/buscar cliente por nombre/i);
    fireEvent.change(searchInput, { target: { value: "Carmen" } });

    await waitFor(() => {
      expect(screen.getByText(/Doña Carmen/i)).toBeInTheDocument();
    });
  }, 15000);

  it("reflects entered line item unit price and quantity in financial summary with accounting format", async () => {
    render(<NuevoPedidoPage />);

    await waitFor(() => {
      expect(screen.getByText("3. Resumen financiero")).toBeInTheDocument();
    });

    // Check quantity row is displayed
    expect(screen.getByText("Cantidad de unidades")).toBeInTheDocument();

    // Change unit price on Renglón #1
    const priceInput = screen.getByPlaceholderText("2.00");
    fireEvent.change(priceInput, { target: { value: "3.50" } });

    // Financial summary must reflect $3.50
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

    // 1. Check default labels
    expect(screen.getByText("IVA: 16%")).toBeInTheDocument();
    expect(screen.getByText("Plazo: 15 d")).toBeInTheDocument();
    expect(screen.getByText("Sin descuento")).toBeInTheDocument();

    // 2. Click IVA chip to toggle to 0% Exento
    fireEvent.click(screen.getByTestId("chip-iva"));
    const exentoBtn = await screen.findByRole("button", { name: /0% Exento/i });
    fireEvent.click(exentoBtn);

    expect(screen.getByText("IVA: 0%")).toBeInTheDocument();

    // 3. Click Credit Days chip to select 21d
    fireEvent.click(screen.getByTestId("chip-dias-credito"));
    const days21Btn = await screen.findByRole("button", { name: "21d" });
    fireEvent.click(days21Btn);

    expect(screen.getByText("Plazo: 21 d")).toBeInTheDocument();

    // 4. Click Discount chip to select $2
    fireEvent.click(screen.getByTestId("chip-descuento"));
    const desc2Btn = await screen.findByRole("button", { name: "$2" });
    fireEvent.click(desc2Btn);

    expect(screen.getByText("Desc: -$2.00")).toBeInTheDocument();
  }, 15000);
});
