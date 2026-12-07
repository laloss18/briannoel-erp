import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import StockPage from "@/app/(app)/stock/page";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-super", name: "Silvia Supervisor", role: "supervisor" },
    ready: true,
  }),
}));

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    listStock: async () => [
      {
        id: "stock-1",
        supervisor_id: "u-super",
        tipo_movimiento: "carga",
        cantidad: 150,
        notas: "Carga inicial de almacén",
        fecha: "2026-10-22T08:00:00Z",
        deleted_at: null,
        created_at: "2026-10-22T08:00:00Z",
        updated_at: "2026-10-22T08:00:00Z",
      },
    ],
    listProfiles: async () => [
      { id: "u-super", name: "Silvia Supervisor", role: "supervisor", activo: true },
    ],
    listPremios: async () => [],
  }),
}));

describe("StockPage", () => {
  it("displays hero with current stock and operation buttons", async () => {
    render(<StockPage />);
    expect(await screen.findByText("150")).toBeInTheDocument();
    expect(screen.getAllByText(/unidades/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /cargar stock/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /descargar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /transferir/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ajuste manual/i })).toBeInTheDocument();
  });
});
