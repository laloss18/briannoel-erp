import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  FilterDateInput,
  FilterRangeSlider,
  FilterSelect,
} from "@/components/ui/filter-drawer";

describe("FilterDrawer controls", () => {
  it("FilterSelect opens SearchableListPopover, selects option, and shows clear X when non-default", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <FilterSelect
        id="test-select"
        label="Estado del pedido"
        value="todos"
        defaultValue="todos"
        options={[
          { id: "todos", label: "Todos los estados" },
          { id: "captado", label: "Por aprobar" },
          { id: "entregado", label: "Entregado" },
        ]}
        onChange={onChange}
      />,
    );

    expect(screen.queryByLabelText("Limpiar Estado del pedido")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Estado del pedido" }));
    expect(screen.getByRole("listbox", { name: "Opciones de Estado del pedido" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("option", { name: "Entregado" }));
    expect(onChange).toHaveBeenCalledWith("entregado");

    rerender(
      <FilterSelect
        id="test-select"
        label="Estado del pedido"
        value="entregado"
        defaultValue="todos"
        options={[
          { id: "todos", label: "Todos los estados" },
          { id: "captado", label: "Por aprobar" },
          { id: "entregado", label: "Entregado" },
        ]}
        onChange={onChange}
      />,
    );

    const clearBtn = screen.getByLabelText("Limpiar Estado del pedido");
    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenCalledWith("todos");
  });

  it("FilterDateInput opens InlineCalendar popover, selects date, and clears with X", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <FilterDateInput id="test-date" label="Desde" value="" onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Desde" }));
    expect(screen.getByRole("dialog", { name: "Calendario para Desde" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hoy" }));
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));

    rerender(
      <FilterDateInput id="test-date" label="Desde" value="2026-12-11" onChange={onChange} />,
    );
    expect(screen.getByText("11/12/2026")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Limpiar Desde"));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("FilterRangeSlider updates min and max score points and resets to full range", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <FilterRangeSlider
        label="Score crediticio"
        min={0}
        max={100}
        step={5}
        valueMin={0}
        valueMax={100}
        onChange={onChange}
      />,
    );

    expect(screen.getByText("Todos (0–100 pts)")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Score crediticio mínimo"), {
      target: { value: "40" },
    });
    expect(onChange).toHaveBeenCalledWith(40, 100);

    rerender(
      <FilterRangeSlider
        label="Score crediticio"
        min={0}
        max={100}
        step={5}
        valueMin={40}
        valueMax={85}
        onChange={onChange}
      />,
    );
    expect(screen.getByText("40 – 85 pts")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Restablecer Score crediticio"));
    expect(onChange).toHaveBeenCalledWith(0, 100);
  });
});
