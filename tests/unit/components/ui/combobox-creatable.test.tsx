import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ComboboxCreatable } from "@/components/ui/combobox-creatable";

describe("ComboboxCreatable", () => {
  const options = [
    { value: "p-1", label: "Molinos Carabobo", sublabel: "J-3049102" },
    { value: "p-2", label: "Distribuidora Central", sublabel: "J-1029384" },
    { value: "p-3", label: "Empaques Industriales", sublabel: "J-9988776" },
  ];

  it("renders with selected option label and opens dropdown on focus", () => {
    const handleChange = vi.fn();
    render(
      <ComboboxCreatable
        options={options}
        value="p-1"
        onChange={handleChange}
        placeholder="Seleccionar proveedor"
      />,
    );

    const input = screen.getByRole("combobox");
    expect(input).toHaveValue("Molinos Carabobo");

    fireEvent.focus(input);
    expect(screen.getByText("Distribuidora Central")).toBeInTheDocument();
    expect(screen.getByText("Empaques Industriales")).toBeInTheDocument();
  });

  it("filters options by search query in real time", () => {
    const handleChange = vi.fn();
    render(
      <ComboboxCreatable
        options={options}
        value=""
        onChange={handleChange}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Empaques" } });

    expect(screen.getByText("Empaques Industriales")).toBeInTheDocument();
    expect(screen.queryByText("Molinos Carabobo")).not.toBeInTheDocument();
  });

  it("calls onChange when an option is clicked", () => {
    const handleChange = vi.fn();
    render(
      <ComboboxCreatable
        options={options}
        value=""
        onChange={handleChange}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);

    const optionBtn = screen.getByText("Distribuidora Central");
    fireEvent.click(optionBtn);

    expect(handleChange).toHaveBeenCalledWith("p-2");
  });

  it("shows quick create button when query does not match, and triggers onCreate", async () => {
    const handleChange = vi.fn();
    const handleCreate = vi.fn().mockResolvedValue("p-new-99");

    render(
      <ComboboxCreatable
        options={options}
        value=""
        onChange={handleChange}
        onCreate={handleCreate}
        createLabel="Crear proveedor"
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Trigo Express" } });

    const createBtn = screen.getByRole("button", {
      name: /crear proveedor "trigo express"/i,
    });
    expect(createBtn).toBeInTheDocument();

    fireEvent.click(createBtn);
    expect(handleCreate).toHaveBeenCalledWith("Trigo Express");

    await waitFor(() => {
      expect(handleChange).toHaveBeenCalledWith("p-new-99");
    });
  });

  it("clears selected value when clicking the clear X button and hides chevron while selected", () => {
    const handleChange = vi.fn();
    const { rerender } = render(
      <ComboboxCreatable
        options={options}
        value="p-1"
        onChange={handleChange}
      />,
    );

    const clearBtn = screen.getByLabelText("Limpiar selección");
    expect(clearBtn).toBeInTheDocument();
    expect(screen.queryByLabelText("Desplegar opciones")).not.toBeInTheDocument();

    fireEvent.click(clearBtn);
    expect(handleChange).toHaveBeenCalledWith("");

    rerender(
      <ComboboxCreatable
        options={options}
        value=""
        onChange={handleChange}
      />,
    );
    expect(screen.queryByLabelText("Limpiar selección")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Desplegar opciones")).toBeInTheDocument();
  });

  it("navigates options and selects using keyboard Enter and Arrow keys", () => {
    const handleChange = vi.fn();
    render(
      <ComboboxCreatable
        options={options}
        value=""
        onChange={handleChange}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(handleChange).toHaveBeenCalledWith("p-2");
  });
});
