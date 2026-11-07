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

/** Short human-readable identifier displayed on cards and receipts. */
export function formatShortId(id: string): string {
  return `#${id.slice(-4).toUpperCase()}`;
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
