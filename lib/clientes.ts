import type { Cliente, DeudaEstado, Pedido, Zona } from "@/types";
import { redondear2, saldoPendienteUsd } from "@/types";

export interface ResumenCliente {
  pedidos: number;
  deudaUsd: number;
  deudaEstado: DeudaEstado | null;
  diasUltimoPedido: number | null;
}

const PEDIDOS_SIN_DEUDA: readonly string[] = ["cancelado", "rechazado"];

/** Agrega los pedidos válidos de un cliente en un resumen de cartera. */
export function resumenCliente(clienteId: string, pedidos: Pedido[]): ResumenCliente {
  const propios = pedidos.filter(
    (p) =>
      p.cliente_id === clienteId &&
      p.deleted_at === null &&
      !PEDIDOS_SIN_DEUDA.includes(p.estado),
  );

  const deudaUsd = redondear2(
    propios.reduce((total, pedido) => total + saldoPendienteUsd(pedido), 0),
  );

  let deudaEstado: DeudaEstado | null = null;
  let diasUltimoPedido: number | null = null;
  if (propios.length > 0) {
    if (propios.some((p) => p.deuda_estado === "vencido")) deudaEstado = "vencido";
    else if (propios.some((p) => p.deuda_estado === "pagando")) deudaEstado = "pagando";
    else if (propios.some((p) => p.deuda_estado === "pendiente")) deudaEstado = "pendiente";
    else deudaEstado = "pagado";

    const ultFecha = propios.reduce((max, p) => (p.fecha_pedido > max ? p.fecha_pedido : max), "");
    if (ultFecha) {
      diasUltimoPedido = Math.max(
        0,
        Math.floor((Date.now() - new Date(ultFecha).getTime()) / (1000 * 60 * 60 * 24))
      );
    }
  }

  return { pedidos: propios.length, deudaUsd, deudaEstado, diasUltimoPedido };
}

export function nombreZona(zonaId: string | null, zonas: Zona[]): string | null {
  if (!zonaId) return null;
  return zonas.find((z) => z.id === zonaId)?.nombre ?? null;
}

export function zonaDe(cliente: Cliente, zonas: Zona[]): Zona | null {
  if (!cliente.zona_id) return null;
  return zonas.find((z) => z.id === cliente.zona_id) ?? null;
}
