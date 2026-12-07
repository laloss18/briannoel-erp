import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OrderHistoryTimeline } from "@/components/orders/order-history-timeline";
import type { OrderHistory } from "@/types";

describe("OrderHistoryTimeline", () => {
  it("displays specific event title instead of 'Entregado → Entregado' for same-status prize updates", () => {
    const history: OrderHistory[] = [
      {
        id: "h-1",
        pedido_id: "ped-1",
        estado_anterior: "entregado",
        estado_nuevo: "entregado",
        motivo: "Premio activado: Juego de Ollas (5 piezas) · Total $60.00 → $84.00",
        cambiado_por: "u-1",
        created_at: "2026-12-07T18:21:00Z",
      },
      {
        id: "h-2",
        pedido_id: "ped-1",
        estado_anterior: "entregado",
        estado_nuevo: "entregado",
        motivo: "Pedido editado · Unidades: 20 → 42 · Descuento: $0.00 → $2.00",
        cambiado_por: "u-1",
        created_at: "2026-12-07T18:10:00Z",
      },
      {
        id: "h-3",
        pedido_id: "ped-1",
        estado_anterior: "evaluado",
        estado_nuevo: "entregado",
        motivo: null,
        cambiado_por: "u-1",
        created_at: "2026-12-05T12:56:00Z",
      },
    ];

    render(
      <OrderHistoryTimeline
        history={history}
        getProfileName={() => "Eduardo Alvarado"}
      />,
    );

    expect(screen.queryByText("Entregado → Entregado")).not.toBeInTheDocument();
    expect(screen.getByText("Premio activado")).toBeInTheDocument();
    expect(screen.getByText("Juego de Ollas (5 piezas)")).toBeInTheDocument();
    expect(screen.getByText("Total $60.00 → $84.00")).toBeInTheDocument();

    expect(screen.getByText("Pedido editado")).toBeInTheDocument();
    expect(screen.getByText("Unidades: 20 → 42")).toBeInTheDocument();
    expect(screen.getByText("Descuento: $0.00 → $2.00")).toBeInTheDocument();

    expect(screen.getByText("Evaluado → Entregado")).toBeInTheDocument();
  });
});
