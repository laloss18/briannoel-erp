import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BarraConciliacionLote } from "./barra-conciliacion-lote";

describe("BarraConciliacionLote", () => {
  it("muestra la cantidad seleccionada y el monto total en USD", () => {
    render(
      <BarraConciliacionLote
        cantidadSeleccionada={3}
        totalSeleccionadoUsd={150}
        procesando={false}
        onVerificar={vi.fn()}
        onDeseleccionar={vi.fn()}
      />
    );

    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("$150.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /verificar seleccionados/i })).toBeInTheDocument();
  });

  it("llama a onVerificar al pulsar el botón de confirmación", () => {
    const onVerificar = vi.fn();
    render(
      <BarraConciliacionLote
        cantidadSeleccionada={2}
        totalSeleccionadoUsd={80}
        procesando={false}
        onVerificar={onVerificar}
        onDeseleccionar={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: /verificar seleccionados/i });
    fireEvent.click(btn);
    expect(onVerificar).toHaveBeenCalledTimes(1);
  });

  it("llama a onDeseleccionar al pulsar Deseleccionar", () => {
    const onDeseleccionar = vi.fn();
    render(
      <BarraConciliacionLote
        cantidadSeleccionada={2}
        totalSeleccionadoUsd={80}
        procesando={false}
        onVerificar={vi.fn()}
        onDeseleccionar={onDeseleccionar}
      />
    );

    const btn = screen.getByRole("button", { name: /deseleccionar/i });
    fireEvent.click(btn);
    expect(onDeseleccionar).toHaveBeenCalledTimes(1);
  });
});
