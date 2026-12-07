import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Stepper } from "@/components/ui/stepper";

describe("Stepper Component", () => {
  it("renders current value and increment/decrement buttons", () => {
    render(<Stepper value={5} onChange={() => {}} ariaLabel="Unidades de galletas" />);

    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /aumentar unidades de galletas/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /disminuir unidades de galletas/i })).toBeInTheDocument();
  });

  it("calls onChange with incremented and decremented values", () => {
    const handleChange = vi.fn();
    render(<Stepper value={3} onChange={handleChange} />);

    const incBtn = screen.getByRole("button", { name: /aumentar cantidad/i });
    const decBtn = screen.getByRole("button", { name: /disminuir cantidad/i });

    fireEvent.click(incBtn);
    expect(handleChange).toHaveBeenCalledWith(4);

    fireEvent.click(decBtn);
    expect(handleChange).toHaveBeenCalledWith(2);
  });

  it("respects min and max boundaries", () => {
    const handleChange = vi.fn();
    const { rerender } = render(<Stepper value={1} min={1} max={5} onChange={handleChange} />);

    const decBtn = screen.getByRole("button", { name: /disminuir cantidad/i });
    expect(decBtn).toBeDisabled();

    fireEvent.click(decBtn);
    expect(handleChange).not.toHaveBeenCalled();

    rerender(<Stepper value={5} min={1} max={5} onChange={handleChange} />);
    const incBtn = screen.getByRole("button", { name: /aumentar cantidad/i });
    expect(incBtn).toBeDisabled();

    fireEvent.click(incBtn);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("satisfies touch target minimum of at least 44px on buttons", () => {
    render(<Stepper value={1} onChange={() => {}} />);

    const incBtn = screen.getByRole("button", { name: /aumentar cantidad/i });
    expect(incBtn.className).toContain("h-11");
    expect(incBtn.className).toContain("w-11");
  });
});
