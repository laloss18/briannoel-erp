import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VencimientosProximosCard } from "./vencimientos-proximos-card";
import type { AlertaPreventiva } from "@/lib/kpis";

describe("VencimientosProximosCard", () => {
  it("renders empty state when there are no upcoming dues", () => {
    render(<VencimientosProximosCard alertas={[]} nombreCliente={() => "Cliente"} />);
    expect(screen.getByText("Sin vencimientos próximos")).toBeInTheDocument();
  });

  it("renders upcoming due orders with days remaining and client name", () => {
    const mockAlertas: AlertaPreventiva[] = [
      {
        pedidoId: "ped-1",
        clienteId: "cli-1",
        fechaVencimiento: "2026-10-23",
        diasRestantes: 2,
        montoTotalUsd: 180,
        montoPagadoUsd: 0,
        saldoPendienteUsd: 180,
      },
    ];

    render(
      <VencimientosProximosCard
        alertas={mockAlertas}
        nombreCliente={() => "Panadería La Flor"}
      />
    );

    expect(screen.getByText("Vencimientos Próximos (1 a 4 días)")).toBeInTheDocument();
    expect(screen.getByText("Panadería La Flor")).toBeInTheDocument();
    expect(screen.getByText(/Vence en 2 días/i)).toBeInTheDocument();
  });
});
