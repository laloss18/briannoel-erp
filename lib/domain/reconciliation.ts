import { formatDateYmd } from "@/lib/utils/date";
export { formatDateYmd };
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import type { Payment, PaymentMethod } from "@/types";

export type ReconciliationPeriod = "hoy" | "ayer" | "semana" | "mes" | "rango";

export interface DateRange {
  desde: string;
  hasta: string;
}

export function resolvePeriodDateRange(
  period: ReconciliationPeriod,
  custom?: Partial<DateRange>,
  now: Date = new Date(),
): DateRange {
  const todayStr = formatDateYmd(now);

  switch (period) {
    case "hoy":
      return { desde: todayStr, hasta: todayStr };
    case "ayer": {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = formatDateYmd(yesterday);
      return { desde: yesterdayStr, hasta: yesterdayStr };
    }
    case "semana": {
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
      return { desde: formatDateYmd(sevenDaysAgo), hasta: todayStr };
    }
    case "mes": {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return { desde: formatDateYmd(monthStart), hasta: todayStr };
    }
    case "rango":
      return {
        desde: custom?.desde || todayStr,
        hasta: custom?.hasta || todayStr,
      };
  }
}

export interface MethodReconciliationSummary {
  metodo: PaymentMethod;
  label: string;
  cantidad: number;
  totalUsd: number;
  totalVes: number;
  verificadosCount: number;
  pendientesCount: number;
}

export interface ReconciliationSummary {
  totalCobros: number;
  totalUsd: number;
  totalVerificadoUsd: number;
  totalPendienteUsd: number;
  cobrosVerificadosCount: number;
  cobrosPendientesCount: number;
  pctVerificado: number;
  porMetodo: Record<PaymentMethod, MethodReconciliationSummary>;
  metodosActivos: MethodReconciliationSummary[];
}

const ALL_PAYMENT_METHODS: readonly PaymentMethod[] = [
  "efectivo_usd",
  "efectivo_bs",
  "pago_movil",
  "transferencia",
  "zelle",
  "binance",
  "saldo_a_favor",
  "efectivo_eur",
  "transferencia_eur",
];

function createEmptyMethodSummary(method: PaymentMethod): MethodReconciliationSummary {
  return {
    metodo: method,
    label: PAYMENT_METHOD_LABELS[method] || method,
    cantidad: 0,
    totalUsd: 0,
    totalVes: 0,
    verificadosCount: 0,
    pendientesCount: 0,
  };
}

/**
 * Aggregates and totals active payments (`deleted_at === null`) for cash-close
 * and batch reconciliation (ADR-37). Tolerates incomplete or NaN numeric fields.
 */
export function summarizeReconciliation(payments: Payment[]): ReconciliationSummary {
  const byMethod = ALL_PAYMENT_METHODS.reduce<Record<PaymentMethod, MethodReconciliationSummary>>(
    (acc, method) => {
      acc[method] = createEmptyMethodSummary(method);
      return acc;
    },
    {} as Record<PaymentMethod, MethodReconciliationSummary>,
  );

  let totalCobros = 0;
  let totalUsd = 0;
  let totalVerificadoUsd = 0;
  let totalPendienteUsd = 0;
  let cobrosVerificadosCount = 0;
  let cobrosPendientesCount = 0;

  for (const payment of payments) {
    if (payment.deleted_at) continue;

    const amountUsd = Number.isFinite(payment.monto_usd) ? Math.max(0, payment.monto_usd) : 0;
    if (amountUsd <= 0 && (!payment.monto || payment.monto <= 0)) continue;

    const method = payment.metodo_pago;
    if (!byMethod[method]) {
      byMethod[method] = createEmptyMethodSummary(method);
    }

    const methodEntry = byMethod[method];
    totalCobros += 1;
    totalUsd += amountUsd;
    methodEntry.cantidad += 1;
    methodEntry.totalUsd += amountUsd;

    let amountVes = 0;
    if (
      (payment.moneda === "VES" || (payment.moneda as string).toLowerCase() === "ves") &&
      Number.isFinite(payment.monto) &&
      payment.monto > 0
    ) {
      amountVes = payment.monto;
    } else if (Number.isFinite(payment.tasa_aplicada) && payment.tasa_aplicada > 0) {
      amountVes = amountUsd * payment.tasa_aplicada;
    }
    methodEntry.totalVes += amountVes;

    if (payment.verificado) {
      totalVerificadoUsd += amountUsd;
      cobrosVerificadosCount += 1;
      methodEntry.verificadosCount += 1;
    } else {
      totalPendienteUsd += amountUsd;
      cobrosPendientesCount += 1;
      methodEntry.pendientesCount += 1;
    }
  }

  const pctVerificado =
    totalUsd > 0 ? Math.round((totalVerificadoUsd / totalUsd) * 1000) / 10 : 0;
  const metodosActivos = ALL_PAYMENT_METHODS.map((m) => byMethod[m]).filter((m) => m.cantidad > 0);

  return {
    totalCobros,
    totalUsd: Math.round(totalUsd * 100) / 100,
    totalVerificadoUsd: Math.round(totalVerificadoUsd * 100) / 100,
    totalPendienteUsd: Math.round(totalPendienteUsd * 100) / 100,
    cobrosVerificadosCount,
    cobrosPendientesCount,
    pctVerificado,
    porMetodo: byMethod,
    metodosActivos,
  };
}

export const resolveReconciliationPeriodRange = resolvePeriodDateRange;
export const resolvePeriodRange = resolvePeriodDateRange;
export const METODO_PAGO_TITULOS = PAYMENT_METHOD_LABELS;
export type PeriodoConciliacion = ReconciliationPeriod;
export type RangoFechas = DateRange;
export const formatoFechaYmd = formatDateYmd;
export const resolverRangoPeriodo = resolvePeriodDateRange;
export type MetodoConciliacionResumen = MethodReconciliationSummary;
export type ResumenConciliacion = ReconciliationSummary;
export const resumirConciliacion = summarizeReconciliation;
