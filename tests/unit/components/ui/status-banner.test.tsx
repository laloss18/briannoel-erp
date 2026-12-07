import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IdChip } from "@/components/ui/id-chip";
import { StatusBanner } from "@/components/ui/status-banner";

describe("StatusBanner", () => {
  it("renders content with semantic tone", () => {
    render(<StatusBanner tone="danger">Vencido hace 4 días</StatusBanner>);
    const banner = screen.getByText("Vencido hace 4 días").closest("div");
    expect(banner).toHaveClass("bg-danger-soft");
    expect(banner).toHaveClass("text-danger");
  });

  it("uses text of at least 12px (text-xs) and never smaller arbitrary values", () => {
    render(<StatusBanner tone="info">Vence 22/10/2026</StatusBanner>);
    const banner = screen.getByText("Vence 22/10/2026").closest("div");
    expect(banner?.className).toContain("text-xs");
    expect(banner?.className).not.toMatch(/text-\[(9|10|11)px\]/);
  });
});

describe("IdChip", () => {
  it("displays identifier in standard chip typography matching badges", () => {
    render(<IdChip>3F2A</IdChip>);
    const chip = screen.getByText("3F2A");
    expect(chip).toHaveClass("font-bold");
    expect(chip).toHaveClass("text-xs");
    expect(chip).not.toHaveClass("font-mono");
  });
});
