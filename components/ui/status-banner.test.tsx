import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IdChip } from "./id-chip";
import { StatusBanner } from "./status-banner";

describe("StatusBanner", () => {
  it("renderiza el contenido con el tono semántico", () => {
    render(<StatusBanner tone="danger">Vencido hace 4 días</StatusBanner>);
    const banner = screen.getByText("Vencido hace 4 días").closest("div");
    expect(banner).toHaveClass("bg-danger-soft");
    expect(banner).toHaveClass("text-danger");
  });

  it("usa texto de al menos 12px (text-xs) y nunca valores arbitrarios menores", () => {
    render(<StatusBanner tone="info">Vence 22/10/2026</StatusBanner>);
    const banner = screen.getByText("Vence 22/10/2026").closest("div");
    expect(banner?.className).toContain("text-xs");
    expect(banner?.className).not.toMatch(/text-\[(9|10|11)px\]/);
  });
});

describe("IdChip", () => {
  it("muestra el identificador en tipografía monoespaciada", () => {
    render(<IdChip>#3F2A</IdChip>);
    expect(screen.getByText("#3F2A")).toHaveClass("font-mono");
  });
});
