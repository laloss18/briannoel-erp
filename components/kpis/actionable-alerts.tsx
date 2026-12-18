import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

export interface KpiActionAlert {
  id: string;
  titulo: string;
  detalle: string;
  tone: "danger" | "warning";
  href?: string;
  accion?: string;
}

export interface ActionableAlertsProps {
  alertas: KpiActionAlert[];
}

export function ActionableAlerts({ alertas }: ActionableAlertsProps) {
  if (alertas.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-success-border/60 bg-success-soft/40 px-3.5 py-2.5 text-xs font-medium text-foreground">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
        <span>Todo al día. No hay alertas activas para este período.</span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
      {alertas.map((alerta) => (
        <Card
          key={alerta.id}
          className={cn(
            "flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between",
            alerta.tone === "danger" ? "border-l-4 border-l-danger" : "border-l-4 border-l-warning",
          )}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                alerta.tone === "danger" ? "text-danger" : "text-warning",
              )}
              aria-hidden
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-semibold tabular-nums text-foreground leading-snug">
                {alerta.titulo}
              </span>
              <span className="text-xs tabular-nums text-muted leading-snug">{alerta.detalle}</span>
            </div>
          </div>
          {alerta.href && alerta.accion ? (
            <Link
              href={alerta.href}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-xl bg-primary-soft px-3.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2"
            >
              {alerta.accion}
            </Link>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
