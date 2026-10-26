import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CohortAnalysisTable } from "@/components/kpis/cohort-analysis-table";
import type { BppPersona } from "@/lib/kpis";
import type { Profile } from "@/types";

function makePersona(overrides?: Partial<BppPersona>): BppPersona {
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

const PERFILES = new Map<string, Profile>([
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
  it("muestra el mensaje de estado vacío sin pedidos", () => {
    render(
      <CohortAnalysisTable
        personas={[]}
        perfiles={PERFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(
      screen.getByText("Sin pedidos entregados en el período seleccionado."),
    ).toBeInTheDocument();
  });

  it("lista las personas con facturado, cobrado y cumplimiento", () => {
    render(
      <CohortAnalysisTable
        personas={[makePersona()]}
        perfiles={PERFILES}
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

  it("encabeza por Supervisor cuando la dimensión cambia", () => {
    render(
      <CohortAnalysisTable
        personas={[makePersona()]}
        perfiles={PERFILES}
        dimension="supervisor"
        modo="base"
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Supervisor" })).toBeInTheDocument();
  });

  it("destaca los pedidos sin responsable y ofrece reasignar", () => {
    render(
      <CohortAnalysisTable
        personas={[makePersona({ id: "sin_asignar" })]}
        perfiles={PERFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(screen.getAllByText("Sin asignar").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Sin responsable").length).toBeGreaterThanOrEqual(1);
    const reasignar = screen.getAllByRole("link", { name: "Reasignar" })[0];
    expect(reasignar).toHaveAttribute("href", "/pedidos?sinCobrador=1");
  });

  it("muestra el índice de Cohorte BPP por persona cuando aplica", () => {
    render(
      <CohortAnalysisTable
        personas={[makePersona()]}
        perfiles={PERFILES}
        dimension="cobrador"
        modo="base"
      />,
    );
    expect(screen.getByRole("columnheader", { name: /Cumplimiento/i })).toBeInTheDocument();
  });
});
