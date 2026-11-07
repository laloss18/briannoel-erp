import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CohortSummaryBlocks } from "@/components/kpis/cohort-summary-blocks";
import type { BppSummary } from "@/lib/domain/kpis";

const mockBppSummary: BppSummary = {
  desde: "2026-10-01",
  hasta: "2026-10-15",
  corte: "2026-10-21",
  corteParcial: false,
  pedidos: 10,
  pedidosDevueltos: 0,
  clientes: 8,
  facturadoBase: 2400,
  cobrado: 1800,
  cobradoBase: 1800,
  cobradoAlVencerBase: 1200,
  tasaCobroAlVencer: 50,
  recargoGenerado: 120,
  recargoCobrado: 60,
  porCobrar: 720,
  porCobrarBase: 600,
  recuperacionPosterior: 150,
  tasaVerificacion: 95,
  bpp: 75,
  bppBase: 75,
  ticketPromedioBase: 240,
  ticketPromedioTotal: 252,
  porcentajeCobrado: 75,
  porcentajeCobradoTotal: 71.4,
  pagados: 6,
  enCurso: 2,
  vencidos: 1,
  morosos: 1,
  sinAbonoAlVencer: 2,
  sinAbonoAlCorte: 1,
  contado: { pedidos: 4, cobrado: 1000, cobradoBase: 1000 },
  credito: { pedidos: 6, cobrado: 800, cobradoBase: 800 },
  personas: [],
  pedidosDetalle: [],
};

describe("CohortSummaryBlocks", () => {
  it("renders 3 organized blocks: collection progress, portfolio health, and cash vs credit structure", () => {
    render(<CohortSummaryBlocks bpp={mockBppSummary} modo="base" />);

    expect(screen.getByText("Progreso de Recaudación")).toBeInTheDocument();
    expect(screen.getByText("Riesgo y Salud de Cartera")).toBeInTheDocument();
    expect(screen.getByText("Contado vs Crédito")).toBeInTheDocument();

    expect(screen.getByText("75% recaudado")).toBeInTheDocument();
    expect(screen.getByText("1 moroso")).toBeInTheDocument();
    expect(screen.getByText(/Contado \(4 pedidos\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Crédito \(6 pedidos\)/i)).toBeInTheDocument();
  });
});
