import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AjustesPage from "@/app/(app)/ajustes/page";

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
      { id: "c-3", clave: "umbral_cierre_manual_usd", valor: 1.5, descripcion: null },
    ],
    listTasas: async () => [],
    getTasaActual: async () => null,
    updateConfigClave: (...args: [string, number | string | boolean]) =>
      mockUpdateConfigClave(...args),
  }),
}));

describe("SettingsPage", () => {
  it("displays manual close write-off threshold section and hides product prices (managed in catalog)", async () => {
    mockUpdateConfigClave.mockResolvedValue({ id: "c-3", clave: "umbral_cierre_manual_usd", valor: 2.0 });

    render(<AjustesPage />);

    expect(screen.queryByText(/precios de venta de productos/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^usuarios \(/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/cierre manual de pedidos y condonación/i)).toBeInTheDocument();

    const thresholdInput = screen.getByLabelText(/umbral máximo de condonación/i);
    await waitFor(() => expect(thresholdInput).toHaveValue(1.5));

    fireEvent.change(thresholdInput, { target: { value: "2.00" } });

    const btn = screen.getByRole("button", { name: /guardar umbral/i });
    fireEvent.click(btn);

    expect(await screen.findByText(/umbral de cierre manual actualizado exitosamente/i)).toBeInTheDocument();
    expect(mockUpdateConfigClave).toHaveBeenCalledWith("umbral_cierre_manual_usd", 2);
  });
});
