import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils/format";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from "@/lib/utils/labels";
import type { OrderHistory } from "@/types";

export interface OrderHistoryTimelineProps {
  historial?: OrderHistory[];
  history?: OrderHistory[];
  nombrePerfil?: (id: string | null) => string;
  getProfileName?: (id: string | null) => string;
}

export function OrderHistoryTimeline({
  historial: historialProp,
  history: historyProp,
  nombrePerfil: nombrePerfilProp,
  getProfileName: getProfileNameProp,
}: OrderHistoryTimelineProps) {
  const historial = historyProp ?? historialProp ?? [];
  const nombrePerfil = getProfileNameProp ?? nombrePerfilProp ?? ((id: string | null) => id ?? "");

  if (historial.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-foreground">Historial</h2>
      <ul className="flex flex-col gap-2">
        {historial.map((entry) => (
          <li key={entry.id}>
            <Card className="flex items-center justify-between gap-2 p-3">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-foreground">
                  {entry.estado_anterior ? `${ORDER_STATUS_LABELS[entry.estado_anterior]} → ` : ""}
                  {ORDER_STATUS_LABELS[entry.estado_nuevo]}
                </span>
                <span className="text-xs text-muted">
                  {formatDateTime(entry.created_at)} · {nombrePerfil(entry.cambiado_por)}
                </span>
                {entry.motivo ? <span className="text-xs text-muted">{entry.motivo}</span> : null}
              </div>
              <Badge tone={ORDER_STATUS_TONES[entry.estado_nuevo]}>
                {ORDER_STATUS_LABELS[entry.estado_nuevo]}
              </Badge>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

export type PedidoHistorialTimelineProps = OrderHistoryTimelineProps;
export const PedidoHistorialTimeline = OrderHistoryTimeline;
