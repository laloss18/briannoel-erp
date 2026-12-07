"use client";

import { CheckCircle2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";

export interface BatchReconciliationBarProps {
  cantidadSeleccionada?: number;
  selectedCount?: number;
  totalSeleccionadoUsd?: number;
  totalSelectedUsd?: number;
  procesando?: boolean;
  processing?: boolean;
  onVerificar?: () => void;
  onVerify?: () => void;
  onDeseleccionar?: () => void;
  onDeselectAll?: () => void;
  className?: string;
}

export type BarraConciliacionLoteProps = BatchReconciliationBarProps;

export function BatchReconciliationBar({
  cantidadSeleccionada,
  selectedCount: selectedCountProp,
  totalSeleccionadoUsd,
  totalSelectedUsd: totalSelectedUsdProp,
  procesando,
  processing,
  onVerificar,
  onVerify: onVerifyProp,
  onDeseleccionar,
  onDeselectAll,
  className = "",
}: BatchReconciliationBarProps) {
  const selectedCount = selectedCountProp ?? cantidadSeleccionada ?? 0;
  const selectedTotalUsd = totalSelectedUsdProp ?? totalSeleccionadoUsd ?? 0;
  const isProcessing = Boolean(processing || procesando);
  const onVerify = onVerifyProp ?? onVerificar ?? (() => {});
  const onClearSelection = onDeselectAll ?? onDeseleccionar ?? (() => {});

  const { formatRef } = useCurrencyRef();
  if (selectedCount <= 0) return null;

  return (
    <aside
      aria-label="Acciones de conciliación en lote"
      className={`fixed bottom-0 left-0 right-0 lg:left-64 z-40 border-t border-border/80 bg-surface/95 backdrop-blur-md shadow-float animate-in fade-in slide-in-from-bottom-3 duration-200 ${className}`}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2.5 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-label={`${selectedCount} seleccionados`}
            className="flex h-9 min-w-9 px-2 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold font-mono text-xs tabular-nums"
          >
            {selectedCount}
          </span>
          <span className="sr-only">Seleccionados</span>
          <span className="text-sm sm:text-base font-bold font-mono text-foreground tabular-nums">
            {formatRef(selectedTotalUsd)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isProcessing}
            onClick={onClearSelection}
            aria-label="Deseleccionar"
            title="Deseleccionar"
            className="h-11 w-11 shrink-0 p-0 rounded-xl text-muted hover:text-foreground hover:bg-surface-muted active:scale-[0.98]"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>

          <Button
            type="button"
            variant="success"
            size="sm"
            disabled={isProcessing}
            onClick={onVerify}
            className="min-h-[44px] shrink-0 whitespace-nowrap text-xs sm:text-sm font-bold gap-1.5 px-4 text-success-foreground active:scale-[0.98]"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
                <span>Verificando...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                <span>Verificar ({selectedCount})</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}

export const BarraConciliacionLote = BatchReconciliationBar;
