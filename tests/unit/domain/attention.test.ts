import { describe, expect, it } from "vitest";
import { computeAttentionItems } from "@/lib/domain/attention";
import type { Profile, Order, Payment } from "@/types";

const mockPromotor: Profile = {
  id: "u-promotor",
  role: "promotor",
  name: "Pedro Promotor",
  email: "pedro@briannoel.local",
  phone: "04121234567",
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

const mockSupervisor: Profile = {
  id: "u-super",
  role: "supervisor",
  name: "Silvia Super",
  email: "silvia@briannoel.local",
  phone: "04121234568",
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

const mockCobrador: Profile = {
  id: "u-cobrador",
  role: "cobrador",
  name: "Carlos Cobrador",
  email: "carlos@briannoel.local",
  phone: "04121234569",
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

const mockOwner: Profile = {
  id: "u-owner",
  role: "owner",
  name: "Luis Dueño",
  email: "luis@briannoel.local",
  phone: "04121234570",
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

const baseOrder: Order = {
  id: "ped-1",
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
  promotor_id: "u-promotor",
  cobrador_asignado_id: "u-cobrador",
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

const basePayment: Payment = {
  id: "cobro-1",
  pedido_id: "ped-1",
  cliente_id: "cli-1",
  monto: 30,
  moneda: "USD",
  tasa_aplicada: 40,
  monto_usd: 30,
  metodo_pago: "efectivo_usd",
  banco_emisor: null,
  numero_transaccion: null,
  numero_recibo: "REC-1",
  verificado: false,
  verificado_por: null,
  verificado_at: null,
  registrado_por: "u-promotor",
  supervisor_id: null,
  cobrador_id: null,
  editado_por: null,
  editado_en: null,
  fecha_cobro: "2026-10-22T10:00:00Z",
  deleted_at: null,
  created_at: "2026-10-22T10:00:00Z",
  updated_at: "2026-10-22T10:00:00Z",
};

describe("computeAttentionItems", () => {
  it("for promotor detects overdue orders in their portfolio", () => {
    const overdueOrder: Order = {
      ...baseOrder,
      promotor_id: "u-promotor",
      deuda_estado: "vencido",
    };
    const items = computeAttentionItems(mockPromotor, {
      pedidos: [overdueOrder],
      cobros: [],
      clientes: [],
    });
    expect(items.some((i) => i.id === "pedidos-vencidos" && i.count === 1)).toBe(true);
  });

  it("for supervisor detects captured orders awaiting evaluation", () => {
    const items = computeAttentionItems(mockSupervisor, {
      pedidos: [baseOrder],
      cobros: [],
      clientes: [],
    });
    expect(items.some((i) => i.id === "pedidos-por-evaluar" && i.count === 1)).toBe(true);
  });

  it("for cobrador detects assigned overdue debts", () => {
    const overdueOrder: Order = {
      ...baseOrder,
      deuda_estado: "vencido",
      cobrador_asignado_id: "u-cobrador",
    };
    const items = computeAttentionItems(mockCobrador, {
      pedidos: [overdueOrder],
      cobros: [],
      clientes: [],
    });
    expect(items.some((i) => i.id === "cobros-vencidos" && i.count === 1)).toBe(true);
  });

  it("for owner detects unverified payments and overdue portfolio", () => {
    const overdueOrder: Order = { ...baseOrder, deuda_estado: "vencido" };
    const items = computeAttentionItems(mockOwner, {
      pedidos: [overdueOrder],
      cobros: [basePayment],
      clientes: [],
    });
    expect(items.some((i) => i.id === "cobros-sin-verificar" && i.count === 1)).toBe(true);
    expect(items.some((i) => i.id === "deudas-vencidas" && i.count === 1)).toBe(true);
  });
});
