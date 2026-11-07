import type { Payment } from "@/types";

/**
 * Resolves explicit collection attribution priority (ADR-32):
 * `cobrador_id` -> `supervisor_id` -> `registrado_por`.
 */
export function getCollectedByUserId(
  payment: Pick<Payment, "cobrador_id" | "supervisor_id" | "registrado_por">,
): string {
  return payment.cobrador_id ?? payment.supervisor_id ?? payment.registrado_por;
}

/** @deprecated Use `getCollectedByUserId` instead. */
export const cobradoPorId = getCollectedByUserId;
export const getCollectedById = getCollectedByUserId;
