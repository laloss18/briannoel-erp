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
      className={`fixed bottom-20 md:bottom-6 left-3 right-3 md:left-1/2 md:-translate-x-1/2 md:w-auto md:min-w-[480px] z-40 animate-in fade-in slide-in-from-bottom-3 duration-200 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface/95 p-3 sm:px-4 sm:py-3 shadow-float backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-white font-bold text-xs">
            {selectedCount}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted truncate">Seleccionados</span>
            <span className="text-sm font-bold text-foreground">
              {formatRef(selectedTotalUsd)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isProcessing}
            onClick={onClearSelection}
            className="min-h-[44px] text-xs font-semibold text-muted hover:text-foreground gap-1 px-3 active:scale-[0.98]"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            <span>Deseleccionar</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isProcessing}
            onClick={onVerify}
            className="min-h-[44px] text-xs font-bold gap-1.5 px-4 bg-success hover:bg-success/90 text-white shadow-sm active:scale-[0.98]"
          >
            {isProcessing ? (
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

export const BarraConciliacionLote = BatchReconciliationBar;
