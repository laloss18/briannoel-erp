import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fechaHora } from "@/lib/format";
import { ESTADO_PEDIDO_LABELS, ESTADO_PEDIDO_TONE } from "@/lib/labels";
import type { PedidoHistorial } from "@/types";

export interface PedidoHistorialTimelineProps {
  historial: PedidoHistorial[];
  nombrePerfil: (id: string | null) => string;
}

export function PedidoHistorialTimeline({
  historial,
  nombrePerfil,
}: PedidoHistorialTimelineProps) {
  if (historial.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-foreground">Historial</h2>
      <ul className="flex flex-col gap-2">
        {historial.map((h) => (
          <li key={h.id}>
            <Card className="flex items-center justify-between gap-2 p-3">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-foreground">
                  {h.estado_anterior ? `${ESTADO_PEDIDO_LABELS[h.estado_anterior]} → ` : ""}
                  {ESTADO_PEDIDO_LABELS[h.estado_nuevo]}
                </span>
                <span className="text-xs text-muted">
                  {fechaHora(h.created_at)} · {nombrePerfil(h.cambiado_por)}
                </span>
                {h.motivo ? <span className="text-xs text-muted">{h.motivo}</span> : null}
              </div>
              <Badge tone={ESTADO_PEDIDO_TONE[h.estado_nuevo]}>
                {ESTADO_PEDIDO_LABELS[h.estado_nuevo]}
              </Badge>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
