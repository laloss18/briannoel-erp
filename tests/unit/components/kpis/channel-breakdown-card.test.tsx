import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChannelBreakdownCard } from "@/components/kpis/channel-breakdown-card";
import type { Payment } from "@/types";

function makePayment(partial: Partial<Payment>): Payment {
  return {
    id: "cob-1",
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    registrado_por: "usr-1",
    supervisor_id: null,
    cobrador_id: "usr-1",
    monto: 100,
    moneda: "USD",
    tasa_aplicada: 50,
    monto_usd: 100,
    metodo_pago: "efectivo_usd",
    numero_recibo: "REC-00001",
    numero_transaccion: null,
    banco_emisor: null,
    fecha_cobro: "2026-10-15T10:00:00Z",
    verificado: true,
    verificado_por: "usr-admin",
    verificado_at: "2026-10-15T11:00:00Z",
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-10-15T10:00:00Z",
    updated_at: "2026-10-15T10:00:00Z",
    ...partial,
  };
}

describe("ChannelBreakdownCard", () => {
  it("displays empty state when there are no payments", () => {
    render(<ChannelBreakdownCard cobros={[]} />);
    expect(screen.getByText("Desglose por canal de recaudación")).toBeInTheDocument();
    expect(
      screen.getByText("No hay cobros registrados en el período seleccionado."),
    ).toBeInTheDocument();
  });

  it("calculates and displays amounts grouped by channel accurately", () => {
    const payments: Payment[] = [
      makePayment({
        id: "c1",
        metodo_pago: "efectivo_usd",
        monto: 200,
        monto_usd: 200,
        moneda: "USD",
        verificado: true,
      }),
      makePayment({
        id: "c2",
        metodo_pago: "pago_movil",
        monto: 5000,
        monto_usd: 100,
        moneda: "VES",
        verificado: false,
      }),
    ];

    render(<ChannelBreakdownCard cobros={payments} />);

    expect(screen.getByText("$300.00")).toBeInTheDocument();
    expect(screen.getByText("Efectivo USD")).toBeInTheDocument();
    expect(screen.getByText("$200.00")).toBeInTheDocument();

    expect(screen.getByText("Pago Móvil")).toBeInTheDocument();
    expect(screen.getAllByText(/5\.000,00/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Ref. USD: $100.00")).toBeInTheDocument();

    expect(screen.getByText("100% verif.")).toBeInTheDocument();
    expect(screen.getByText("Sin verificar")).toBeInTheDocument();
  });
});
