import { formatOrderNumber, formatShortId } from "@/lib/domain/orders";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import { getPendingBalanceUsd, type Order, type Payment } from "@/types";

export interface ReceiptPayload {
  cobro: Payment;
  pedido?: Order | null;
  clienteNombre: string;
  cobradorNombre?: string;
}

/**
 * Formats a plain-text payment receipt suitable for WhatsApp and clipboard sharing.
 * Displays the current remaining balance of the order.
 */
export function buildPaymentReceiptText({
  cobro,
  pedido,
  clienteNombre,
  cobradorNombre,
}: ReceiptPayload): string {
  const receiptNumber =
    cobro.numero_recibo || `REC-${formatShortId(cobro.id).replace("#", "")}`;
  const orderLabel = pedido ? formatOrderNumber(pedido) : formatShortId(cobro.pedido_id);
  const lines = [
    "*Briannoel — Comprobante de pago*",
    `Recibo: ${receiptNumber}`,
    `Fecha: ${formatDate(cobro.fecha_cobro)}`,
    `Cliente: ${clienteNombre}`,
    `Pedido: ${orderLabel}`,
    "",
    `Monto abonado: ${formatUsd(cobro.monto_usd)}`,
  ];
  if (cobro.moneda === "VES") {
    lines.push(`Pagado en bolívares: ${formatVes(cobro.monto)} (tasa ${cobro.tasa_aplicada})`);
  }
  lines.push(`Método: ${PAYMENT_METHOD_LABELS[cobro.metodo_pago]}`);
  if (cobro.numero_transaccion) lines.push(`Referencia: ${cobro.numero_transaccion}`);
  if (pedido) {
    lines.push(
      "",
      `Saldo actual del pedido: ${formatUsd(getPendingBalanceUsd(pedido))}`,
      `Vence: ${formatDate(pedido.fecha_vencimiento)}`,
    );
  }
  if (cobradorNombre) {
    lines.push(`Atendido por: ${cobradorNombre}`);
  }
  return lines.join("\n");
}

export type DatosComprobante = ReceiptPayload;
export const construirComprobante = buildPaymentReceiptText;
export const buildReceiptText = buildPaymentReceiptText;
export const buildPaymentReceipt = buildPaymentReceiptText;
