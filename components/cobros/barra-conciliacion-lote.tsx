"use client";

import { CheckCircle2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usd } from "@/lib/format";

export interface BarraConciliacionLoteProps {
  cantidadSeleccionada: number;
  totalSeleccionadoUsd: number;
  procesando?: boolean;
  onVerificar: () => void;
  onDeseleccionar: () => void;
  className?: string;
}

export function BarraConciliacionLote({
  cantidadSeleccionada,
  totalSeleccionadoUsd,
  procesando = false,
  onVerificar,
  onDeseleccionar,
  className = "",
}: BarraConciliacionLoteProps) {
  if (cantidadSeleccionada <= 0) return null;

  return (
    <aside
      aria-label="Acciones de conciliación en lote"
      className={`fixed bottom-20 md:bottom-6 left-3 right-3 md:left-1/2 md:-translate-x-1/2 md:w-auto md:min-w-[480px] z-40 animate-in fade-in slide-in-from-bottom-3 duration-200 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface/95 p-3 sm:px-4 sm:py-3 shadow-float backdrop-blur-md">
        {/* Info de selección */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-white font-bold text-xs">
            {cantidadSeleccionada}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted truncate">Seleccionados</span>
            <span className="text-sm font-bold text-foreground">
              {usd(totalSeleccionadoUsd)}
            </span>
          </div>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-1.5 ml-auto">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={procesando}
            onClick={onDeseleccionar}
            className="min-h-[44px] text-xs font-semibold text-muted hover:text-foreground gap-1 px-3 active:scale-[0.98]"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            <span>Deseleccionar</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={procesando}
            onClick={onVerificar}
            className="min-h-[44px] text-xs font-bold gap-1.5 px-4 bg-success hover:bg-success/90 text-white shadow-sm active:scale-[0.98]"
          >
            {procesando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                <span>Verificando...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                <span>Verificar seleccionados</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}
