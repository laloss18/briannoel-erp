import { describe, expect, it } from "vitest";
import type { Payment, Order } from "@/types";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import { buildReceiptText } from "@/lib/domain/receipt";

const order: Order = {
  id: "ped-3f2a",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  tipo_venta: "credito",
  precio_unitario_usd: 2,
  cantidad: 20,
  subtotal_usd: 40,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 5.52,
  recargo_mora_usd: 0,
  monto_total_usd: 40,
  estado: "entregado",
  motivo_rechazo: null,
  supervisor_id: null,
  promotor_id: "u-1",
  cobrador_asignado_id: null,
  tasa_bcv: 42,
  monto_pagado_usd: 30,
  deuda_estado: "pagando",
  dias_credito: 15,
  fecha_pedido: "2026-10-01T10:00:00Z",
  fecha_entrega: "2026-10-07T10:00:00Z",
  fecha_vencimiento: "2026-10-22T10:00:00Z",
  version: 3,
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-01T10:00:00Z",
  deleted_at: null,
};

const payment: Payment = {
  id: "cob-1",
  pedido_id: "ped-3f2a",
  cliente_id: "cli-1",
  registrado_por: "u-2",
  supervisor_id: null,
  cobrador_id: "u-2",
  monto: 840,
  moneda: "VES",
  tasa_aplicada: 42,
  monto_usd: 20,
  metodo_pago: "pago_movil",
  numero_recibo: "REC-0045",
  numero_transaccion: "482910",
  banco_emisor: null,
  fecha_cobro: "2026-10-20T15:00:00Z",
  verificado: false,
  verificado_por: null,
  verificado_at: null,
  editado_por: null,
  editado_en: null,
  deleted_at: null,
  created_at: "2026-10-20T15:00:00Z",
  updated_at: "2026-10-20T15:00:00Z",
};

describe("buildReceiptText", () => {
  const text = buildReceiptText({
    cobro: payment,
    pedido: order,
    clienteNombre: "Doña Carmen — Almacén La Esquina",
    cobradorNombre: "Luis Hernández",
  });

  it("includes receipt number, customer, method, and amount", () => {
    expect(text).toContain("REC-0045");
    expect(text).toContain("Doña Carmen — Almacén La Esquina");
    expect(text).toContain("Pago Móvil");
    expect(text).toContain(formatUsd(20));
  });

  it("displays VES equivalent and exchange rate when payment is in VES", () => {
    expect(text).toContain(formatVes(840));
    expect(text).toContain("42");
  });

  it("labels balance as current and includes due date", () => {
    expect(text).toContain(`Saldo actual del pedido: ${formatUsd(10)}`);
    expect(text).toContain(formatDate(order.fecha_vencimiento));
    expect(text.toLowerCase()).not.toContain("saldo restante");
  });

  it("falls back to derived receipt identifier when numero_recibo is null", () => {
    const withoutReceipt = buildReceiptText({
      cobro: { ...payment, numero_recibo: null },
      pedido: order,
      clienteNombre: "X",
      cobradorNombre: "Y",
    });
    expect(withoutReceipt).toMatch(/REC-/);
  });

  it("omits VES line when payment is in USD", () => {
    const inUsd = buildReceiptText({
      cobro: { ...payment, moneda: "USD", monto: 20, metodo_pago: "zelle" },
      pedido: order,
      clienteNombre: "X",
      cobradorNombre: "Y",
    });
    expect(inUsd).not.toContain("Bs");
  });
});
