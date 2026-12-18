import {
  getPendingBalanceUsd,
  roundCurrency,
  type Customer,
  type DebtStatus,
  type Order,
  type Role,
  type Zone,
} from "@/types";

export interface CustomerPortfolioSummary {
  pedidos: number;
  deudaUsd: number;
  deudaEstado: DebtStatus | null;
  diasUltimoPedido: number | null;
}

export const CUSTOMER_INACTIVITY_DAYS = 15;

/**
 * Unified customer activity rule:
 * - If `customer.activo` is explicitly `false`, the customer is inactive.
 * - If the customer has any pending debt (`deudaUsd > 0`), they remain active even past 15 days.
 * - Once pending debt is `$0`, if the last order was `> 15` days ago, the customer is inactive.
 * - A newly registered customer with `0` orders remains active for the first `15` days after `created_at`,
 *   and becomes inactive if `> 15` days have elapsed without placing an order.
 */
export function isCustomerActive(
  customer: Customer,
  summary?: CustomerPortfolioSummary | null,
  nowMs: number = Date.now(),
): boolean {
  if (!customer.activo) return false;
  if (!summary) return customer.activo;

  if (summary.deudaUsd > 0) {
    return true;
  }

  if (summary.pedidos > 0) {
    if (summary.diasUltimoPedido !== null && summary.diasUltimoPedido > CUSTOMER_INACTIVITY_DAYS) {
      return false;
    }
    return true;
  }

  const createdMs = new Date(customer.created_at).getTime();
  if (!Number.isNaN(createdMs)) {
    const daysSinceCreated = Math.max(0, Math.floor((nowMs - createdMs) / 86_400_000));
    if (daysSinceCreated > CUSTOMER_INACTIVITY_DAYS) {
      return false;
    }
  }

  return true;
}

const NON_DEBT_ORDER_STATUSES: readonly string[] = ["cancelado", "rechazado"];

function computeSummaryFromOrders(customerOrders: Order[], nowMs: number): CustomerPortfolioSummary {
  if (customerOrders.length === 0) {
    return { pedidos: 0, deudaUsd: 0, deudaEstado: null, diasUltimoPedido: null };
  }

  let debtSum = 0;
  let hasOverdue = false;
  let hasPaying = false;
  let hasPending = false;
  let latestOrderDate = "";

  for (const order of customerOrders) {
    debtSum += getPendingBalanceUsd(order);
    if (order.deuda_estado === "vencido") hasOverdue = true;
    else if (order.deuda_estado === "pagando") hasPaying = true;
    else if (order.deuda_estado === "pendiente") hasPending = true;
    if (order.fecha_pedido > latestOrderDate) {
      latestOrderDate = order.fecha_pedido;
    }
  }

  const deudaEstado: DebtStatus = hasOverdue
    ? "vencido"
    : hasPaying
      ? "pagando"
      : hasPending
        ? "pendiente"
        : "pagado";

  const diasUltimoPedido = latestOrderDate
    ? Math.max(0, Math.floor((nowMs - new Date(latestOrderDate).getTime()) / 86_400_000))
    : null;

  return {
    pedidos: customerOrders.length,
    deudaUsd: roundCurrency(debtSum),
    deudaEstado,
    diasUltimoPedido,
  };
}

/** Aggregates a single customer's active orders into a portfolio summary. */
export function summarizeCustomer(customerId: string, orders: Order[]): CustomerPortfolioSummary {
  const customerOrders = orders.filter(
    (o) =>
      o.cliente_id === customerId &&
      o.deleted_at === null &&
      !NON_DEBT_ORDER_STATUSES.includes(o.estado),
  );
  return computeSummaryFromOrders(customerOrders, Date.now());
}

/**
 * Precomputes portfolio summaries for all customers in a single O(N) pass over `orders`.
 * Eliminates O(N * M) per-card array filtering in customer listings.
 */
export function buildCustomerSummariesMap(
  orders: Order[],
): Map<string, CustomerPortfolioSummary> {
  const ordersByCustomer = new Map<string, Order[]>();
  for (const order of orders) {
    if (order.deleted_at !== null || NON_DEBT_ORDER_STATUSES.includes(order.estado)) continue;
    const bucket = ordersByCustomer.get(order.cliente_id);
    if (bucket) {
      bucket.push(order);
    } else {
      ordersByCustomer.set(order.cliente_id, [order]);
    }
  }

  const nowMs = Date.now();
  const summaries = new Map<string, CustomerPortfolioSummary>();
  for (const [customerId, customerOrders] of ordersByCustomer.entries()) {
    summaries.set(customerId, computeSummaryFromOrders(customerOrders, nowMs));
  }
  return summaries;
}

export function getZoneName(zoneId: string | null, zones: Zone[]): string | null {
  if (!zoneId) return null;
  return zones.find((z) => z.id === zoneId)?.nombre ?? null;
}

export function getCustomerZone(customer: Customer, zones: Zone[]): Zone | null {
  if (!customer.zona_id) return null;
  return zones.find((z) => z.id === customer.zona_id) ?? null;
}

export function customerHasOverdueDebt(
  clienteId: string,
  orders: readonly Order[],
): boolean {
  return orders.some(
    (order) =>
      order.cliente_id === clienteId &&
      order.deleted_at === null &&
      order.estado !== "cancelado" &&
      order.deuda_estado === "vencido",
  );
}

export function isPromoterBlockedByOverdueDebt(
  role: Role | undefined,
  clienteId: string,
  orders: readonly Order[],
): boolean {
  return role === "promotor" && customerHasOverdueDebt(clienteId, orders);
}

export type ResumenCliente = CustomerPortfolioSummary;
export const resumenCliente = summarizeCustomer;
export const nombreZona = getZoneName;
export const zonaDe = getCustomerZone;
