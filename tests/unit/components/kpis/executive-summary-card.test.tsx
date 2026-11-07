import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExecutiveSummaryCard } from "@/components/kpis/executive-summary-card";

describe("ExecutiveSummaryCard", () => {
  const baseMetrics = {
    ventas: 3500,
    cobranza: 2800,
    carteraVencida: 450,
    clientesActivos: 14,
    clientesRecurrentes: 6,
    tasaRecompra: 42,
    unidadesDespachadas: 1200,
    efectividadCobranza: 86,
  };

  it("renders business scorecard for admin/owner with formatted narrative", () => {
    const handleDownload = vi.fn();

    render(
      <ExecutiveSummaryCard
        rol="admin"
        etiquetaPeriodo="Últimos 30 días"
        metricas={baseMetrics}
        ventaPromotor={{ unidades: 0, pedidos: 0, clientes: 0 }}
        nuevosReactivados={{ nuevos: 3, reactivados: 2 }}
        mostrarBpp={true}
        modoBppLabel="Sin recargos"
        bppValor={200}
        indiceRecaudacion={78}
        ticketPromedio={250}
        resumenTexto="Texto de resumen de prueba"
        onDescargar={handleDownload}
      />,
    );

    expect(screen.getByText("Últimos 30 días")).toBeInTheDocument();
    expect(screen.getByText("Ventas")).toBeInTheDocument();
    expect(screen.getByText("Cobranza")).toBeInTheDocument();
    expect(screen.getByText("BPP")).toBeInTheDocument();
    expect(screen.getByText("Cartera vencida")).toBeInTheDocument();
    expect(screen.getByText(/Balance operativo:/i)).toBeInTheDocument();
  });

  it("renders collection-focused scorecard for cobrador role", () => {
    render(
      <ExecutiveSummaryCard
        rol="cobrador"
        etiquetaPeriodo="Hoy"
        metricas={baseMetrics}
        ventaPromotor={{ unidades: 0, pedidos: 0, clientes: 0 }}
        nuevosReactivados={{ nuevos: 0, reactivados: 0 }}
        mostrarBpp={false}
        modoBppLabel=""
        bppValor={0}
        indiceRecaudacion={0}
        ticketPromedio={0}
        resumenTexto="Cobrador texto"
        onDescargar={() => {}}
      />,
    );

    expect(screen.getByText("Cobranza acumulada")).toBeInTheDocument();
    expect(screen.getByText("Cartera vencida")).toBeInTheDocument();
    expect(screen.getByText(/Gestión de cobranzas:/i)).toBeInTheDocument();
    expect(screen.queryByText("Ventas")).not.toBeInTheDocument();
  });
});
