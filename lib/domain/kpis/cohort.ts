import { addDays, daysBetween, toDateOnly } from "@/lib/utils/date";
import { roundCurrency, type Order, type Payment } from "@/types";
import {
  DEFAULT_GRACE_DAYS,
  EPSILON,
  type BppConfig,
  type BppOrderSnapshot,
  type BppOrderState,
} from "./types";

export function isDateInRange(
  iso: string | null | undefined,
  startIso: string,
  endIso: string,
): boolean {
  const datePart = toDateOnly(iso);
  return datePart >= startIso && datePart <= endIso;
}

export function isDeliveredOrder(order: Order): boolean {
  return (
    order.deleted_at === null &&
    order.fecha_entrega !== null &&
    (order.estado === "entregado" || order.estado === "cerrado")
  );
}

export function indexActivePaymentsByOrder(payments: Payment[]): Map<string, Payment[]> {
  const index = new Map<string, Payment[]>();
  for (const payment of payments) {
    if (payment.deleted_at !== null) continue;
    const list = index.get(payment.pedido_id);
    if (list) {
      list.push(payment);
    } else {
      index.set(payment.pedido_id, [payment]);
    }
  }
  return index;
}

export function sumPaymentsUpTo(payments: Payment[], cutoffDate?: string): number {
  let total = 0;
  for (const payment of payments) {
    if (cutoffDate && toDateOnly(payment.fecha_cobro) > cutoffDate) continue;
    total += payment.monto_usd;
  }
  return roundCurrency(total);
}

export function buildOrderCohortSnapshot(
  order: Order,
  orderPayments: Payment[],
  cutoffDate: string,
  todayIso: string,
  config: BppConfig,
): BppOrderSnapshot | null {
  if (!isDeliveredOrder(order)) return null;
  const deliveryDate = toDateOnly(order.fecha_entrega);
  if (deliveryDate > cutoffDate) return null;

  const baseAmount = roundCurrency(
    Math.max(0, order.monto_total_usd - (order.recargo_mora_usd ?? 0)),
  );
  const billedBase = baseAmount > 0 ? baseAmount : roundCurrency(order.monto_total_usd);
  const originalSaleType = order.tipo_venta_original ?? order.tipo_venta;
  const cashWindowEnd = addDays(deliveryDate, config.ventanaContadoDias);
  const paidDuringCashWindow = sumPaymentsUpTo(orderPayments, cashWindowEnd);
  const convertedDueToUnpaid =
    originalSaleType === "contado" && paidDuringCashWindow + EPSILON < billedBase;
  const storedConversionDate = order.convertido_a_credito_at
    ? toDateOnly(order.convertido_a_credito_at)
    : null;
  const conversionDate = storedConversionDate ?? (convertedDueToUnpaid ? cashWindowEnd : null);
  const isConvertedAtCutoff = conversionDate !== null && conversionDate <= cutoffDate;
  const saleTypeAtCutoff: "credito" | "contado" =
    originalSaleType === "credito" || isConvertedAtCutoff ? "credito" : "contado";

  const dueDate =
    originalSaleType === "credito"
      ? toDateOnly(order.fecha_vencimiento)
      : isConvertedAtCutoff
        ? addDays(deliveryDate, config.plazoCreditoDias)
        : cashWindowEnd;

  const paymentsAtCutoff = orderPayments.filter(
    (p) => toDateOnly(p.fecha_cobro) <= cutoffDate,
  );
  const paidAtCutoff = roundCurrency(paymentsAtCutoff.reduce((sum, p) => sum + p.monto_usd, 0));
  const collectedVes = roundCurrency(
    paymentsAtCutoff.filter((p) => p.moneda === "VES").reduce((sum, p) => sum + p.monto, 0),
  );
  const collectedUsd = roundCurrency(
    paymentsAtCutoff.filter((p) => p.moneda === "USD").reduce((sum, p) => sum + p.monto, 0),
  );
  const paidByDueDate = sumPaymentsUpTo(orderPayments, dueDate);
  const graceDays = config.diasMora ?? DEFAULT_GRACE_DAYS;
  const lateFeeStartDate = addDays(dueDate, graceDays);
  const paidBeforeLateFee = sumPaymentsUpTo(orderPayments, lateFeeStartDate);

  const storedLateFee = roundCurrency(order.recargo_mora_usd ?? 0);
  let generatedLateFee = 0;
  if (cutoffDate > lateFeeStartDate) {
    if (storedLateFee > 0) {
      generatedLateFee = storedLateFee;
    } else if (paidBeforeLateFee + EPSILON < billedBase && billedBase > 0) {
      generatedLateFee = roundCurrency((billedBase * config.recargoMoraPct) / 100);
    }
  }

  const totalAtCutoff = roundCurrency(billedBase + generatedLateFee);
  const collectedTotal = roundCurrency(Math.min(paidAtCutoff, totalAtCutoff));
  const collectedBase = roundCurrency(Math.min(collectedTotal, billedBase));
  const collectedLateFee = roundCurrency(Math.max(0, collectedTotal - billedBase));
  const remainingBalance = roundCurrency(Math.max(0, totalAtCutoff - collectedTotal));
  const paidAfterCutoff = roundCurrency(
    Math.max(0, sumPaymentsUpTo(orderPayments, todayIso) - paidAtCutoff),
  );
  const verifiedAmount = roundCurrency(
    paymentsAtCutoff.filter((p) => p.verificado).reduce((sum, p) => sum + p.monto_usd, 0),
  );

  const daysOverdue = cutoffDate > dueDate ? daysBetween(dueDate, cutoffDate) : 0;
  const state: BppOrderState =
    remainingBalance <= EPSILON
      ? "pagado"
      : cutoffDate <= dueDate
        ? "en_curso"
        : daysOverdue > graceDays
          ? "moroso"
          : "vencido";

  return {
    pedido: order,
    clienteId: order.cliente_id,
    pedidoId: order.id,
    fechaEntrega: deliveryDate,
    fechaVencimiento: dueDate,
    fechaConversion: conversionDate,
    tipoVentaOriginal: originalSaleType,
    tipoVentaAlCorte: saleTypeAtCutoff,
    facturadoBase: billedBase,
    recargoGenerado: generatedLateFee,
    totalAlCorte: totalAtCutoff,
    cobrado: collectedTotal,
    cobradoBase: collectedBase,
    cobradoAlVencerBase: roundCurrency(Math.min(paidByDueDate, billedBase)),
    cobradoVes: collectedVes,
    cobradoUsd: collectedUsd,
    cobradoRecargo: collectedLateFee,
    cobradoVerificado: Math.min(verifiedAmount, collectedTotal),
    saldo: remainingBalance,
    pagadoPosterior: paidAfterCutoff,
    sinAbonoAlVencer:
      dueDate <= cutoffDate && paidByDueDate <= EPSILON && remainingBalance > EPSILON,
    sinAbonoAlCorte: paidAtCutoff <= EPSILON && remainingBalance > EPSILON,
    estado: state,
    diasVencido: daysOverdue,
    cobradorId: order.cobrador_asignado_id,
    supervisorId: order.supervisor_id,
  };
}
