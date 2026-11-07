import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AttributeChipRow } from "@/components/ui/attribute-chip-row";

describe("AttributeChipRow", () => {
  it("renders chips horizontally with labels and triggers onClick", () => {
    const handleCategoryClick = vi.fn();
    const chips = [
      { id: "date", label: "Hoy", onClick: vi.fn() },
      { id: "cat", label: "Categoría", onClick: handleCategoryClick },
      { id: "tmpl", label: "Plantilla", onClick: vi.fn() },
    ];

    render(<AttributeChipRow chips={chips} />);

    expect(screen.getByRole("button", { name: /Hoy/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Categoría/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Categoría/i }));
    expect(handleCategoryClick).toHaveBeenCalledTimes(1);
  });
});
