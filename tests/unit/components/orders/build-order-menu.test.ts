import { describe, expect, it, vi } from "vitest";
import { buildOrderMenuItems } from "@/components/orders/build-order-menu";
import type { Order, Profile } from "@/types";

const mockOrder: Order = {
  id: "ped-200",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  tipo_venta: "credito",
  precio_unitario_usd: 15,
  cantidad: 2,
  subtotal_usd: 30,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 4.8,
  recargo_mora_usd: 0,
  monto_total_usd: 30,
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

const mockOwner: Profile = {
  id: "u-owner",
  name: "Owner User",
  phone: "123456",
  email: "owner@briannoel.test",
  role: "owner",
  created_at: "2026-10-18T10:00:00Z",
  updated_at: "2026-10-18T10:00:00Z",
};

describe("buildOrderMenuItems", () => {
  it("builds operational menu items omitting ver_detalle (since card click navigates) and including editar", () => {
    const router = { push: vi.fn() };
    const items = buildOrderMenuItems({
      order: mockOrder,
      user: mockOwner,
      router,
    });

    const keys = items.map((i) => i.key);
    expect(keys).not.toContain("ver_detalle");
    expect(keys).toContain("editar");

    const editItem = items.find((i) => i.key === "editar");
    editItem?.onSelect();
    expect(router.push).toHaveBeenCalledWith("/pedidos/ped-200/editar");
  });

  it("omits direct actions (editar and devolucion) when excludeDirectActions is true", () => {
    const router = { push: vi.fn() };
    const items = buildOrderMenuItems({
      order: { ...mockOrder, estado: "entregado" },
      user: mockOwner,
      router,
      excludeDirectActions: true,
    });

    const keys = items.map((i) => i.key);
    expect(keys).not.toContain("editar");
    expect(keys).not.toContain("devolucion");
  });

  it("returns empty array when user is null", () => {
    const items = buildOrderMenuItems({
      order: mockOrder,
      user: null,
    });
    expect(items).toEqual([]);
  });
});
