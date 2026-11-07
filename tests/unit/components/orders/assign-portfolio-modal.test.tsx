import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AssignPortfolioModal } from "@/components/orders/assign-portfolio-modal";
import type { Order, Profile } from "@/types";

const mockCollectors: Profile[] = [
  {
    id: "cob-1",
    email: "carlos@briannoel.com",
    name: "Carlos Cobrador",
    role: "cobrador",
    phone: "04121234567",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "cob-2",
    email: "maria@briannoel.com",
    name: "María Cobradora",
    role: "cobrador",
    phone: "04149876543",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockOrders: Order[] = [
  {
    id: "ped-101",
    cliente_id: "cli-1",
    producto: "Galletas Trigo de Oro 90g",
    promotor_id: "prom-1",
    supervisor_id: "sup-1",
    cobrador_asignado_id: null,
    estado: "entregado",
    tipo_venta: "credito",
    cantidad: 10,
    precio_unitario_usd: 2.5,
    subtotal_usd: 25,
    descuento_usd: 0,
    iva_pct: 0,
    iva_usd: 0,
    recargo_mora_usd: 0,
    monto_total_usd: 25,
    tasa_bcv: 40,
    monto_pagado_usd: 0,
    saldo_condonado_usd: 0,
    deuda_estado: "vencido",
    dias_credito: 15,
    fecha_pedido: "2026-10-01T10:00:00Z",
    fecha_entrega: "2026-10-02T10:00:00Z",
    fecha_vencimiento: "2026-10-17T10:00:00Z",
    motivo_rechazo: null,
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
    deleted_at: null,
    version: 1,
  },
];

const customersMap = new Map([["cli-1", "Abasto La Candelaria"]]);

describe("AssignPortfolioModal", () => {
  it("renders order summary, amounts, and collector options", () => {
    render(
      <AssignPortfolioModal
        open={true}
        pedidos={mockOrders}
        clientesMap={customersMap}
        cobradores={mockCollectors}
        onConfirmar={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/Gestionar 1 pedido vencido/i)).toBeInTheDocument();
    expect(screen.getByText(/Abasto La Candelaria/)).toBeInTheDocument();
    expect(screen.getByText("Carlos Cobrador (carlos@briannoel.com)")).toBeInTheDocument();
    expect(screen.getByText("María Cobradora (maria@briannoel.com)")).toBeInTheDocument();
  });

  it("allows selecting a collector and confirming assignment", () => {
    const onConfirmar = vi.fn();
    render(
      <AssignPortfolioModal
        open={true}
        pedidos={mockOrders}
        clientesMap={customersMap}
        cobradores={mockCollectors}
        onConfirmar={onConfirmar}
        onClose={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Cobrador destino/i);
    fireEvent.change(select, { target: { value: "cob-1" } });

    const confirmBtn = screen.getByRole("button", { name: /Asignar a Carlos Cobrador/i });
    expect(confirmBtn).toBeInTheDocument();
    fireEvent.click(confirmBtn);

    expect(onConfirmar).toHaveBeenCalledWith("cob-1");
  });

  it("allows selecting unassign option (Sin cobrador)", () => {
    const onConfirmar = vi.fn();
    render(
      <AssignPortfolioModal
        open={true}
        pedidos={mockOrders}
        clientesMap={customersMap}
        cobradores={mockCollectors}
        onConfirmar={onConfirmar}
        onClose={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Cobrador destino/i);
    fireEvent.change(select, { target: { value: "desasignar" } });

    expect(
      screen.getByText(/Los pedidos seleccionados quedarán sin cobrador asignado/i),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", { name: /Desasignar deudores/i });
    fireEvent.click(confirmBtn);

    expect(onConfirmar).toHaveBeenCalledWith(null);
  });
});
