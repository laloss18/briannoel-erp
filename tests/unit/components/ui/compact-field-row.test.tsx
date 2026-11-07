import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CompactFieldRow } from "@/components/ui/compact-field-row";

describe("CompactFieldRow", () => {
  it("renders label and children horizontally", () => {
    render(
      <CompactFieldRow label="Descripción">
        <input placeholder="Tu egreso" aria-label="Descripción" />
      </CompactFieldRow>
    );

    expect(screen.getByText("Descripción")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Tu egreso")).toBeInTheDocument();
  });

  it("handles click on row when trigger is interactive", () => {
    const handleClick = vi.fn();
    render(
      <CompactFieldRow label="Cuenta" onClick={handleClick}>
        <span>Caja Efectivo USD</span>
      </CompactFieldRow>
    );

    fireEvent.click(screen.getByText("Cuenta"));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
