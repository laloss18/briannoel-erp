import type { EstadoPedido } from "@/types";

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
