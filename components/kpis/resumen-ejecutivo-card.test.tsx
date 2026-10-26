import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResumenEjecutivoCard } from "./resumen-ejecutivo-card";

describe("ResumenEjecutivoCard", () => {
  const metricasBase = {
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
    const handleDescargar = vi.fn();

    render(
      <ResumenEjecutivoCard
        rol="admin"
        etiquetaPeriodo="Últimos 30 días"
        metricas={metricasBase}
        ventaPromotor={{ unidades: 0, pedidos: 0, clientes: 0 }}
        nuevosReactivados={{ nuevos: 3, reactivados: 2 }}
        mostrarBpp={true}
        modoBppLabel="Sin recargos"
        bppValor={200}
        indiceRecaudacion={78}
        ticketPromedio={250}
        resumenTexto="Texto de resumen de prueba"
        onDescargar={handleDescargar}
      />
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
      <ResumenEjecutivoCard
        rol="cobrador"
        etiquetaPeriodo="Hoy"
        metricas={metricasBase}
        ventaPromotor={{ unidades: 0, pedidos: 0, clientes: 0 }}
        nuevosReactivados={{ nuevos: 0, reactivados: 0 }}
        mostrarBpp={false}
        modoBppLabel=""
        bppValor={0}
        indiceRecaudacion={0}
        ticketPromedio={0}
        resumenTexto="Cobrador texto"
        onDescargar={() => {}}
      />
    );

    expect(screen.getByText("Cobranza acumulada")).toBeInTheDocument();
    expect(screen.getByText("Cartera vencida")).toBeInTheDocument();
    expect(screen.getByText(/Gestión de cobranzas:/i)).toBeInTheDocument();
    expect(screen.queryByText("Ventas")).not.toBeInTheDocument();
  });
});
