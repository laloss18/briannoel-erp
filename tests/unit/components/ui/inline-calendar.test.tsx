import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InlineCalendar } from "@/components/ui/inline-calendar";

describe("InlineCalendar", () => {
  it("highlights strictly the selected date and triggers onSelectDate when clicking a day", () => {
    const onSelect = vi.fn();
    render(<InlineCalendar value="2026-11-11" onSelectDate={onSelect} />);

    expect(screen.getByText("Noviembre 2026")).toBeInTheDocument();

    const pressed = screen
      .getByRole("region", { name: "Calendario" })
      .querySelectorAll('button[aria-pressed="true"]');
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toHaveTextContent("11");

    fireEvent.click(screen.getByRole("button", { name: "20 de Noviembre 2026" }));
    expect(onSelect).toHaveBeenCalledWith("2026-11-20");
  });

  it("navigates between months via chevron controls", () => {
    render(<InlineCalendar value="2026-11-11" onSelectDate={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(screen.getByText("Diciembre 2026")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mes anterior" }));
    expect(screen.getByText("Noviembre 2026")).toBeInTheDocument();
  });
});
