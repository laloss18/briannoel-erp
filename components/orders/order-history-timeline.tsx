import {
  ArrowRightLeft,
  Edit3,
  Gift,
  Percent,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { formatDateTime } from "@/lib/utils/format";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES, type Tone } from "@/lib/utils/labels";
import type { OrderHistory } from "@/types";

export interface OrderHistoryTimelineProps {
  historial?: OrderHistory[];
  history?: OrderHistory[];
  nombrePerfil?: (id: string | null) => string;
  getProfileName?: (id: string | null) => string;
}

interface ParsedHistoryEvent {
  title: string;
  badgeLabel: string;
  badgeTone: Tone;
  icon: LucideIcon;
  details: string[];
}

function parseHistoryEntry(entry: OrderHistory): ParsedHistoryEvent {
  const isStatusChange =
    !entry.estado_anterior || entry.estado_anterior !== entry.estado_nuevo;
  const rawReason = entry.motivo?.trim() ?? "";

  if (isStatusChange) {
    const title = entry.estado_anterior
      ? `${ORDER_STATUS_LABELS[entry.estado_anterior]} → ${ORDER_STATUS_LABELS[entry.estado_nuevo]}`
      : `Pedido ${ORDER_STATUS_LABELS[entry.estado_nuevo].toLowerCase()}`;
    return {
      title,
      badgeLabel: ORDER_STATUS_LABELS[entry.estado_nuevo],
      badgeTone: ORDER_STATUS_TONES[entry.estado_nuevo],
      icon: ArrowRightLeft,
      details: rawReason ? rawReason.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  const lower = rawReason.toLowerCase();

  // Prize mode activated / deactivated (new + legacy format)
  if (
    lower.startsWith("premio activado") ||
    lower.includes("crédito con premio") ||
    lower.includes("credito con premio")
  ) {
    const cleaned = rawReason.replace(/^Premio activado:\s*/i, "");
    return {
      title: "Premio activado",
      badgeLabel: "Premio",
      badgeTone: "primary",
      icon: Gift,
      details: cleaned ? cleaned.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  if (
    lower.startsWith("premio desactivado") ||
    lower.includes("crédito normal") ||
    lower.includes("credito normal")
  ) {
    const cleaned = rawReason.replace(/^Premio desactivado(?:\s*\(crédito normal\))?\s*·?\s*/i, "");
    return {
      title: "Premio desactivado",
      badgeLabel: "Premio",
      badgeTone: "neutral",
      icon: Gift,
      details: cleaned ? cleaned.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  if (lower.startsWith("premio actualizado")) {
    const cleaned = rawReason.replace(/^Premio actualizado\s*·\s*/i, "");
    return {
      title: "Premio actualizado",
      badgeLabel: "Premio",
      badgeTone: "primary",
      icon: Gift,
      details: cleaned ? cleaned.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  if (lower.includes("canje de premio anulado")) {
    return {
      title: "Canje de premio anulado",
      badgeLabel: "Premio",
      badgeTone: "danger",
      icon: Gift,
      details: [rawReason],
    };
  }

  if (lower.includes("canje") && lower.includes("premio")) {
    return {
      title: "Premio canjeado",
      badgeLabel: "Premio",
      badgeTone: "success",
      icon: Gift,
      details: [rawReason],
    };
  }

  if (lower.includes("concesión") || lower.includes("concesion")) {
    const isRevoked = lower.includes("revocad");
    return {
      title: isRevoked ? "Concesión revocada" : "Concesión otorgada",
      badgeLabel: "Concesión",
      badgeTone: isRevoked ? "danger" : "info",
      icon: ShieldCheck,
      details: [rawReason],
    };
  }

  if (lower.startsWith("devolución") || lower.startsWith("devolucion")) {
    return {
      title: "Devolución registrada",
      badgeLabel: "Devolución",
      badgeTone: "warning",
      icon: RotateCcw,
      details: [rawReason],
    };
  }

  if (lower.startsWith("cobrador asignado")) {
    const cleaned = rawReason.replace(/^Cobrador asignado\s*·\s*/i, "");
    return {
      title: "Cobrador asignado",
      badgeLabel: "Cobrador",
      badgeTone: "info",
      icon: UserCheck,
      details: cleaned ? cleaned.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  if (lower.startsWith("descuento actualizado") || lower.startsWith("descuento aplicado")) {
    const cleaned = rawReason.replace(/^Descuento (?:actualizado|aplicado)\s*·\s*/i, "");
    return {
      title: "Descuento actualizado",
      badgeLabel: "Descuento",
      badgeTone: "warning",
      icon: Percent,
      details: cleaned ? cleaned.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  if (lower.startsWith("pedido editado")) {
    const cleaned = rawReason.replace(/^Pedido editado\s*·\s*/i, "");
    return {
      title: "Pedido editado",
      badgeLabel: "Edición",
      badgeTone: "neutral",
      icon: Edit3,
      details: cleaned ? cleaned.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
    };
  }

  return {
    title: "Actualización del pedido",
    badgeLabel: ORDER_STATUS_LABELS[entry.estado_nuevo],
    badgeTone: ORDER_STATUS_TONES[entry.estado_nuevo],
    icon: Edit3,
    details: rawReason ? rawReason.split(" · ").map((s) => s.trim()).filter(Boolean) : [],
  };
}

const ICON_TONE_CLASSES: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-surface-muted text-muted",
  offline: "bg-surface-muted text-muted",
};

export function OrderHistoryTimeline({
  historial: historialProp,
  history: historyProp,
  nombrePerfil: nombrePerfilProp,
  getProfileName: getProfileNameProp,
}: OrderHistoryTimelineProps) {
  const historial = historyProp ?? historialProp ?? [];
  const nombrePerfil =
    getProfileNameProp ?? nombrePerfilProp ?? ((id: string | null) => id ?? "");

  if (historial.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-lg font-semibold text-foreground">Historial</h2>
      <ul className="flex flex-col gap-2.5">
        {historial.map((entry) => {
          const parsed = parseHistoryEntry(entry);
          const Icon = parsed.icon;

          return (
            <li key={entry.id}>
              <Card className="flex flex-col gap-2 p-3.5 bg-surface">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl mt-0.5",
                        ICON_TONE_CLASSES[parsed.badgeTone],
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-foreground leading-snug">
                        {parsed.title}
                      </span>
                      <span className="text-xs text-muted mt-0.5">
                        <span className="font-mono tabular-nums">
                          {formatDateTime(entry.created_at)}
                        </span>{" "}
                        · {nombrePerfil(entry.cambiado_por)}
                      </span>
                    </div>
                  </div>
                  <Badge tone={parsed.badgeTone} size="sm" className="shrink-0">
                    {parsed.badgeLabel}
                  </Badge>
                </div>

                {parsed.details.length > 0 ? (
                  <div className="flex flex-col gap-1 rounded-xl border border-border/50 bg-surface-muted/35 px-3 py-2 text-xs text-foreground/85">
                    {parsed.details.map((line, index) => (
                      <span
                        key={`${entry.id}-detail-${index}`}
                        className="leading-relaxed break-words font-medium"
                      >
                        {line}
                      </span>
                    ))}
                  </div>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export type PedidoHistorialTimelineProps = OrderHistoryTimelineProps;
export const PedidoHistorialTimeline = OrderHistoryTimeline;
