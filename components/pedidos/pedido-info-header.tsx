import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fecha, numero } from "@/lib/format";
import { DEUDA_ESTADO_LABELS, DEUDA_ESTADO_TONE } from "@/lib/labels";
import type { Cliente, Pedido } from "@/types";

export interface PedidoInfoHeaderProps {
  pedido: Pedido;
  cliente: Cliente | null;
  nombrePerfil: (id: string | null) => string;
}

export function PedidoInfoHeader({
  pedido,
  cliente,
  nombrePerfil,
}: PedidoInfoHeaderProps) {
  return (
    <Card className="flex flex-col gap-3.5 p-4 sm:p-5 bg-surface shadow-card">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 pb-3 border-b border-border/40">
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-muted font-medium">Cliente</span>
          <Link
            href={`/clientes/${pedido.cliente_id}`}
            className="text-base sm:text-lg font-bold text-primary hover:underline break-words"
          >
            {cliente?.nombre ?? "Cliente"}
          </Link>
        </div>
        <div className="inline-flex self-start sm:self-auto shrink-0 items-center gap-1.5 rounded-xl bg-surface-muted px-3 py-1.5 border border-border/60">
          <span className="text-xs font-semibold text-muted">Volumen:</span>
          <span className="text-sm font-bold text-foreground">{numero(pedido.cantidad)} cajas</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-sm">
        <div className="flex items-center justify-between gap-2 py-0.5">
          <span className="text-muted">Fecha del pedido</span>
          <span className="font-medium text-foreground">{fecha(pedido.fecha_pedido)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 py-0.5">
          <span className="text-muted">Fecha de vencimiento</span>
          <span className="font-medium text-foreground">
            {pedido.estado === "captado" || pedido.estado === "evaluado" || pedido.estado === "rechazado"
              ? "Aún sin entregar"
              : fecha(pedido.fecha_vencimiento)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 py-0.5">
          <span className="text-muted">Estado de cartera</span>
          <Badge tone={DEUDA_ESTADO_TONE[pedido.deuda_estado]} size="sm">
            {DEUDA_ESTADO_LABELS[pedido.deuda_estado]}
          </Badge>
        </div>
        <div className="flex items-center justify-between gap-2 py-0.5">
          <span className="text-muted">
            {pedido.fecha_entrega ? "Entregado por" : "Supervisor asignado"}
          </span>
          <span className="font-medium text-foreground">{nombrePerfil(pedido.supervisor_id)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border/40 text-xs text-muted">
        <span>Captado por: <strong className="text-foreground font-semibold">{nombrePerfil(pedido.promotor_id)}</strong></span>
      </div>
      {pedido.motivo_rechazo ? (
        <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          Motivo del rechazo: {pedido.motivo_rechazo}
        </p>
      ) : null}
    </Card>
  );
}
