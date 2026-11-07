import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KpiSummaryCard } from "@/components/kpis/kpi-summary-card";

describe("KpiSummaryCard", () => {
  it("displays label, value, and secondary text", () => {
    render(
      <KpiSummaryCard label="Índice de recaudación" value="80%" secondary="12 pedidos · 3 clientes" />,
    );
    expect(screen.getByText("Índice de recaudación")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText("12 pedidos · 3 clientes")).toBeInTheDocument();
  });

  it("exposes explanation via accessible hint button", () => {
    render(
      <KpiSummaryCard
        label="Índice de recaudación"
        value="80%"
        info="Cobrado al corte ÷ facturado de la cohorte × 100."
      />,
    );
    const hint = screen.getByRole("button", { name: /Qué significa Índice de recaudación/i });
    expect(hint).toBeInTheDocument();
    expect(hint).toHaveAttribute("aria-label", "Qué significa Índice de recaudación");
  });

  it("displays trend when provided", () => {
    render(
      <KpiSummaryCard
        label="Ventas entregadas"
        value="$100"
        trend={{ texto: "+12% vs. período anterior", tone: "success" }}
      />,
    );
    expect(screen.getByText("+12% vs. período anterior")).toBeInTheDocument();
  });
});
