import { describe, expect, it } from "vitest";
import { CONFIG_DEFAULTS } from "@/lib/domain/config";
import {
  canGrantPrizeConcession,
  canManagePrizesCatalog,
  canRedeemPrize,
  canRevokePrizeRedemption,
  canToggleOrderPrizeMode,
  canViewPrizesCatalog,
} from "@/lib/domain/permissions";
import {
  buildVenezuelaDeliveryDateIso,
  evaluateOrderPrizeEligibility,
  getOrderUnitPriceForMode,
  toVenezuelaDateOnly,
} from "@/lib/domain/prizes";
import {
  calculateOrderTotals,
  roundUnitPrice,
  type Order,
  type Payment,
  type PrizeRedemption,
  type ProductReturn,
} from "@/types";

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "ord-1",
    cliente_id: "cli-1",
    producto: "Galletas Trigo de Oro 90g",
    cantidad: 42,
    tipo_venta: "credito",
    precio_unitario_usd: 2.0,
    subtotal_usd: 84.0,
    descuento_usd: 0,
    iva_pct: 16,
    iva_usd: 11.59,
    recargo_mora_usd: 0,
    monto_total_usd: 84.0,
    estado: "cerrado",
    motivo_rechazo: null,
    supervisor_id: "sup-1",
    promotor_id: "pro-1",
    cobrador_asignado_id: null,
    tasa_bcv: 42.5,
    monto_pagado_usd: 84.0,
    deuda_estado: "pagado",
    dias_credito: 15,
    fecha_pedido: "2026-11-01T14:00:00.000Z",
    fecha_entrega: "2026-11-01T16:00:00.000Z",
    fecha_vencimiento: "2026-11-16T23:59:59.000Z",
    con_premio: true,
    premio_concesion: false,
    premio_concesion_por: null,
    premio_concesion_en: null,
    premio_concesion_motivo: null,
    version: 1,
    deleted_at: null,
    created_at: "2026-11-01T14:00:00.000Z",
    updated_at: "2026-11-15T18:00:00.000Z",
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: "pay-1",
    pedido_id: "ord-1",
    cliente_id: "cli-1",
    registrado_por: "sup-1",
    supervisor_id: "sup-1",
    cobrador_id: null,
    monto: 84,
    moneda: "USD",
    tasa_aplicada: 42.5,
    monto_usd: 84,
    metodo_pago: "efectivo_usd",
    numero_transaccion: null,
    banco_emisor: null,
    fecha_cobro: "2026-11-15T18:00:00.000Z",
    verificado: true,
    verificado_por: "own-1",
    verificado_at: "2026-11-15T19:00:00.000Z",
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-11-15T18:00:00.000Z",
    updated_at: "2026-11-15T18:00:00.000Z",
    ...overrides,
  };
}

describe("Prize pricing & 4-decimal precision (ADR-44)", () => {
  it("computes exact $60.00 for 42 units at $1.4285 and $84.00 at $2.00", () => {
    const normalUnit = roundUnitPrice(1.4285);
    expect(normalUnit).toBe(1.4285);
    const normalTotals = calculateOrderTotals({ unitPrice: normalUnit, quantity: 42, vatPct: 16 });
    expect(normalTotals.subtotal).toBe(60);
    expect(normalTotals.total).toBe(60);

    const prizeTotals = calculateOrderTotals({ unitPrice: 2.0, quantity: 42, vatPct: 16 });
    expect(prizeTotals.subtotal).toBe(84);
    expect(prizeTotals.total).toBe(84);
  });

  it("resolves product unit prices by sale type and prize mode", () => {
    const product = {
      precio_base_contado: 1.75,
      precio_base_credito: 1.4285,
      precio_base_credito_premio: 2.0,
    };
    expect(getOrderUnitPriceForMode(product, "contado", false, CONFIG_DEFAULTS)).toBe(1.75);
    expect(getOrderUnitPriceForMode(product, "credito", false, CONFIG_DEFAULTS)).toBe(1.4285);
    expect(getOrderUnitPriceForMode(product, "credito", true, CONFIG_DEFAULTS)).toBe(2.0);
  });

  it("converts timestamps to Venezuela (UTC-4) calendar dates accurately", () => {
    // 2026-11-17T02:30:00Z is 2026-11-16 22:30 VET (still Day 15!)
    expect(toVenezuelaDateOnly("2026-11-17T02:30:00.000Z")).toBe("2026-11-16");
    // 2026-11-17T04:01:00Z is 2026-11-17 00:01 VET (Day 16)
    expect(toVenezuelaDateOnly("2026-11-17T04:01:00.000Z")).toBe("2026-11-17");
  });
});

describe("evaluateOrderPrizeEligibility", () => {
  it("marks order as eligible when paid 100% within 15 days VET at full price with 42 units", () => {
    const order = makeOrder();
    // Paid at 10:30 PM VET on the due date (2026-11-16) -> 2026-11-17T02:30:00Z
    const payment = makePayment({ fecha_cobro: "2026-11-17T02:30:00.000Z" });
    const res = evaluateOrderPrizeEligibility(order, [payment], [], [], CONFIG_DEFAULTS);

    expect(res.status).toBe("elegible");
    expect(res.canRedeem).toBe(true);
    expect(res.maxPrizes).toBe(1);
    expect(res.remainingPrizes).toBe(1);
    expect(res.estimatedMarginExchangedUsd).toBe(24);
  });

  it("grants 2 prizes for 84 units (2 blocks of 42)", () => {
    const order = makeOrder({ cantidad: 84, subtotal_usd: 168, monto_total_usd: 168, monto_pagado_usd: 168 });
    const payment = makePayment({ monto: 168, monto_usd: 168 });
    const res = evaluateOrderPrizeEligibility(order, [payment], [], [], CONFIG_DEFAULTS);

    expect(res.status).toBe("elegible");
    expect(res.maxPrizes).toBe(2);
    expect(res.remainingPrizes).toBe(2);
  });

  it("blocks prize delivery when order is not at full price (even if fully paid)", () => {
    const nonFullPrice = makeOrder({
      precio_unitario_usd: 1.4285,
      subtotal_usd: 60,
      monto_total_usd: 60,
      monto_pagado_usd: 60,
    });
    const payment = makePayment({ monto: 60, monto_usd: 60 });
    const res = evaluateOrderPrizeEligibility(nonFullPrice, [payment], [], [], CONFIG_DEFAULTS);

    expect(res.isFullPrice).toBe(false);
    expect(res.canRedeem).toBe(false);
    expect(res.canGrantConcession).toBe(false);
    expect(res.status).toBe("no_elegible");
  });

  it("blocks prize delivery until 100% payment is registered", () => {
    const unpaidDelivered = makeOrder({
      estado: "entregado",
      monto_pagado_usd: 0,
      deuda_estado: "pendiente",
      fecha_vencimiento: "2027-01-15T23:59:59.000Z",
    });
    const res = evaluateOrderPrizeEligibility(unpaidDelivered, [], [], [], CONFIG_DEFAULTS);

    expect(res.isFullPrice).toBe(true);
    expect(res.isFullyPaid).toBe(false);
    expect(res.canRedeem).toBe(false);
    expect(res.status).toBe("pendiente_pago");
  });

  it("rejects automatic eligibility when paid after Day 15 VET, but allows concession once 100% paid at full price", () => {
    const order = makeOrder();
    const latePayment = makePayment({ fecha_cobro: "2026-11-17T15:00:00.000Z" });
    const res = evaluateOrderPrizeEligibility(order, [latePayment], [], [], CONFIG_DEFAULTS);

    expect(res.status).toBe("no_elegible");
    expect(res.canRedeem).toBe(false);
    expect(res.canGrantConcession).toBe(true);
    expect(res.paidWithinCreditWindow).toBe(false);

    const unpaidConcession = makeOrder({
      estado: "entregado",
      monto_pagado_usd: 50,
      deuda_estado: "pagando",
      premio_concesion: true,
      premio_concesion_motivo: "Cliente VIP autorizado",
    });
    const resUnpaid = evaluateOrderPrizeEligibility(
      unpaidConcession,
      [makePayment({ monto: 50, monto_usd: 50 })],
      [],
      [],
      CONFIG_DEFAULTS,
    );
    expect(resUnpaid.canRedeem).toBe(false);
    expect(resUnpaid.status).toBe("pendiente_pago");

    const paidConcession = makeOrder({
      premio_concesion: true,
      premio_concesion_motivo: "Cliente VIP autorizado",
      recargo_mora_usd: 13.44,
      monto_total_usd: 97.44,
      monto_pagado_usd: 97.44,
    });
    const latePaidWithFee = makePayment({
      monto: 97.44,
      monto_usd: 97.44,
      fecha_cobro: "2026-11-25T15:00:00.000Z",
    });
    const resPaid = evaluateOrderPrizeEligibility(
      paidConcession,
      [latePaidWithFee],
      [],
      [],
      CONFIG_DEFAULTS,
    );
    expect(resPaid.status).toBe("elegible_concesion");
    expect(resPaid.canRedeem).toBe(true);
    expect(resPaid.maxPrizes).toBe(1);
  });

  it("disqualifies when money returns drop net units below 42", () => {
    const order = makeOrder({ monto_total_usd: 64, monto_pagado_usd: 64 });
    const payment = makePayment({ monto: 64, monto_usd: 64 });
    const ret: ProductReturn = {
      id: "ret-1",
      pedido_id: "ord-1",
      cliente_id: "cli-1",
      registrado_por: "sup-1",
      cantidad: 10,
      motivo: "dano",
      tipo_resolucion: "dinero",
      destino_dinero: "ajuste_deuda",
      ajusta_stock: true,
      ajusta_deuda: true,
      monto_ajuste_usd: 20,
      fecha: "2026-11-05T15:00:00.000Z",
      version: 1,
      deleted_at: null,
      created_at: "2026-11-05T15:00:00.000Z",
      updated_at: "2026-11-05T15:00:00.000Z",
    };

    const res = evaluateOrderPrizeEligibility(order, [payment], [], [ret], CONFIG_DEFAULTS);
    expect(res.netUnits).toBe(32);
    expect(res.hasMinQuantity).toBe(false);
    expect(res.status).toBe("no_elegible");
    expect(res.canRedeem).toBe(false);
  });

  it("flags orphaned redemption (canje_en_revision) when payment is deleted after redemption", () => {
    const unpaidOrder = makeOrder({ estado: "entregado", monto_pagado_usd: 0, deuda_estado: "pendiente" });
    const redemption: PrizeRedemption = {
      id: "red-1",
      pedido_id: "ord-1",
      cliente_id: "cli-1",
      premio_id: "prz-1",
      premio_nombre: "Licuadora",
      cantidad: 1,
      es_concesion: false,
      motivo_concesion: null,
      registrado_por: "sup-1",
      fecha_canje: buildVenezuelaDeliveryDateIso("2026-11-01"),
      anulado_at: null,
      anulado_por: null,
      motivo_anulacion: null,
      version: 1,
      deleted_at: null,
      created_at: "2026-11-01T16:00:00.000Z",
      updated_at: "2026-11-01T16:00:00.000Z",
    };

    const res = evaluateOrderPrizeEligibility(unpaidOrder, [], [redemption], [], CONFIG_DEFAULTS);
    expect(res.hasOrphanedRedemption).toBe(true);
    expect(res.status).toBe("canje_en_revision");
    expect(toVenezuelaDateOnly(redemption.fecha_canje)).toBe("2026-11-01");
  });

  it("enforces role permissions for prizes and concessions", () => {
    expect(canManagePrizesCatalog("owner")).toBe(true);
    expect(canManagePrizesCatalog("admin")).toBe(true);
    expect(canManagePrizesCatalog("supervisor")).toBe(false);
    expect(canManagePrizesCatalog("promotor")).toBe(false);

    expect(canViewPrizesCatalog("supervisor")).toBe(true);
    expect(canViewPrizesCatalog("promotor")).toBe(false);
    expect(canViewPrizesCatalog("cobrador")).toBe(false);

    expect(canRedeemPrize("supervisor")).toBe(true);
    expect(canRedeemPrize("promotor")).toBe(false);
    expect(canGrantPrizeConcession("supervisor")).toBe(false);
    expect(canGrantPrizeConcession("owner")).toBe(true);
    expect(canToggleOrderPrizeMode("admin")).toBe(true);
    expect(canRevokePrizeRedemption("supervisor")).toBe(false);
    expect(canRevokePrizeRedemption("owner")).toBe(true);
  });
});
