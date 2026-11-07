import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NumericKeypad } from "@/components/ui/numeric-keypad";

describe("NumericKeypad", () => {
  it("renders all keys and triggers onDigit with the pressed numbers", () => {
    const handleDigit = vi.fn();
    const handleBackspace = vi.fn();
    const handleClear = vi.fn();
    const handleSubmit = vi.fn();

    render(
      <NumericKeypad
        onDigit={handleDigit}
        onBackspace={handleBackspace}
        onClear={handleClear}
        onSubmit={handleSubmit}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Doble cero" }));

    expect(handleDigit).toHaveBeenCalledWith("1");
    expect(handleDigit).toHaveBeenCalledWith("5");
    expect(handleDigit).toHaveBeenCalledWith("00");
  });

  it("handles backspace and clear", () => {
    const handleDigit = vi.fn();
    const handleBackspace = vi.fn();
    const handleClear = vi.fn();

    render(
      <NumericKeypad
        onDigit={handleDigit}
        onBackspace={handleBackspace}
        onClear={handleClear}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Limpiar monto" }));
    expect(handleClear).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Borrar dígito" }));
    expect(handleBackspace).toHaveBeenCalledTimes(1);
  });

  it("triggers submit when clicking confirmation button, unless disabled", () => {
    const handleSubmit = vi.fn();

    const { rerender } = render(
      <NumericKeypad
        onDigit={vi.fn()}
        onBackspace={vi.fn()}
        onClear={vi.fn()}
        onSubmit={handleSubmit}
        submitLabel="Guardar Gasto"
      />,
    );

    const submitBtn = screen.getByRole("button", { name: "Guardar Gasto" });
    fireEvent.click(submitBtn);
    expect(handleSubmit).toHaveBeenCalledTimes(1);

    // When disabled
    rerender(
      <NumericKeypad
        onDigit={vi.fn()}
        onBackspace={vi.fn()}
        onClear={vi.fn()}
        onSubmit={handleSubmit}
        submitDisabled={true}
        submitLabel="Guardar Gasto"
      />,
    );

    fireEvent.click(submitBtn);
    expect(handleSubmit).toHaveBeenCalledTimes(1); // not incremented
  });
});
