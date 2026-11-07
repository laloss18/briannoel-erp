import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CohortAnalysisTable } from "@/components/kpis/cohort-analysis-table";
import type { BppPersonMetrics } from "@/lib/domain/kpis";
import type { Profile } from "@/types";

function makePerson(overrides?: Partial<BppPersonMetrics>): BppPersonMetrics {
  return {
    id: "u1",
    pedidos: 10,
    clientes: 8,
    facturadoBase: 100,
    cobrado: 80,
    cobradoBase: 80,
    cobradoVes: 0,
    cobradoUsd: 80,
    recargoGenerado: 0,
    recargoCobrado: 0,
    bpp: 8,
    bppBase: 8,
    sinAbonoAlVencer: 1,
    vencidos: 1,
    morosos: 1,
    porCobrar: 20,
    porCobrarBase: 20,
    ...overrides,
  };
}

const PROFILES = new Map<string, Profile>([
  [
    "u1",
    {
      id: "u1",
      role: "cobrador",
      name: "Pedro Ramírez",
      phone: "04140000000",
      email: "pedro@empresa.com",
      created_at: "2025-01-01",
      updated_at: "2025-01-01",
    },
  ],
]);

describe("CohortAnalysisTable", () => {
  it("displays empty state message without orders", () => {
    render(
      <CohortAnalysisTable
        personas={[]}
        perfiles={PROFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(
      screen.getByText("Sin pedidos entregados en el período seleccionado."),
    ).toBeInTheDocument();
  });

  it("lists personnel with billed, collected, and compliance metrics", () => {
    render(
      <CohortAnalysisTable
        personas={[makePerson()]}
        perfiles={PROFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Cobrador" })).toBeInTheDocument();
    expect(screen.getAllByText("Pedro Ramírez").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("10").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("$100.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("$80.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("$8.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("80%").length).toBeGreaterThanOrEqual(1);
  });

  it("changes column header to Supervisor when dimension changes", () => {
    render(
      <CohortAnalysisTable
        personas={[makePerson()]}
        perfiles={PROFILES}
        dimension="supervisor"
        modo="base"
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Supervisor" })).toBeInTheDocument();
  });

  it("highlights unassigned orders and offers reassignment link", () => {
    render(
      <CohortAnalysisTable
        personas={[makePerson({ id: "sin_asignar" })]}
        perfiles={PROFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(screen.getAllByText("Sin asignar").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Sin responsable").length).toBeGreaterThanOrEqual(1);
    const reassign = screen.getAllByRole("link", { name: "Reasignar" })[0];
    expect(reassign).toHaveAttribute("href", "/pedidos?sinCobrador=1");
  });

  it("displays BPP Cohort compliance column", () => {
    render(
      <CohortAnalysisTable
        personas={[makePerson()]}
        perfiles={PROFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(screen.getByRole("columnheader", { name: /Cumplimiento/i })).toBeInTheDocument();
  });
});
