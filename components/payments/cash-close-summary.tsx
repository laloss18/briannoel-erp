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
  Calendar,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatVes } from "@/lib/utils/format";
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
  const [activeDatePopover, setActiveDatePopover] = useState<"desde" | "hasta" | null>(null);

  return (
    <div
      data-testid="cash-close-summary"
      className={`rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4.5 shadow-card transition-all duration-200 ${className}`}
    >
      {onChangePeriod && (
        <div className="mb-3 pb-3 border-b border-border/60 flex flex-col gap-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            <div className="flex flex-col sm:flex-row sm:items-center lg:justify-start gap-1.5 sm:gap-2.5">
              <span className="text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                Período de conciliación
              </span>
              {dateRange && (
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-muted/80 border border-border/60 px-2.5 py-0.5 text-xs font-mono tabular-nums font-medium text-foreground whitespace-nowrap">
                  <Calendar className="h-3 w-3 text-muted shrink-0" aria-hidden />
                  {dateRange.desde === dateRange.hasta
                    ? formatDate(dateRange.desde)
                    : `${formatDate(dateRange.desde)} – ${formatDate(dateRange.hasta)}`}
                </span>
              )}
            </div>

            <CapsuleToggle
              size="sm"
              fullWidth
              options={RECONCILIATION_PERIODS.map((p) => ({
                value: p.id,
                label: p.label,
              }))}
              value={period}
              onChange={(val) => {
                setActiveDatePopover(null);
                onChangePeriod(val as ReconciliationPeriod);
              }}
              className="lg:w-auto"
            />
          </div>

          {period === "rango" && onChangeDateRange && dateRange && (
            <div className="relative">
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setActiveDatePopover((prev) => (prev === "desde" ? null : "desde"))
                  }
                  aria-label="Fecha inicial"
                  aria-expanded={activeDatePopover === "desde"}
                  className={cn(
                    "flex items-center justify-between gap-2 min-h-[44px] sm:min-h-[38px] rounded-xl border px-3 py-1.5 text-left transition-all cursor-pointer active:scale-[0.98]",
                    activeDatePopover === "desde"
                      ? "border-primary bg-primary-soft/30 ring-2 ring-primary/20"
                      : "border-border/80 bg-surface-muted/40 hover:border-border-strong",
                  )}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-medium text-muted leading-tight">Desde</span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-foreground truncate">
                      {formatDate(dateRange.desde)}
                    </span>
                  </div>
                  <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveDatePopover((prev) => (prev === "hasta" ? null : "hasta"))
                  }
                  aria-label="Fecha final"
                  aria-expanded={activeDatePopover === "hasta"}
                  className={cn(
                    "flex items-center justify-between gap-2 min-h-[44px] sm:min-h-[38px] rounded-xl border px-3 py-1.5 text-left transition-all cursor-pointer active:scale-[0.98]",
                    activeDatePopover === "hasta"
                      ? "border-primary bg-primary-soft/30 ring-2 ring-primary/20"
                      : "border-border/80 bg-surface-muted/40 hover:border-border-strong",
                  )}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-medium text-muted leading-tight">Hasta</span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-foreground truncate">
                      {formatDate(dateRange.hasta)}
                    </span>
                  </div>
                  <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden />
                </button>
              </div>

              {activeDatePopover && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={cn(
                    "absolute top-full mt-2 z-40 w-[296px] max-w-full p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150",
                    activeDatePopover === "hasta" ? "right-0" : "left-0",
                  )}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
                    <span className="font-bold text-foreground">
                      {activeDatePopover === "desde" ? "Fecha inicial" : "Fecha final"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveDatePopover(null)}
                      aria-label="Cerrar calendario"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                  <InlineCalendar
                    value={activeDatePopover === "desde" ? dateRange.desde : dateRange.hasta}
                    onSelectDate={(selectedIso) => {
                      if (activeDatePopover === "desde") {
                        onChangeDateRange({
                          desde: selectedIso,
                          hasta: selectedIso > dateRange.hasta ? selectedIso : dateRange.hasta,
                        });
                      } else {
                        onChangeDateRange({
                          desde: selectedIso < dateRange.desde ? selectedIso : dateRange.desde,
                          hasta: selectedIso,
                        });
                      }
                      setActiveDatePopover(null);
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Wallet className="h-5 w-5" aria-hidden />
          </div>
          <h2 className="text-sm font-semibold text-foreground tracking-tight truncate">
            {period === "hoy"
              ? "Arqueo de jornada"
              : `Arqueo (${RECONCILIATION_PERIODS.find((p) => p.id === period)?.label ?? "período"})`}
          </h2>
        </div>

        <Button
          type="button"
          data-testid="cash-close-breakdown-toggle"
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="min-h-[44px] shrink-0 text-xs font-semibold text-muted hover:text-foreground gap-1 active:scale-[0.98]"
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

      <div className="mt-3 grid grid-cols-2 lg:grid-cols-12 lg:items-center gap-3 sm:gap-4 rounded-xl bg-surface-muted/60 p-3 sm:p-3.5">
        <div className="lg:col-span-4 flex flex-col">
          <span className="text-xs font-medium text-muted uppercase tracking-wider">
            Total recaudado
          </span>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
            {formatRef(summary.totalUsd)}
          </span>
          <span className="text-xs text-success font-medium flex items-center gap-1 mt-0.5">
            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden />
            {formatRef(summary.totalVerificadoUsd)} verificado
          </span>
          <span className="text-xs text-muted font-mono tabular-nums mt-0.5">
            {summary.totalCobros} cobro{summary.totalCobros !== 1 ? "s" : ""} registrado{summary.totalCobros !== 1 ? "s" : ""}
          </span>
        </div>

        <div className="lg:col-span-4 flex flex-col items-end lg:items-start lg:pl-4 lg:border-l lg:border-border/60">
          <span className="text-xs font-medium text-muted uppercase tracking-wider">
            Por verificar
          </span>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-warning">
            {formatRef(summary.totalPendienteUsd)}
          </span>
          <div className="flex flex-wrap items-center justify-end lg:justify-start gap-2 mt-0.5">
            <span className="text-xs text-muted">
              {summary.cobrosPendientesCount} pendiente
              {summary.cobrosPendientesCount !== 1 ? "s" : ""}
            </span>
            {onFilterPending && summary.cobrosPendientesCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onFilterPending}
                className="min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-semibold gap-1 text-warning border-warning/40 hover:bg-warning-soft active:scale-[0.98]"
                aria-label="Ver pendientes en la lista de cobros"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden />
                <span>Ver pendientes</span>
              </Button>
            )}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-4 lg:pl-4 lg:border-l lg:border-border/60 flex flex-col gap-1.5 pt-1 lg:pt-0">
          <div className="hidden lg:flex items-center justify-between text-xs">
            <span className="font-medium text-muted uppercase tracking-wider">
              Progreso de conciliación
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-border/70">
              <div
                className="h-full rounded-full bg-success transition-all duration-300 ease-out"
                style={{ width: `${Math.min(100, Math.max(0, summary.pctVerificado))}%` }}
                role="progressbar"
                aria-valuenow={summary.pctVerificado}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
            <span className="text-xs font-bold font-mono tabular-nums text-success shrink-0">
              {summary.pctVerificado}%
            </span>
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
                      <p className="text-xs font-semibold text-foreground">{item.label}</p>
                      <p className="text-xs text-muted font-mono tabular-nums">
                        {item.cantidad} cobro{item.cantidad !== 1 ? "s" : ""} ·{" "}
                        {item.pendientesCount} pend.
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold font-mono tabular-nums text-foreground">{formatRef(item.totalUsd)}</p>
                    {item.totalVes > 0 ? (
                      <p className="text-xs font-mono tabular-nums text-muted">{formatVes(item.totalVes)}</p>
                    ) : (
                      <span
                        className={`inline-block text-xs font-medium ${allVerified ? "text-success" : "text-warning"}`}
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
