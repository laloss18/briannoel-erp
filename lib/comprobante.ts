import { fecha, usd, ves } from "@/lib/format";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import { idCorto } from "@/lib/pedidos";
import { saldoPendienteUsd, type Cobro, type Pedido } from "@/types";

export interface DatosComprobante {
  cobro: Cobro;
  pedido: Pedido;
  clienteNombre: string;
  cobradorNombre: string;
}

/**
 * Texto plano del recibo para compartir (WhatsApp / portapapeles).
 * El saldo es el ACTUAL del pedido: si hubo cobros posteriores, no coincide con el del momento del pago.
 */
export function construirComprobante({
  cobro,
  pedido,
  clienteNombre,
  cobradorNombre,
}: DatosComprobante): string {
  const recibo = cobro.numero_recibo || `REC-${idCorto(cobro.id).replace("#", "")}`;
  const lineas = [
    "*Briannoel — Comprobante de pago*",
    `Recibo: ${recibo}`,
    `Fecha: ${fecha(cobro.fecha_cobro)}`,
    `Cliente: ${clienteNombre}`,
    `Pedido: ${idCorto(pedido.id)}`,
    "",
    `Monto abonado: ${usd(cobro.monto_usd)}`,
  ];
  if (cobro.moneda === "VES") {
    lineas.push(`Pagado en bolívares: ${ves(cobro.monto)} (tasa ${cobro.tasa_aplicada})`);
  }
  lineas.push(`Método: ${METODO_PAGO_LABELS[cobro.metodo_pago]}`);
  if (cobro.numero_transaccion) lineas.push(`Referencia: ${cobro.numero_transaccion}`);
  lineas.push(
    "",
    `Saldo actual del pedido: ${usd(saldoPendienteUsd(pedido))}`,
    `Vence: ${fecha(pedido.fecha_vencimiento)}`,
    `Atendido por: ${cobradorNombre}`,
  );
  return lineas.join("\n");
}
