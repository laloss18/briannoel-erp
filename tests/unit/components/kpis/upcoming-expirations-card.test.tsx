import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UpcomingExpirationsCard } from "@/components/kpis/upcoming-expirations-card";
import type { PreventiveAlert } from "@/lib/domain/kpis";

describe("UpcomingExpirationsCard", () => {
  it("renders empty state when there are no upcoming dues", () => {
    render(<UpcomingExpirationsCard alertas={[]} nombreCliente={() => "Cliente"} />);
    expect(screen.getByText("Sin vencimientos próximos")).toBeInTheDocument();
  });

  it("renders upcoming due orders with days remaining and customer name", () => {
    const mockAlerts: PreventiveAlert[] = [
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
      <UpcomingExpirationsCard
        alertas={mockAlerts}
        nombreCliente={() => "Panadería La Flor"}
      />,
    );

    expect(screen.getByText("Vencimientos Próximos (1 a 4 días)")).toBeInTheDocument();
    expect(screen.getByText("Panadería La Flor")).toBeInTheDocument();
    expect(screen.getByText(/En 2 días/i)).toBeInTheDocument();
  });
});
