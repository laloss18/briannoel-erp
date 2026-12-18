"use client";

import { CheckCircle2, AlertTriangle, TrendingUp, Wallet, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { formatNumber, formatPercentage } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { BppMode, BppSummary } from "@/lib/domain/kpis";

export interface CohortSummaryBlocksProps {
  bpp: BppSummary;
  modo: BppMode;
}

export function CohortSummaryBlocks({ bpp, modo: mode }: CohortSummaryBlocksProps) {
  const { formatRef } = useCurrencyRef();
  const billed = mode === "base" ? bpp.facturadoBase : bpp.facturadoBase + bpp.recargoGenerado;
  const collected = mode === "base" ? bpp.cobradoBase : bpp.cobrado;
  const pendingBalance = mode === "base" ? bpp.porCobrarBase : bpp.porCobrar;
  const collectedPct = mode === "base" ? bpp.porcentajeCobrado : bpp.porcentajeCobradoTotal;

  const cashCollected = mode === "base" ? bpp.contado.cobradoBase : bpp.contado.cobrado;
  const creditCollected = mode === "base" ? bpp.credito.cobradoBase : bpp.credito.cobrado;
  const totalMethodsCollected = cashCollected + creditCollected || 1;
  const cashPct = Math.round((cashCollected / totalMethodsCollected) * 100);
  const creditPct = Math.max(0, 100 - cashPct);

  const hasRiskAlert = bpp.morosos > 0 || bpp.sinAbonoAlCorte > 0;

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
      <Card className="flex flex-col justify-between gap-3 p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <TrendingUp className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="font-semibold text-foreground text-sm sm:text-base">
                Progreso de cobro
              </h3>
            </div>
            <Badge
              tone={collectedPct >= 80 ? "success" : collectedPct >= 50 ? "warning" : "danger"}
            >
              {formatPercentage(collectedPct)} recaudado
            </Badge>
          </div>

          <p className="text-xs text-muted">
            {mode === "base"
              ? "Calculado sobre el valor de ventas sin recargos."
              : "Incluye recargos por mora en el monto facturado y cobrado."}
          </p>

          <div className="mt-1 flex flex-col gap-1.5">
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span className="font-medium font-mono tabular-nums text-muted">Cobrado: {formatRef(collected)}</span>
              <span className="font-medium font-mono tabular-nums text-foreground">Total: {formatRef(billed)}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  collectedPct >= 80
                    ? "bg-success"
                    : collectedPct >= 50
                      ? "bg-warning"
                      : "bg-danger"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, collectedPct))}%` }}
              />
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
            <div>
              <span className="text-xs uppercase tracking-wider text-muted font-medium">
                Saldo pendiente
              </span>
              <p
                className={`text-base font-bold font-mono tabular-nums ${pendingBalance > 0 ? "text-warning" : "text-success"}`}
              >
                {formatRef(pendingBalance)}
              </p>
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider text-muted font-medium">
                Cobros verificados
              </span>
              <div className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden />
                <p className="text-base font-bold font-mono tabular-nums text-foreground">
                  {formatPercentage(bpp.tasaVerificacion)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {bpp.recuperacionPosterior > 0 && (
          <div className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-xs text-muted flex items-center justify-between gap-2">
            <span>Cobrado después del período:</span>
            <span className="font-semibold font-mono tabular-nums text-foreground">
              {formatRef(bpp.recuperacionPosterior)}
            </span>
          </div>
        )}
      </Card>

      <Card className="flex flex-col justify-between gap-3 p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  hasRiskAlert ? "bg-danger-soft text-danger" : "bg-success-soft text-success"
                }`}
              >
                {hasRiskAlert ? (
                  <AlertTriangle className="h-4 w-4" aria-hidden />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                )}
              </div>
              <h3 className="font-semibold text-foreground text-sm sm:text-base">
                Salud de cartera
              </h3>
            </div>
            {bpp.morosos > 0 ? (
              <Badge tone="danger">
                {bpp.morosos} {bpp.morosos === 1 ? "moroso" : "morosos"}
              </Badge>
            ) : (
              <Badge tone="success">Al día</Badge>
            )}
          </div>

          <p className="text-xs text-muted">
            Estado de los {formatNumber(bpp.pedidos)} pedidos entregados en el período:
          </p>

          <div className="mt-1 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-success-soft p-2.5 border border-success-border flex flex-col justify-between min-w-0">
                <span className="text-xs uppercase tracking-wider text-success font-semibold">
                  Pagados
                </span>
                <p className="text-base font-bold font-mono tabular-nums text-success my-0.5">
                  {formatNumber(bpp.pagados)}
                </p>
                <span className="text-xs text-muted">completos</span>
              </div>
              <div className="rounded-xl bg-primary-soft/60 p-2.5 border border-primary/20 flex flex-col justify-between min-w-0">
                <span className="text-xs uppercase tracking-wider text-primary font-semibold">
                  En curso
                </span>
                <p className="text-base font-bold font-mono tabular-nums text-primary my-0.5">
                  {formatNumber(bpp.enCurso)}
                </p>
                <span className="text-xs text-muted">vigentes</span>
              </div>
              <div className="rounded-xl bg-warning-soft p-2.5 border border-warning-border flex flex-col justify-between min-w-0">
                <span className="text-xs uppercase tracking-wider text-warning font-semibold">
                  Vencidos
                </span>
                <p
                  className={`text-base font-bold font-mono tabular-nums my-0.5 ${bpp.vencidos > 0 ? "text-warning" : "text-foreground"}`}
                >
                  {formatNumber(bpp.vencidos)}
                </p>
                <span className="text-xs text-muted">1-15 días</span>
              </div>
              <div className="rounded-xl bg-danger-soft p-2.5 border border-danger-border flex flex-col justify-between min-w-0">
                <span className="text-xs uppercase tracking-wider text-danger font-semibold">
                  Morosos
                </span>
                <p
                  className={`text-base font-bold font-mono tabular-nums my-0.5 ${bpp.morosos > 0 ? "text-danger" : "text-foreground"}`}
                >
                  {formatNumber(bpp.morosos)}
                </p>
                <span className="text-xs text-muted">+15 días</span>
              </div>
            </div>

            <div
              className={`rounded-xl px-2.5 py-1.5 text-xs flex flex-wrap items-center justify-between gap-1 ${
                bpp.sinAbonoAlCorte > 0
                  ? "bg-warning-soft text-warning border border-warning-border"
                  : "bg-surface-muted text-muted"
              }`}
            >
              <span>En curso sin abono registrado:</span>
              <span className="font-bold font-mono tabular-nums">
                {formatNumber(bpp.sinAbonoAlCorte)} de{" "}
                {formatNumber(bpp.enCurso + bpp.vencidos + bpp.morosos)} pendientes
              </span>
            </div>
          </div>

          <div className="mt-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <div className="flex items-center gap-1">
                <span className="text-muted">Recargo por mora (16% único):</span>
                <InfoHint
                  texto="Aplica únicamente al superar los 15 días de vencimiento (día 21 desde la entrega) sobre el monto sin recargo."
                  label="Detalle del recargo"
                />
              </div>
              <span className="font-semibold font-mono tabular-nums text-foreground">
                {formatRef(bpp.recargoCobrado)} cobrado de {formatRef(bpp.recargoGenerado)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-muted">
          {bpp.morosos > 0 ? (
            <>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden />
              <span>Requiere seguimiento de cobrador en ruta.</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
              <span>Cartera al día y controlada en este período.</span>
            </>
          )}
        </div>
      </Card>

      <Card className="flex flex-col justify-between gap-3 p-4 md:col-span-2 lg:col-span-1">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted text-foreground">
                <Wallet className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="font-semibold text-foreground text-sm sm:text-base">
                Contado vs Crédito
              </h3>
            </div>
            <span className="text-xs text-muted font-medium font-mono tabular-nums">
              {formatNumber(bpp.pedidos)} pedidos totales
            </span>
          </div>

          <p className="text-xs text-muted">
            Distribución del recaudo según la modalidad de venta asignada.
          </p>

          <div className="mt-1 space-y-2.5">
            <div>
              <div className="flex flex-wrap justify-between gap-1 text-xs mb-1">
                <span className="font-medium text-foreground">
                  Contado ({formatNumber(bpp.contado.pedidos)} pedidos)
                </span>
                <span className="font-semibold font-mono tabular-nums text-foreground">
                  {formatRef(cashCollected)} ({cashPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${cashPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap justify-between gap-1 text-xs mb-1">
                <span className="font-medium text-foreground">
                  Crédito ({formatNumber(bpp.credito.pedidos)} pedidos)
                </span>
                <span className="font-semibold font-mono tabular-nums text-foreground">
                  {formatRef(creditCollected)} ({creditPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-primary-soft border border-primary/30"
                  style={{ width: `${creditPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-2 border-t border-border pt-3 flex justify-between items-center text-xs">
            <span className="text-muted">Facturado base original:</span>
            <span className="font-bold font-mono tabular-nums text-foreground">{formatRef(bpp.facturadoBase)}</span>
          </div>
        </div>

        <div className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-xs text-muted flex items-center justify-between">
          <span>Pedidos devueltos:</span>
          <span className="font-medium font-mono tabular-nums text-foreground">{formatNumber(bpp.pedidosDevueltos)}</span>
        </div>
      </Card>
    </div>
  );
}
