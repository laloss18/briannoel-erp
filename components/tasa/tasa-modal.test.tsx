import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TasaModal } from "./tasa-modal";

const mockCreateTasa = vi.fn();

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    createTasa: (input: { tasa: number; fuente?: "BCV" | "manual" }) => mockCreateTasa(input),
  }),
}));

describe("TasaModal", () => {
  it("muestra la tasa actual y permite registrar una nueva tasa", async () => {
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
      <TasaModal
        open={true}
        onClose={() => {}}
        tasaActual={45.0}
        onActualizado={onActualizado}
      />,
    );

    expect(screen.getByText(/actual: 45/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/nueva tasa/i);
    fireEvent.change(input, { target: { value: "48.2" } });

    const btn = screen.getByRole("button", { name: /actualizar tasa/i });
    fireEvent.click(btn);

    expect(mockCreateTasa).toHaveBeenCalledWith({
      tasa: 48.2,
      fuente: "BCV",
    });
  });
});
