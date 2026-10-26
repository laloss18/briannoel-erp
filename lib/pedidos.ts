import type { Tone } from "@/lib/labels";
import { saldoPendienteUsd, type EstadoPedido, type Pedido } from "@/types";

export const ESTADOS_TERMINALES: readonly EstadoPedido[] = [
  "rechazado",
  "cancelado",
  "pagado_total",
  "devuelto",
];

export function esTerminal(estado: EstadoPedido): boolean {
  return ESTADOS_TERMINALES.includes(estado);
}

/** Estados en los que se puede registrar un pago: solo después de la entrega. */
export const ESTADOS_COBRABLES: readonly EstadoPedido[] = ["entregado", "pagado_parcial"];

export function esCobrable(estado: EstadoPedido): boolean {
  return ESTADOS_COBRABLES.includes(estado);
}

/** Identificador corto y legible para mostrar en pantalla. */
export function idCorto(id: string): string {
  return `#${id.slice(-4).toUpperCase()}`;
}

export interface EtapaEntrega {
  label: string;
  tone: Tone;
}

/**
 * Etapa del pedido en el eje de ENTREGA (no de deuda), en lenguaje llano.
 * Es la única pastilla de color de la tarjeta; la deuda se muestra en su propio banner.
 */
export function etapaEntrega(estado: EstadoPedido): EtapaEntrega {
  switch (estado) {
    case "captado":
      return { label: "Por aprobar", tone: "info" };
    case "evaluado":
      return { label: "Por entregar", tone: "info" };
    case "entregado":
    case "pagado_parcial":
    case "pagado_total":
      return { label: "Entregado", tone: "success" };
    case "rechazado":
      return { label: "Rechazado", tone: "danger" };
    case "cancelado":
      return { label: "Cancelado", tone: "neutral" };
    case "devuelto":
      return { label: "Devuelto", tone: "warning" };
  }
}

const MS_DIA = 86_400_000;

function aDiaUtc(iso: string): number {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
}

/**
 * Días transcurridos desde el vencimiento. 0 si el pedido no vence aún, ya está pagado,
 * es terminal o no tiene fecha de vencimiento válida.
 */
export function diasVencido(pedido: Pedido, hoy: string = new Date().toISOString()): number {
  if (esTerminal(pedido.estado) || saldoPendienteUsd(pedido) <= 0) return 0;
  if (!pedido.fecha_vencimiento) return 0;
  const venc = aDiaUtc(pedido.fecha_vencimiento);
  const actual = aDiaUtc(hoy);
  if (Number.isNaN(venc) || Number.isNaN(actual)) return 0;
  return Math.max(0, Math.floor((actual - venc) / MS_DIA));
}
