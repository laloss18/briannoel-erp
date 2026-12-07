"use client";

import { Loader2, UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";

export interface PortfolioAssignmentBarProps {
  cantidadSeleccionada?: number;
  selectedCount?: number;
  totalSeleccionadoUsd?: number;
  totalSelectedUsd?: number;
  procesando?: boolean;
  processing?: boolean;
  onAsignar?: () => void;
  onAssign?: () => void;
  onDeseleccionar?: () => void;
  onDeselectAll?: () => void;
  className?: string;
}

export function PortfolioAssignmentBar({
  cantidadSeleccionada: cantidadProp,
  selectedCount: selectedCountProp,
  totalSeleccionadoUsd: totalProp,
  totalSelectedUsd: totalSelectedProp,
  procesando: procesandoProp,
  processing: processingProp,
  onAsignar,
  onAssign,
  onDeseleccionar,
  onDeselectAll,
  className = "",
}: PortfolioAssignmentBarProps) {
  const cantidadSeleccionada = selectedCountProp ?? cantidadProp ?? 0;
  const totalSeleccionadoUsd = totalSelectedProp ?? totalProp ?? 0;
  const procesando = Boolean(processingProp || procesandoProp);
  const handleAssign = onAssign ?? onAsignar ?? (() => {});
  const handleDeselect = onDeselectAll ?? onDeseleccionar ?? (() => {});

  const { formatearRef } = useCurrencyRef();
  if (cantidadSeleccionada <= 0) return null;

  return (
    <aside
      aria-label="Acciones de asignación de cartera en lote"
      className={`fixed bottom-20 md:bottom-6 left-3 right-3 md:left-1/2 md:-translate-x-1/2 md:w-auto md:min-w-[480px] z-40 animate-in fade-in slide-in-from-bottom-3 duration-200 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface/95 p-3 sm:px-4 sm:py-3 shadow-float backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold font-mono tabular-nums text-xs">
            {cantidadSeleccionada}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted truncate">
              {cantidadSeleccionada === 1
                ? "1 deuda seleccionada"
                : `${cantidadSeleccionada} deudas seleccionadas`}
            </span>
            <span className="text-sm font-bold font-mono tabular-nums text-foreground">
              {formatearRef(totalSeleccionadoUsd)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={procesando}
            onClick={handleDeselect}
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
            onClick={handleAssign}
            className="min-h-[44px] text-xs font-bold gap-1.5 px-4 text-primary-foreground shadow-none active:scale-[0.98]"
          >
            {procesando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                <span>Asignando...</span>
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" aria-hidden />
                <span>Asignar a cobrador</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}

export type BarraAsignacionCarteraProps = PortfolioAssignmentBarProps;
export const BarraAsignacionCartera = PortfolioAssignmentBar;
