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
      <Card className="flex items-center gap-3 p-4">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden />
        <p className="text-sm text-foreground">Todo en orden. No hay alertas para este período.</p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {alertas.map((alerta) => (
        <Card
          key={alerta.id}
          className={cn(
            "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
            alerta.tone === "danger" ? "border-l-4 border-l-danger" : "border-l-4 border-l-warning",
          )}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={cn(
                "mt-0.5 h-5 w-5 shrink-0",
                alerta.tone === "danger" ? "text-danger" : "text-warning",
              )}
              aria-hidden
            />
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold tabular-nums text-foreground">{alerta.titulo}</span>
              <span className="text-sm tabular-nums text-muted">{alerta.detalle}</span>
            </div>
          </div>
          {alerta.href && alerta.accion ? (
            <Link
              href={alerta.href}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[var(--radius-button)] bg-primary-soft px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-border/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2"
            >
              {alerta.accion}
            </Link>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
