import type { Pedido } from "@/types";
import { saldoPendienteUsd } from "@/types";

const clamp = (n: number, min = 0, max = 100): number => Math.max(min, Math.min(max, n));

/**
 * Score crediticio (0-100) derivado del comportamiento del cliente:
 * cumplimiento de pago (créditos saldados vs. vencidos impagos), recompra
 * (pedidos recurrentes) y penalizaciones por rechazos. Ya no es manual.
 */
export function calcularScore(clienteId: string, pedidos: Pedido[]): number {
  const ps = pedidos.filter((p) => p.cliente_id === clienteId && p.deleted_at === null);
  if (ps.length === 0) return 50;

  const entregados = ps.filter((p) => p.fecha_entrega);
  const ahora = Date.now();
  let creditosSaldados = 0;
  let vencidosImpagos = 0;
  for (const p of entregados) {
    const saldo = saldoPendienteUsd(p);
    const vencido = new Date(p.fecha_vencimiento).getTime() < ahora;
    if (saldo <= 0) creditosSaldados += 1;
    else if (vencido) vencidosImpagos += 1;
  }

  let score = 50;
  if (entregados.length > 0) {
    score += Math.round(((creditosSaldados - vencidosImpagos) / entregados.length) * 40);
  }
  if (ps.length >= 3) score += 10;
  else if (ps.length >= 2) score += 5;

  score -= ps.filter((p) => p.estado === "rechazado").length * 5;

  return clamp(score);
}
