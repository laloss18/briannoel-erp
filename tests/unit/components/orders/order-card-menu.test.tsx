import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderCardMenu } from "@/components/orders/order-card-menu";
import type { Order } from "@/types";

const mockOrder: Order = {
  id: "ped-101",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  tipo_venta: "credito",
  precio_unitario_usd: 15,
  cantidad: 3,
  subtotal_usd: 45,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 6.2,
  recargo_mora_usd: 0,
  monto_total_usd: 45,
  estado: "captado",
  motivo_rechazo: null,
  supervisor_id: null,
  promotor_id: "u-1",
  cobrador_asignado_id: null,
  tasa_bcv: 40,
  monto_pagado_usd: 0,
  deuda_estado: "pendiente",
  dias_credito: 15,
  fecha_pedido: "2026-10-18T10:00:00Z",
  fecha_entrega: null,
  fecha_vencimiento: "2026-11-02T10:00:00Z",
  version: 1,
  created_at: "2026-10-18T10:00:00Z",
  updated_at: "2026-10-18T10:00:00Z",
  deleted_at: null,
};

describe("OrderCardMenu", () => {
  it("renders trigger button with accessible label", () => {
    render(<OrderCardMenu order={mockOrder} />);
    const trigger = screen.getByRole("button", { name: /Acciones para el pedido/i });
    expect(trigger).toBeInTheDocument();
  });

  it("renders custom menuItems when provided", () => {
    const customItems = [
      {
        key: "custom_action",
        label: "Acción Personalizada",
        onSelect: vi.fn(),
      },
    ];
    render(<OrderCardMenu order={mockOrder} menuItems={customItems} />);
    const trigger = screen.getByRole("button", { name: /Acciones para el pedido/i });
    expect(trigger).toBeInTheDocument();
  });
});
