import type { AppConfig } from "@/lib/domain/config";
import {
  getPendingBalanceUsd,
  roundCurrency,
  roundUnitPrice,
  type Order,
  type Payment,
  type PrizeEligibilityStatus,
  type PrizeRedemption,
  type Product,
  type ProductReturn,
  type SaleType,
} from "@/types";

export interface PrizeEligibilityEvaluation {
  status: PrizeEligibilityStatus;
  canRedeem: boolean;
  maxPrizes: number;
  redeemedCount: number;
  remainingPrizes: number;
  netUnits: number;
  returnedMoneyUnits: number;
  minUnitsRequired: number;
  isDeliveredOrClosed: boolean;
  isFullPrice: boolean;
  isFullyPaid: boolean;
  paidWithinCreditWindow: boolean;
  hasMinQuantity: boolean;
  hasNoDiscount: boolean;
  hasNoLateFee: boolean;
  hasNoForgivenBalance: boolean;
  hasOrphanedRedemption: boolean;
  isConcession: boolean;
  canGrantConcession: boolean;
  canRevertToNormalPrice: boolean;
  lastPaymentDateVet: string | null;
  dueDateVet: string | null;
  missingReasons: string[];
  estimatedMarginExchangedUsd: number;
}

/**
 * Extracts calendar date `YYYY-MM-DD` in Venezuela timezone (`America/Caracas`, UTC-4).
 * Prevents payments made after 8:00 PM VET on Day 15 from being misclassified as Day 16 UTC.
 */
export function toVenezuelaDateOnly(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const trimmed = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  // Venezuela has been permanently UTC-4 since 2016 (no DST).
  const vetMs = date.getTime() - 4 * 60 * 60 * 1000;
  const vetDate = new Date(vetMs);
  const year = vetDate.getUTCFullYear();
  const month = String(vetDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(vetDate.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Converts a calendar date (`YYYY-MM-DD`) into an unambiguous ISO timestamp at noon VET (UTC-4)
 * so timezone conversion never shifts the delivery day backwards in America/Caracas.
 * Uses `Temporal.PlainDate` when natively available, with a safe fallback for Safari/older runtimes.
 */
export function buildVenezuelaDeliveryDateIso(dateOnly: string | null | undefined): string {
  const trimmed = (dateOnly ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const temporalApi = (globalThis as {
      Temporal?: {
        PlainDate?: {
          from: (input: string) => { year: number; month: number; day: number };
        };
      };
    }).Temporal;
    if (temporalApi?.PlainDate) {
      try {
        const plain = temporalApi.PlainDate.from(trimmed);
        const y = String(plain.year).padStart(4, "0");
        const m = String(plain.month).padStart(2, "0");
        const d = String(plain.day).padStart(2, "0");
        return `${y}-${m}-${d}T12:00:00-04:00`;
      } catch {
        // Fallback to validated YYYY-MM-DD string below
      }
    }
    return `${trimmed}T12:00:00-04:00`;
  }
  return new Date().toISOString();
}

/**
 * Resolves the unit price for a product based on sale type and prize eligibility mode (ADR-44).
 * Preserves 4 decimal places (e.g. $1.4285 * 42 = $60.00).
 */
export function getOrderUnitPriceForMode(
  product: Pick<Product, "precio_base_contado" | "precio_base_credito" | "precio_base_credito_premio"> | null | undefined,
  saleType: SaleType,
  withPrize: boolean,
  config: Pick<AppConfig, "precioUnitarioContado" | "precioUnitarioCredito" | "precioUnitarioPremio">,
): number {
  if (saleType === "contado") {
    return roundUnitPrice(product?.precio_base_contado ?? config.precioUnitarioContado);
  }
  if (withPrize) {
    return roundUnitPrice(product?.precio_base_credito_premio ?? config.precioUnitarioPremio);
  }
  return roundUnitPrice(product?.precio_base_credito ?? config.precioUnitarioCredito);
}

/**
 * Returns the latest active payment date in Venezuela calendar format (`YYYY-MM-DD`).
 */
export function getLastPaymentDateVet(payments: readonly Payment[]): string | null {
  let latest: string | null = null;
  for (const payment of payments) {
    if (payment.deleted_at !== null) continue;
    const dateVet = toVenezuelaDateOnly(payment.fecha_cobro);
    if (!dateVet) continue;
    if (!latest || dateVet > latest) {
      latest = dateVet;
    }
  }
  return latest;
}

/**
 * Evaluates full prize eligibility, redemption quotas, concessions, and orphaned-redemption alerts (ADR-44).
 */
export function evaluateOrderPrizeEligibility(
  order: Order,
  payments: readonly Payment[],
  redemptions: readonly PrizeRedemption[],
  returns: readonly ProductReturn[],
  config: Pick<AppConfig, "precioUnitarioCredito" | "precioUnitarioPremio" | "unidadesMinimasPremio">,
): PrizeEligibilityEvaluation {
  const minUnitsRequired = Math.max(1, Math.floor(config.unidadesMinimasPremio || 42));

  const orderPayments = payments.filter((p) => p.pedido_id === order.id && p.deleted_at === null);
  const activeRedemptions = redemptions.filter(
    (r) => r.pedido_id === order.id && r.deleted_at === null && r.anulado_at === null,
  );
  const redeemedCount = activeRedemptions.reduce((sum, r) => sum + r.cantidad, 0);

  const returnedMoneyUnits = returns
    .filter(
      (d) =>
        d.pedido_id === order.id &&
        d.deleted_at === null &&
        d.tipo_resolucion === "dinero",
    )
    .reduce((sum, d) => sum + d.cantidad, 0);

  const netUnits = Math.max(0, order.cantidad - returnedMoneyUnits);
  const isDeliveredOrClosed = order.estado === "entregado" || order.estado === "cerrado";
  const fullUnitPrice = roundUnitPrice(config.precioUnitarioPremio || 2.0);
  const isFullPrice = order.precio_unitario_usd + 0.0001 >= fullUnitPrice;
  const pendingBalance = getPendingBalanceUsd(order);
  const hasNoForgivenBalance = (order.saldo_condonado_usd ?? 0) <= 0;
  const hasRecordedPayment = orderPayments.length > 0;
  const isFullyPaid =
    pendingBalance <= 0 &&
    hasNoForgivenBalance &&
    order.monto_total_usd > 0 &&
    hasRecordedPayment;

  const lastPaymentDateVet = getLastPaymentDateVet(orderPayments);
  const dueDateVet = toVenezuelaDateOnly(order.fecha_vencimiento);
  const paidWithinCreditWindow = Boolean(
    order.fecha_entrega &&
      isFullyPaid &&
      lastPaymentDateVet &&
      dueDateVet &&
      lastPaymentDateVet <= dueDateVet,
  );

  const hasMinQuantity = netUnits >= minUnitsRequired;
  const hasNoDiscount = (order.descuento_usd ?? 0) <= 0;
  const hasNoLateFee = (order.recargo_mora_usd ?? 0) <= 0;
  const isConcession = Boolean(order.premio_concesion);

  const normalEquivTotal = roundCurrency(netUnits * config.precioUnitarioCredito);
  const estimatedMarginExchangedUsd = order.con_premio
    ? roundCurrency(Math.max(0, order.subtotal_usd - normalEquivTotal))
    : 0;

  const isPrizeOrder = order.tipo_venta === "credito" && Boolean(order.con_premio);
  const isCancelled = order.estado === "cancelado";

  const canRevertToNormalPrice = Boolean(
    isPrizeOrder &&
      !isCancelled &&
      redeemedCount === 0 &&
      hasNoForgivenBalance,
  );

  // Automatic eligibility: full price (no discount), 100% paid & recorded within credit window,
  // delivered/closed, minimum units, and no late fee. Delivery date of the prize itself is flexible.
  const autoEligible = Boolean(
    isPrizeOrder &&
      !isCancelled &&
      isDeliveredOrClosed &&
      isFullPrice &&
      isFullyPaid &&
      paidWithinCreditWindow &&
      hasMinQuantity &&
      hasNoDiscount &&
      hasNoLateFee,
  );

  // Concession waives credit window, late fee, and minimum quantity,
  // but ALWAYS requires delivered/closed, full price, AND 100% recorded payment.
  const concessionEligible = Boolean(
    isPrizeOrder &&
      !isCancelled &&
      isConcession &&
      isDeliveredOrClosed &&
      isFullPrice &&
      isFullyPaid,
  );

  const effectiveEligible = autoEligible || concessionEligible;

  const maxPrizes = !isPrizeOrder || isCancelled
    ? 0
    : isConcession
      ? Math.max(1, Math.floor(netUnits / minUnitsRequired))
      : Math.floor(netUnits / minUnitsRequired);

  const remainingPrizes = effectiveEligible ? Math.max(0, maxPrizes - redeemedCount) : 0;

  // Orphaned redemption check: order has active redemptions but lost eligibility or payment
  const hasOrphanedRedemption =
    redeemedCount > 0 && (!effectiveEligible || redeemedCount > maxPrizes);

  const missingReasons: string[] = [];
  if (!isPrizeOrder) {
    missingReasons.push("El pedido no fue marcado con opción a premio");
  } else if (isCancelled) {
    missingReasons.push("El pedido está cancelado");
  } else {
    if (!isFullPrice) {
      missingReasons.push("El pedido debe estar facturado a precio full");
    }
    if (!isDeliveredOrClosed) {
      missingReasons.push("El pedido aún no ha sido entregado");
    }
    if (!isFullyPaid) {
      if (!hasNoForgivenBalance) {
        missingReasons.push("Tiene saldo condonado (no pagado al 100%)");
      } else {
        missingReasons.push("Pago total pendiente de registrar");
      }
    }
    if (!isConcession) {
      if (!hasMinQuantity) {
        missingReasons.push(`Cantidad neta menor a ${minUnitsRequired} unidades (${netUnits} u)`);
      }
      if (!hasNoDiscount) {
        missingReasons.push("Tiene descuento manual aplicado");
      }
      if (!hasNoLateFee) {
        missingReasons.push("Tiene recargo por mora aplicado");
      }
      if (isFullyPaid && !paidWithinCreditWindow) {
        missingReasons.push("Pagado fuera del plazo de crédito estipulado");
      }
    }
  }

  // Concession can be granted on a full-price prize order that failed an automatic constraint
  const failedAutoConstraint =
    !hasMinQuantity ||
    !hasNoDiscount ||
    !hasNoLateFee ||
    (isFullyPaid && !paidWithinCreditWindow) ||
    Boolean(
      !isFullyPaid &&
        dueDateVet &&
        toVenezuelaDateOnly(new Date().toISOString())! > dueDateVet,
    );

  const canGrantConcession = Boolean(
    isPrizeOrder &&
      !isCancelled &&
      !isConcession &&
      isFullPrice &&
      !autoEligible &&
      failedAutoConstraint,
  );

  let status: PrizeEligibilityStatus;
  if (!isPrizeOrder || isCancelled) {
    status = redeemedCount > 0 ? "canje_en_revision" : "no_aplica";
  } else if (hasOrphanedRedemption) {
    status = "canje_en_revision";
  } else if (redeemedCount > 0 && remainingPrizes === 0) {
    status = "canjeado";
  } else if (redeemedCount > 0 && remainingPrizes > 0) {
    status = "parcialmente_canjeado";
  } else if (autoEligible) {
    status = "elegible";
  } else if (concessionEligible) {
    status = "elegible_concesion";
  } else if (!isFullPrice) {
    status = "no_elegible";
  } else if (!isFullyPaid) {
    const alreadyDisqualified =
      !isConcession &&
      (!hasMinQuantity ||
        !hasNoDiscount ||
        !hasNoLateFee ||
        !hasNoForgivenBalance ||
        Boolean(dueDateVet && toVenezuelaDateOnly(new Date().toISOString())! > dueDateVet));
    status = alreadyDisqualified ? "no_elegible" : "pendiente_pago";
  } else {
    status = "no_elegible";
  }

  return {
    status,
    canRedeem: effectiveEligible && remainingPrizes > 0,
    maxPrizes,
    redeemedCount,
    remainingPrizes,
    netUnits,
    returnedMoneyUnits,
    minUnitsRequired,
    isDeliveredOrClosed,
    isFullPrice,
    isFullyPaid,
    paidWithinCreditWindow,
    hasMinQuantity,
    hasNoDiscount,
    hasNoLateFee,
    hasNoForgivenBalance,
    hasOrphanedRedemption,
    isConcession,
    canGrantConcession,
    canRevertToNormalPrice,
    lastPaymentDateVet,
    dueDateVet,
    missingReasons,
    estimatedMarginExchangedUsd,
  };
}
