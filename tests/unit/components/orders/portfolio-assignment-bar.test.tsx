import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioAssignmentBar } from "@/components/orders/portfolio-assignment-bar";

describe("PortfolioAssignmentBar", () => {
  it("renders nothing when cantidadSeleccionada is 0", () => {
    const { container } = render(
      <PortfolioAssignmentBar
        cantidadSeleccionada={0}
        totalSeleccionadoUsd={0}
        onAsignar={vi.fn()}
        onDeseleccionar={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders count, amount, and buttons when selection is active", () => {
    const onAsignar = vi.fn();
    const onDeseleccionar = vi.fn();

    render(
      <PortfolioAssignmentBar
        cantidadSeleccionada={3}
        totalSeleccionadoUsd={45.5}
        onAsignar={onAsignar}
        onDeseleccionar={onDeseleccionar}
      />,
    );

    expect(screen.getByText("3 deudas seleccionadas")).toBeInTheDocument();
    expect(screen.getByText(/\$45/)).toBeInTheDocument();

    const assignBtn = screen.getByRole("button", { name: /Asignar a cobrador/i });
    fireEvent.click(assignBtn);
    expect(onAsignar).toHaveBeenCalledTimes(1);

    const deselectBtn = screen.getByRole("button", { name: /Deseleccionar/i });
    fireEvent.click(deselectBtn);
    expect(onDeseleccionar).toHaveBeenCalledTimes(1);
  });

  it("displays loading state when procesando is true", () => {
    render(
      <PortfolioAssignmentBar
        cantidadSeleccionada={1}
        totalSeleccionadoUsd={15}
        procesando={true}
        onAsignar={vi.fn()}
        onDeseleccionar={vi.fn()}
      />,
    );

    expect(screen.getByText("Asignando...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Asignando/i })).toBeDisabled();
  });
});
