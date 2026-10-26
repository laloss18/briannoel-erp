import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { numero, usd } from "@/lib/format";
import type { AgingResumen } from "@/lib/kpis";

const RIESGOS = [
  {
    etiqueta: "Bajo",
    barra: "bg-warning",
    texto: "text-warning",
    fondo: "bg-warning-soft",
  },
  {
    etiqueta: "Medio",
    barra: "bg-aging-warn",
    texto: "text-aging-warn-text",
    fondo: "bg-aging-warn-soft",
  },
  {
    etiqueta: "Alto",
    barra: "bg-danger",
    texto: "text-danger",
    fondo: "bg-danger-soft",
  },
  {
    etiqueta: "Crítico",
    barra: "bg-aging-critical",
    texto: "text-aging-critical",
    fondo: "bg-aging-critical-soft",
  },
] as const;

export interface AgingDebtChartProps {
  aging: AgingResumen;
}

export function AgingDebtChart({ aging }: AgingDebtChartProps) {
  const maximo = Math.max(...aging.buckets.map((b) => b.monto), 0);

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Saldo vencido al cierre
          </p>
          <p className="text-2xl font-bold tabular-nums text-danger">{usd(aging.total)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">Pedidos vencidos</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{numero(aging.pedidos)}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {aging.buckets.map((bucket, indice) => {
          const riesgo = RIESGOS[indice] ?? RIESGOS[0];
          const porcentaje = maximo > 0 ? Math.max(2, (bucket.monto / maximo) * 100) : 0;

          return (
            <div key={bucket.label} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", riesgo.fondo, riesgo.texto)}>
                    {riesgo.etiqueta}
                  </span>
                  <span className="text-xs font-medium text-foreground">{bucket.label}</span>
                </div>
                <span className="text-xs tabular-nums text-muted">
                  {usd(bucket.monto)} · {numero(bucket.pedidos)} pedidos
                </span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-surface-muted"
                role="img"
                aria-label={`${bucket.label}: ${usd(bucket.monto)} en ${numero(bucket.pedidos)} pedidos`}
              >
                <div
                  className={cn("h-full rounded-full transition-[width]", riesgo.barra)}
                  style={{ width: `${porcentaje}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
