import { describe, it, expect } from "vitest";
import type { Payment } from "@/types";
import { summarizeReconciliation, resolveReconciliationPeriodRange } from "@/lib/domain/reconciliation";

function createMockPayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: "cobro-" + Math.random().toString(36).slice(2, 7),
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    registrado_por: "user-1",
    supervisor_id: null,
    cobrador_id: null,
    monto: 50,
    moneda: "USD",
    tasa_aplicada: 40,
    monto_usd: 50,
    metodo_pago: "efectivo_usd",
    numero_recibo: "REC-001",
    numero_transaccion: null,
    banco_emisor: null,
    fecha_cobro: "2026-10-26T10:00:00Z",
    verificado: false,
    verificado_por: null,
    verificado_at: null,
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-10-26T10:00:00Z",
    updated_at: "2026-10-26T10:00:00Z",
    ...overrides,
  };
}

describe("summarizeReconciliation", () => {
  it("handles empty list returning zero totals and pctVerificado 0", () => {
    const summary = summarizeReconciliation([]);
    expect(summary.totalCobros).toBe(0);
    expect(summary.totalUsd).toBe(0);
    expect(summary.totalVerificadoUsd).toBe(0);
    expect(summary.totalPendienteUsd).toBe(0);
    expect(summary.cobrosVerificadosCount).toBe(0);
    expect(summary.cobrosPendientesCount).toBe(0);
    expect(summary.pctVerificado).toBe(0);
    expect(summary.metodosActivos).toHaveLength(0);
  });

  it("computes totals accurately with verified and pending payments", () => {
    const payments: Payment[] = [
      createMockPayment({ monto_usd: 100, verificado: true, metodo_pago: "efectivo_usd" }),
      createMockPayment({ monto_usd: 50, verificado: false, metodo_pago: "pago_movil", moneda: "VES", monto: 2000, tasa_aplicada: 40 }),
      createMockPayment({ monto_usd: 50, verificado: false, metodo_pago: "zelle" }),
    ];

    const summary = summarizeReconciliation(payments);
    expect(summary.totalCobros).toBe(3);
    expect(summary.totalUsd).toBe(200);
    expect(summary.totalVerificadoUsd).toBe(100);
    expect(summary.totalPendienteUsd).toBe(100);
    expect(summary.cobrosVerificadosCount).toBe(1);
    expect(summary.cobrosPendientesCount).toBe(2);
    expect(summary.pctVerificado).toBe(50);
  });

  it("ignores soft-deleted payments", () => {
    const payments: Payment[] = [
      createMockPayment({ monto_usd: 80, verificado: false }),
      createMockPayment({ monto_usd: 120, verificado: true, deleted_at: "2026-10-26T12:00:00Z" }),
    ];

    const summary = summarizeReconciliation(payments);
    expect(summary.totalCobros).toBe(1);
    expect(summary.totalUsd).toBe(80);
    expect(summary.totalPendienteUsd).toBe(80);
  });

  it("breaks down by payment method and calculates VES equivalents", () => {
    const payments: Payment[] = [
      createMockPayment({ monto_usd: 50, metodo_pago: "efectivo_usd", verificado: true }),
      createMockPayment({ monto_usd: 25, metodo_pago: "pago_movil", moneda: "VES", monto: 1000, tasa_aplicada: 40, verificado: false }),
      createMockPayment({ monto_usd: 25, metodo_pago: "pago_movil", moneda: "USD", tasa_aplicada: 40, verificado: false }),
    ];

    const summary = summarizeReconciliation(payments);
    const cashUsd = summary.porMetodo.efectivo_usd;
    expect(cashUsd.cantidad).toBe(1);
    expect(cashUsd.totalUsd).toBe(50);
    expect(cashUsd.verificadosCount).toBe(1);
    expect(cashUsd.pendientesCount).toBe(0);

    const mobilePay = summary.porMetodo.pago_movil;
    expect(mobilePay.cantidad).toBe(2);
    expect(mobilePay.totalUsd).toBe(50);
    expect(mobilePay.pendientesCount).toBe(2);
    expect(mobilePay.totalVes).toBe(2000);

    expect(summary.metodosActivos).toHaveLength(2);
  });

  it("guards against NaN or null in rates or amounts", () => {
    const payments: Payment[] = [
      createMockPayment({ monto_usd: Number.NaN, monto: Number.NaN, tasa_aplicada: 0 }),
      createMockPayment({ monto_usd: 30, moneda: "VES", monto: 1200, tasa_aplicada: Number.NaN }),
    ];

    const summary = summarizeReconciliation(payments);
    expect(summary.totalUsd).toBe(30);
    expect(Number.isNaN(summary.totalUsd)).toBe(false);
  });
});

describe("resolveReconciliationPeriodRange", () => {
  const fixedDate = new Date("2026-10-26T12:00:00Z");

  it("resolves 'hoy' as current date", () => {
    const range = resolveReconciliationPeriodRange("hoy", undefined, fixedDate);
    expect(range.desde).toBe("2026-10-26");
    expect(range.hasta).toBe("2026-10-26");
  });

  it("resolves 'ayer' as previous day", () => {
    const range = resolveReconciliationPeriodRange("ayer", undefined, fixedDate);
    expect(range.desde).toBe("2026-10-25");
    expect(range.hasta).toBe("2026-10-25");
  });

  it("resolves 'semana' covering the last 7 days", () => {
    const range = resolveReconciliationPeriodRange("semana", undefined, fixedDate);
    expect(range.desde).toBe("2026-10-20");
    expect(range.hasta).toBe("2026-10-26");
  });

  it("resolves 'mes' from the 1st of the current month", () => {
    const range = resolveReconciliationPeriodRange("mes", undefined, fixedDate);
    expect(range.desde).toBe("2026-10-01");
    expect(range.hasta).toBe("2026-10-26");
  });

  it("resolves 'rango' with custom values", () => {
    const range = resolveReconciliationPeriodRange("rango", { desde: "2026-10-05", hasta: "2026-10-15" }, fixedDate);
    expect(range.desde).toBe("2026-10-05");
    expect(range.hasta).toBe("2026-10-15");
  });
});
