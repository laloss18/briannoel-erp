import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { AgingSummary } from "@/lib/domain/kpis";

const RISK_LEVELS = [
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
  aging: AgingSummary;
}

export function AgingDebtChart({ aging }: AgingDebtChartProps) {
  const { formatRef, formatWithEquivalent } = useCurrencyRef();
  const maxAmount = Math.max(...aging.buckets.map((b) => b.monto), 0);
  const totalEq = formatWithEquivalent(aging.total);

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Saldo vencido al cierre
          </p>
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-danger">{totalEq.principal}</span>
            <span className="text-xs font-semibold font-mono tabular-nums text-muted">{totalEq.ves}</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">Pedidos vencidos</p>
          <p className="text-lg font-bold font-mono tabular-nums text-foreground">
            {formatNumber(aging.pedidos)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {aging.buckets.map((bucket, index) => {
          const risk = RISK_LEVELS[index] ?? RISK_LEVELS[0];
          const pct = maxAmount > 0 ? Math.max(2, (bucket.monto / maxAmount) * 100) : 0;

          return (
            <div key={bucket.label} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wide",
                      risk.fondo,
                      risk.texto,
                    )}
                  >
                    {risk.etiqueta}
                  </span>
                  <span className="text-xs font-medium text-foreground">{bucket.label}</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-muted">
                  {formatRef(bucket.monto)} · {formatNumber(bucket.pedidos)} pedidos
                </span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-surface-muted"
                role="img"
                aria-label={`${bucket.label}: ${formatRef(bucket.monto)} en ${formatNumber(bucket.pedidos)} pedidos`}
              >
                <div
                  className={cn("h-full rounded-full transition-[width]", risk.barra)}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
