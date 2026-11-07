import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExchangeRateModal } from "@/components/exchange-rate/exchange-rate-modal";

const mockCreateTasa = vi.fn();

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    getTasaActual: vi.fn().mockResolvedValue({
      id: "tasa-actual",
      fecha: "2026-10-26",
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: 45.0,
      fuente: "BCV",
      created_at: "2026-10-26T10:00:00Z",
    }),
    createTasa: (input: { tasa: number; moneda_origen?: "USD" | "EUR"; fuente?: "BCV" | "manual" }) =>
      mockCreateTasa(input),
  }),
}));

describe("ExchangeRateModal", () => {
  it("displays current rate and allows saving a new rate", async () => {
    mockCreateTasa.mockResolvedValue({
      id: "tasa-new",
      fecha: "2026-10-26",
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: 48.2,
      fuente: "BCV",
      created_at: "2026-10-26T10:00:00Z",
    });

    const onActualizado = vi.fn();
    render(
      <ExchangeRateModal
        open={true}
        onClose={() => {}}
        tasaActual={45.0}
        onActualizado={onActualizado}
      />,
    );

    expect(await screen.findByText(/actual: 45/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/nueva tasa/i);
    fireEvent.change(input, { target: { value: "48.2" } });

    const btn = screen.getByRole("button", { name: /actualizar tasa/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockCreateTasa).toHaveBeenCalledWith({
        tasa: 48.2,
        moneda_origen: "USD",
        fuente: "BCV",
      });
      expect(onActualizado).toHaveBeenCalled();
    });
  });
});
