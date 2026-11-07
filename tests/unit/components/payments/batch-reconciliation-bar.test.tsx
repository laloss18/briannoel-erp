import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BatchReconciliationBar } from "@/components/payments/batch-reconciliation-bar";

describe("BatchReconciliationBar", () => {
  it("displays selected count and total USD amount", () => {
    render(
      <BatchReconciliationBar
        cantidadSeleccionada={3}
        totalSeleccionadoUsd={150}
        procesando={false}
        onVerificar={vi.fn()}
        onDeseleccionar={vi.fn()}
      />,
    );

    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("$150.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /verificar seleccionados/i })).toBeInTheDocument();
  });

  it("calls onVerificar when clicking confirmation button", () => {
    const onVerificar = vi.fn();
    render(
      <BatchReconciliationBar
        cantidadSeleccionada={2}
        totalSeleccionadoUsd={80}
        procesando={false}
        onVerificar={onVerificar}
        onDeseleccionar={vi.fn()}
      />,
    );

    const btn = screen.getByRole("button", { name: /verificar seleccionados/i });
    fireEvent.click(btn);
    expect(onVerificar).toHaveBeenCalledTimes(1);
  });

  it("calls onDeseleccionar when clicking Deseleccionar", () => {
    const onDeseleccionar = vi.fn();
    render(
      <BatchReconciliationBar
        cantidadSeleccionada={2}
        totalSeleccionadoUsd={80}
        procesando={false}
        onVerificar={vi.fn()}
        onDeseleccionar={onDeseleccionar}
      />,
    );

    const btn = screen.getByRole("button", { name: /deseleccionar/i });
    fireEvent.click(btn);
    expect(onDeseleccionar).toHaveBeenCalledTimes(1);
  });
});
