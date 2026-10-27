"useclient";

import { useState } from "react";
import {
  Wallet,
  ChevronDown,
  CheckCircle2,
  Clock,
  Banknote,
  Smartphone,
  Building2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usd, ves } from "@/lib/format";
import type { ResumenConciliacion, MetodoConciliacionResumen } from "@/lib/conciliacion";
import type { MetodoPago } from "@/types";

interface CierreCajaResumenProps {
  resumen: ResumenConciliacion;
  onFiltrarPendientes?: () => void;
  className?: string;
}

function getIconoMetodo(metodo: MetodoPago) {
  switch (metodo) {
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

export function CierreCajaResumen({
  resumen,
  onFiltrarPendientes,
  className = "",
}: CierreCajaResumenProps) {
  const [desplegado, setDesplegado] = useState(false);
  const estaConciliadoTotal = resumen.totalPendienteUsd === 0 && resumen.totalCobros > 0;

  return (
    <div
      className={`rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4.5 shadow-subtle transition-all duration-200 ${className}`}
    >
      {/* Cabecera compacta con título, avance y toggler */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Wallet className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground tracking-tight">
                Arqueo de jornada
              </h2>
              {estaConciliadoTotal ? (
                <Badge tone="success" size="sm" className="shrink-0">
                  Conciliado
                </Badge>
              ) : resumen.cobrosPendientesCount > 0 ? (
                <Badge tone="warning" size="sm" className="shrink-0">
                  {resumen.cobrosPendientesCount} pendiente{resumen.cobrosPendientesCount > 1 ? "s" : ""}
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted truncate">
              {resumen.totalCobros} cobro{resumen.totalCobros !== 1 ? "s" : ""} · {resumen.pctVerificado}% verificado
            </p>
          </div>
        </div>

        {/* Acciones principales de cabecera */}
        <div className="flex items-center gap-1.5 ml-auto">
          {onFiltrarPendientes && resumen.cobrosPendientesCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onFiltrarPendientes}
              className="min-h-[44px] text-xs font-semibold gap-1.5 text-warning border-warning/40 hover:bg-warning-soft active:scale-[0.98]"
              aria-label="Ver pendientes en la lista de cobros"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden />
              <span>Ver pendientes</span>
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDesplegado(!desplegado)}
            className="min-h-[44px] text-xs font-semibold text-muted hover:text-foreground gap-1 active:scale-[0.98]"
            aria-expanded={desplegado}
            aria-label={desplegado ? "Ocultar desglose por método" : "Ver desglose por método"}
          >
            <span>{desplegado ? "Ocultar" : "Desglose"}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${desplegado ? "rotate-180" : ""}`}
              aria-hidden
            />
          </Button>
        </div>
      </div>

      {/* Barra de progreso de verificación y métricas clave */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3 rounded-xl bg-surface-muted/60 p-2.5 sm:p-3">
        <div className="flex flex-col">
          <span className="text-[11px] font-medium text-muted uppercase tracking-wider">
            Total recaudado
          </span>
          <span className="text-base sm:text-lg font-bold text-foreground">
            {usd(resumen.totalUsd)}
          </span>
          <span className="text-[11px] text-success font-medium flex items-center gap-1 mt-0.5">
            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden />
            {usd(resumen.totalVerificadoUsd)} verificado
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[11px] font-medium text-muted uppercase tracking-wider">
            Por verificar
          </span>
          <span className="text-base sm:text-lg font-bold text-warning">
            {usd(resumen.totalPendienteUsd)}
          </span>
          <span className="text-[11px] text-muted mt-0.5">
            {resumen.cobrosPendientesCount} pendiente{resumen.cobrosPendientesCount !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Barra de progreso visual */}
        <div className="col-span-2 pt-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-border/70">
            <div
              className="h-full rounded-full bg-success transition-all duration-300 ease-out"
              style={{ width: `${Math.min(100, Math.max(0, resumen.pctVerificado))}%` }}
              role="progressbar"
              aria-valuenow={resumen.pctVerificado}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
      </div>

      {/* Desglose colapsable por método de pago */}
      {desplegado && (
        <div className="mt-3.5 pt-3 border-t border-border/70 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              Desglose por método de pago
            </span>
            <span className="text-xs text-muted">
              {resumen.metodosActivos.length} método{resumen.metodosActivos.length !== 1 ? "s" : ""} con cobros
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {resumen.metodosActivos.map((metodo: MetodoConciliacionResumen) => {
              const Icono = getIconoMetodo(metodo.metodo);
              const todoVerificado = metodo.pendientesCount === 0;

              return (
                <div
                  key={metodo.metodo}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-surface p-2.5 hover:border-border transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-foreground">
                      <Icono className="h-4 w-4" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {metodo.label}
                      </p>
                      <p className="text-[11px] text-muted truncate">
                        {metodo.cantidad} cobro{metodo.cantidad !== 1 ? "s" : ""} · {metodo.pendientesCount} pend.
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-foreground">
                      {usd(metodo.totalUsd)}
                    </p>
                    {metodo.totalVes > 0 ? (
                      <p className="text-[10px] text-muted">
                        {ves(metodo.totalVes)}
                      </p>
                    ) : (
                      <span className={`inline-block text-[10px] font-medium ${todoVerificado ? "text-success" : "text-warning"}`}>
                        {todoVerificado ? "Listo" : `${metodo.pendientesCount} pend`}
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
