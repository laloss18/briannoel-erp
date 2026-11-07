import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";

describe("FilterSearchBar", () => {
  it("renders search input with placeholder and calls onChange when typing", () => {
    const onChange = vi.fn();
    render(
      <FilterSearchBar
        value=""
        onChange={onChange}
        placeholder="Cliente, cédula o teléfono"
        searchAriaLabel="Buscar clientes"
      />,
    );

    const input = screen.getByPlaceholderText("Cliente, cédula o teléfono");
    expect(input).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "Abasto" } });
    expect(onChange).toHaveBeenCalledWith("Abasto");
  });

  it("renders filter button when onOpenFilters is passed and handles clicks", () => {
    const onOpen = vi.fn();
    render(
      <FilterSearchBar
        value=""
        onChange={() => {}}
        onOpenFilters={onOpen}
        activeFilterCount={2}
      />,
    );

    const btn = screen.getByRole("button", { name: /Filtros \(2 activos\)/i });
    expect(btn).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    fireEvent.click(btn);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("renders clear button when value has text and clears on click", () => {
    const onChange = vi.fn();
    render(
      <FilterSearchBar
        value="Mi busqueda"
        onChange={onChange}
      />,
    );

    const clearBtn = screen.getByRole("button", { name: "Limpiar búsqueda" });
    expect(clearBtn).toBeInTheDocument();

    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenCalledWith("");
  });
});
