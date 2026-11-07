"use client";

import { useState } from "react";
import {
  Wallet,
  ChevronDown,
  CheckCircle2,
  Clock,
  Banknote,
  Smartphone,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { formatVes } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type {
  ReconciliationSummary,
  MethodReconciliationSummary,
  ReconciliationPeriod,
  DateRange,
} from "@/lib/domain/reconciliation";
import type { PaymentMethod } from "@/types";

export interface CashCloseSummaryProps {
  resumen?: ReconciliationSummary;
  summary?: ReconciliationSummary;
  periodo?: ReconciliationPeriod;
  period?: ReconciliationPeriod;
  onCambiarPeriodo?: (periodo: ReconciliationPeriod) => void;
  onChangePeriod?: (period: ReconciliationPeriod) => void;
  rangoFechas?: DateRange;
  dateRange?: DateRange;
  onCambiarRangoFechas?: (rango: DateRange) => void;
  onChangeDateRange?: (range: DateRange) => void;
  onFiltrarPendientes?: () => void;
  onFilterPending?: () => void;
  className?: string;
}

export type CierreCajaResumenProps = CashCloseSummaryProps;

const RECONCILIATION_PERIODS: { id: ReconciliationPeriod; label: string }[] = [
  { id: "hoy", label: "Hoy" },
  { id: "ayer", label: "Ayer" },
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mes" },
  { id: "rango", label: "Personalizado" },
];

function getMethodIcon(method: PaymentMethod) {
  switch (method) {
    case "efectivo_usd":
    case "efectivo_bs":
      return Banknote;
    case "pago_movil":
      return Smartphone;
    case "transferencia":
    case "zelle":
    case "binance":
    default:
      return Building2;
  }
}

export function CashCloseSummary({
  resumen,
  summary: summaryProp,
  periodo,
  period: periodProp = "hoy",
  onCambiarPeriodo,
  onChangePeriod: onChangePeriodProp,
  rangoFechas,
  dateRange: dateRangeProp,
  onCambiarRangoFechas,
  onChangeDateRange: onChangeDateRangeProp,
  onFiltrarPendientes,
  onFilterPending: onFilterPendingProp,
  className = "",
}: CashCloseSummaryProps) {
  const summary = (summaryProp ?? resumen) || {
    totalCobros: 0,
    totalUsd: 0,
    totalVerificadoUsd: 0,
    totalPendienteUsd: 0,
    cobrosVerificadosCount: 0,
    cobrosPendientesCount: 0,
    pctVerificado: 0,
    porMetodo: {} as Record<PaymentMethod, MethodReconciliationSummary>,
    metodosActivos: [],
  };
  const period = periodProp ?? periodo ?? "hoy";
  const onChangePeriod = onChangePeriodProp ?? onCambiarPeriodo;
  const dateRange = dateRangeProp ?? rangoFechas;
  const onChangeDateRange = onChangeDateRangeProp ?? onCambiarRangoFechas;
  const onFilterPending = onFilterPendingProp ?? onFiltrarPendientes;

  const { formatRef } = useCurrencyRef();
  const [isExpanded, setIsExpanded] = useState(false);
  const isFullyReconciled = summary.totalPendienteUsd === 0 && summary.totalCobros > 0;

  return (
    <div
      data-testid="cash-close-summary"
      className={`rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4.5 shadow-subtle transition-all duration-200 ${className}`}
    >
      {onChangePeriod && (
        <div className="mb-3 pb-2.5 border-b border-border/60 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
              Período de conciliación
            </span>
            {dateRange && (
              <span className="text-[11px] text-muted">
                {dateRange.desde === dateRange.hasta
                  ? dateRange.desde
                  : `${dateRange.desde} al ${dateRange.hasta}`}
              </span>
            )}
          </div>

          <CapsuleToggle
            size="sm"
            options={RECONCILIATION_PERIODS.map((p) => ({
              value: p.id,
              label: p.label,
            }))}
            value={period}
            onChange={(val) => onChangePeriod(val as ReconciliationPeriod)}
            className="flex-wrap h-auto p-1 gap-1 max-w-full"
          />

          {period === "rango" && onChangeDateRange && dateRange && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <label className="flex items-center gap-1.5 text-muted">
                <span>Desde:</span>
                <input
                  type="date"
                  value={dateRange.desde}
                  onChange={(e) => onChangeDateRange({ ...dateRange, desde: e.target.value })}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-foreground focus:outline-primary"
                  aria-label="Fecha inicial"
                />
              </label>
              <label className="flex items-center gap-1.5 text-muted">
                <span>Hasta:</span>
                <input
                  type="date"
                  value={dateRange.hasta}
                  onChange={(e) => onChangeDateRange({ ...dateRange, hasta: e.target.value })}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-foreground focus:outline-primary"
                  aria-label="Fecha final"
                />
              </label>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Wallet className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground tracking-tight">
                {period === "hoy"
                  ? "Arqueo de jornada"
                  : `Arqueo (${RECONCILIATION_PERIODS.find((p) => p.id === period)?.label ?? "período"})`}
              </h2>
              {isFullyReconciled ? (
                <Badge tone="success" size="sm" className="shrink-0">
                  Conciliado
                </Badge>
              ) : summary.cobrosPendientesCount > 0 ? (
                <Badge tone="warning" size="sm" className="shrink-0">
                  {summary.cobrosPendientesCount} pendiente
                  {summary.cobrosPendientesCount > 1 ? "s" : ""}
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted truncate">
              {summary.totalCobros} cobro{summary.totalCobros !== 1 ? "s" : ""} ·{" "}
              {summary.pctVerificado}% verificado
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {onFilterPending && summary.cobrosPendientesCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onFilterPending}
              className="min-h-[44px] text-xs font-semibold gap-1.5 text-warning border-warning/40 hover:bg-warning-soft active:scale-[0.98]"
              aria-label="Ver pendientes en la lista de cobros"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden />
              <span>Ver pendientes</span>
            </Button>
          )}

          <Button
            type="button"
            data-testid="cash-close-breakdown-toggle"
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="min-h-[44px] text-xs font-semibold text-muted hover:text-foreground gap-1 active:scale-[0.98]"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Ocultar desglose por método" : "Ver desglose por método"}
          >
            <span>{isExpanded ? "Ocultar" : "Desglose"}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
              aria-hidden
            />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3 rounded-xl bg-surface-muted/60 p-2.5 sm:p-3">
        <div className="flex flex-col">
          <span className="text-[11px] font-medium text-muted uppercase tracking-wider">
            Total recaudado
          </span>
          <span className="text-base sm:text-lg font-bold text-foreground">
            {formatRef(summary.totalUsd)}
          </span>
          <span className="text-[11px] text-success font-medium flex items-center gap-1 mt-0.5">
            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden />
            {formatRef(summary.totalVerificadoUsd)} verificado
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[11px] font-medium text-muted uppercase tracking-wider">
            Por verificar
          </span>
          <span className="text-base sm:text-lg font-bold text-warning">
            {formatRef(summary.totalPendienteUsd)}
          </span>
          <span className="text-[11px] text-muted mt-0.5">
            {summary.cobrosPendientesCount} pendiente
            {summary.cobrosPendientesCount !== 1 ? "s" : ""}
          </span>
        </div>

        <div className="col-span-2 pt-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-border/70">
            <div
              className="h-full rounded-full bg-success transition-all duration-300 ease-out"
              style={{ width: `${Math.min(100, Math.max(0, summary.pctVerificado))}%` }}
              role="progressbar"
              aria-valuenow={summary.pctVerificado}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3.5 pt-3 border-t border-border/70 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              Desglose por método de pago
            </span>
            <span className="text-xs text-muted">
              {summary.metodosActivos.length} método
              {summary.metodosActivos.length !== 1 ? "s" : ""} con cobros
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {summary.metodosActivos.map((item: MethodReconciliationSummary) => {
              const Icon = getMethodIcon(item.metodo);
              const allVerified = item.pendientesCount === 0;

              return (
                <div
                  key={item.metodo}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-surface p-2.5 hover:border-border transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-foreground">
                      <Icon className="h-4 w-4" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{item.label}</p>
                      <p className="text-[11px] text-muted truncate">
                        {item.cantidad} cobro{item.cantidad !== 1 ? "s" : ""} ·{" "}
                        {item.pendientesCount} pend.
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-foreground">{formatRef(item.totalUsd)}</p>
                    {item.totalVes > 0 ? (
                      <p className="text-[10px] text-muted">{formatVes(item.totalVes)}</p>
                    ) : (
                      <span
                        className={`inline-block text-[10px] font-medium ${allVerified ? "text-success" : "text-warning"}`}
                      >
                        {allVerified ? "Listo" : `${item.pendientesCount} pend`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export const CierreCajaResumen = CashCloseSummary;
