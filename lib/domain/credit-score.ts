import { getPendingBalanceUsd, type Order } from "@/types";

const clamp = (value: number, min = 0, max = 100): number =>
  Math.max(min, Math.min(max, value));

/**
 * Computes a behavioral credit score (0-100) derived from customer payment history:
 * settled vs. overdue delivered orders, repeat order frequency, and cancellation penalties.
 */
export function calculateCreditScore(customerId: string, orders: Order[]): number {
  const customerOrders = orders.filter(
    (o) => o.cliente_id === customerId && o.deleted_at === null,
  );
  if (customerOrders.length === 0) return 50;

  const deliveredOrders = customerOrders.filter((o) => o.fecha_entrega);
  const nowMs = Date.now();
  let settledCount = 0;
  let overdueUnpaidCount = 0;

  for (const order of deliveredOrders) {
    const balance = getPendingBalanceUsd(order);
    const isOverdue = new Date(order.fecha_vencimiento).getTime() < nowMs;
    if (balance <= 0) settledCount += 1;
    else if (isOverdue) overdueUnpaidCount += 1;
  }

  let score = 50;
  if (deliveredOrders.length > 0) {
    score += Math.round(((settledCount - overdueUnpaidCount) / deliveredOrders.length) * 40);
  }
  if (customerOrders.length >= 3) score += 10;
  else if (customerOrders.length >= 2) score += 5;

  score -= customerOrders.filter((o) => o.estado === "cancelado").length * 5;

  return clamp(score);
}

export const calcularScore = calculateCreditScore;
