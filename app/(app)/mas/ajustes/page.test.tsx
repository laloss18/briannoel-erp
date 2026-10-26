import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AjustesPage from "./page";

const mockUpdateConfigClave = vi.fn();

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-owner", name: "Luis Dueño", email: "luis@briannoel.local", role: "owner" },
    updateUser: vi.fn(),
  }),
}));

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    getPerfil: async () => ({
      id: "u-owner",
      name: "Luis Dueño",
      email: "luis@briannoel.local",
      phone: "04122003719",
      role: "owner",
    }),
    listProfiles: async () => [],
    getConfig: async () => [
      { id: "c-1", clave: "precio_unitario_credito", valor: 2.5, descripcion: null },
      { id: "c-2", clave: "precio_unitario_contado", valor: 2.0, descripcion: null },
    ],
    updateConfigClave: (...args: [string, number | string | boolean]) =>
      mockUpdateConfigClave(...args),
  }),
}));

describe("AjustesPage", () => {
  it("muestra el apartado de precios de productos para owner y permite modificarlos", async () => {
    mockUpdateConfigClave.mockResolvedValue({ id: "c-1", clave: "test", valor: 3 });

    render(<AjustesPage />);

    expect(await screen.findByText(/precios de venta de productos/i)).toBeInTheDocument();
    expect(screen.getByText(/galletas trigo de oro 90g/i)).toBeInTheDocument();

    const creditoInput = screen.getByLabelText(/precio a crédito/i);
    const contadoInput = screen.getByLabelText(/precio a contado/i);

    expect(creditoInput).toHaveValue(2.5);
    expect(contadoInput).toHaveValue(2);

    fireEvent.change(creditoInput, { target: { value: "3.00" } });
    fireEvent.change(contadoInput, { target: { value: "2.50" } });

    const btn = screen.getByRole("button", { name: /guardar precios/i });
    fireEvent.click(btn);

    expect(await screen.findByText(/precios actualizados exitosamente/i)).toBeInTheDocument();
    expect(mockUpdateConfigClave).toHaveBeenCalledWith("precio_unitario_credito", 3);
    expect(mockUpdateConfigClave).toHaveBeenCalledWith("precio_unitario_contado", 2.5);
  });
});
