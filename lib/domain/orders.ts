import { MS_PER_DAY, toUtcDayMs } from "@/lib/utils/date";
import type { Tone } from "@/lib/utils/labels";
import { getPendingBalanceUsd, type Order, type OrderStatus } from "@/types";

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  "cancelado",
  "cerrado",
];

export function isTerminalOrder(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.includes(status);
}

/** Order statuses eligible for recording a payment: only after delivery. */
export const COLLECTIBLE_ORDER_STATUSES: readonly OrderStatus[] = ["entregado"];

export function isCollectibleOrder(status: OrderStatus): boolean {
  return COLLECTIBLE_ORDER_STATUSES.includes(status);
}

/** Formats a positive integer order correlative as `#0001`, `#0042`, `#1039`, etc. */
export function formatCorrelativeNumber(num: number): string {
  const safe = Math.max(1, Math.trunc(num));
  return `#${String(safe).padStart(4, "0")}`;
}

/**
 * Formats an order's human-readable identifier: prefers numeric correlative (`#0001`),
 * falling back to `formatShortId(id)` for legacy records without `numero_pedido`.
 */
export function formatOrderNumber(
  orderOrId: Pick<Order, "id" | "numero_pedido"> | string,
): string {
  if (typeof orderOrId === "string") {
    return formatShortId(orderOrId);
  }
  if (
    typeof orderOrId.numero_pedido === "number" &&
    Number.isFinite(orderOrId.numero_pedido) &&
    orderOrId.numero_pedido > 0
  ) {
    return formatCorrelativeNumber(orderOrId.numero_pedido);
  }
  return formatShortId(orderOrId.id);
}

/** Computes the next sequential order correlative number from existing orders. */
export function getNextOrderNumber(orders: readonly Pick<Order, "numero_pedido">[]): number {
  let max = 0;
  for (const o of orders) {
    if (typeof o.numero_pedido === "number" && Number.isFinite(o.numero_pedido) && o.numero_pedido > max) {
      max = Math.trunc(o.numero_pedido);
    }
  }
  return max + 1;
}

/**
 * Ensures every order in the array has a sequential `numero_pedido` (chronological backfill
 * for legacy/offline records created before migration 0008).
 */
export function assignMissingOrderNumbers(orders: Order[]): Order[] {
  const missing = orders.filter(
    (o) => !(typeof o.numero_pedido === "number" && Number.isFinite(o.numero_pedido) && o.numero_pedido > 0),
  );
  if (missing.length === 0) return orders;

  let next = getNextOrderNumber(orders);
  const chronologicalMissing = [...missing].sort((a, b) => {
    const da = a.created_at || a.fecha_pedido || "";
    const db = b.created_at || b.fecha_pedido || "";
    if (da !== db) return da.localeCompare(db);
    return a.id.localeCompare(b.id);
  });
  const assignedMap = new Map<string, number>();
  for (const order of chronologicalMissing) {
    assignedMap.set(order.id, next);
    next += 1;
  }

  return orders.map((o) => {
    const assigned = assignedMap.get(o.id);
    return assigned ? { ...o, numero_pedido: assigned } : o;
  });
}

/** Short human-readable identifier displayed on cards and receipts without '#' and supporting >6 digits. */
export function formatShortId(id: string): string {
  if (!id) return "";
  // Check if string has 'p' followed by digits (typical format 0000000p01039 or p100123)
  const pMatch = id.match(/p(\d+)$/i);
  if (pMatch) {
    const digits = pMatch[1];
    const trimmed = digits.replace(/^0+/, "");
    return trimmed.length >= 4 ? trimmed : digits.slice(-4);
  }
  // If id is a pure number or starts with 'ped-' or 'PED-'
  const pedMatch = id.match(/^ped[-_]?(\w+)$/i);
  if (pedMatch) {
    return pedMatch[1].toUpperCase();
  }
  // If id ends with 4 or more digits (e.g. 100123, 1234567, etc.)
  const numMatch = id.match(/(\d{4,})$/);
  if (numMatch) {
    return numMatch[1];
  }
  // Standard UUID hex chunk: last 6 characters
  const clean = id.replace(/[^a-zA-Z0-9]/g, "");
  return clean.length >= 6 ? clean.slice(-6).toUpperCase() : clean.toUpperCase();
}

export interface DeliveryStage {
  label: string;
  tone: Tone;
}

/** Maps an order status to its delivery-stage badge label and tone. */
export function getDeliveryStage(status: OrderStatus): DeliveryStage {
  switch (status) {
    case "captado":
      return { label: "Por aprobar", tone: "info" };
    case "evaluado":
      return { label: "Por entregar", tone: "info" };
    case "entregado":
      return { label: "Entregado", tone: "primary" };
    case "cerrado":
      return { label: "Cerrado", tone: "success" };
    case "cancelado":
      return { label: "Cancelado", tone: "danger" };
  }
}

/**
 * Days elapsed since the order due date (`fecha_vencimiento`).
 * Returns `0` if the order is not yet due, already paid, terminal, or has no valid due date.
 */
export function getDaysOverdue(order: Order, todayIso: string = new Date().toISOString()): number {
  if (isTerminalOrder(order.estado) || getPendingBalanceUsd(order) <= 0) return 0;
  if (!order.fecha_vencimiento) return 0;
  const dueMs = toUtcDayMs(order.fecha_vencimiento);
  const currentMs = toUtcDayMs(todayIso);
  if (Number.isNaN(dueMs) || Number.isNaN(currentMs)) return 0;
  return Math.max(0, Math.floor((currentMs - dueMs) / MS_PER_DAY));
}

/** @deprecated Use `TERMINAL_ORDER_STATUSES` instead. */
export const ESTADOS_TERMINALES = TERMINAL_ORDER_STATUSES;
/** @deprecated Use `isTerminalOrder` instead. */
export const esTerminal = isTerminalOrder;
/** @deprecated Use `COLLECTIBLE_ORDER_STATUSES` instead. */
export const ESTADOS_COBRABLES = COLLECTIBLE_ORDER_STATUSES;
/** @deprecated Use `isCollectibleOrder` instead. */
export const esCobrable = isCollectibleOrder;
/** @deprecated Use `formatShortId` instead. */
export const idCorto = formatShortId;
export const getShortId = formatShortId;
/** @deprecated Use `formatShortId` instead. */
export const formatOrderShortId = formatShortId;
export const getShortOrderId = formatShortId;
export type EtapaEntrega = DeliveryStage;
/** @deprecated Use `getDeliveryStage` instead. */
export const etapaEntrega = getDeliveryStage;
/** @deprecated Use `getDaysOverdue` instead. */
export const diasVencido = getDaysOverdue;
export const computeOverdueDays = getDaysOverdue;
