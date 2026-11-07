"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { useConnectivity } from "@/lib/connectivity/connectivity-provider";
import { useSync } from "@/lib/sync/sync-context";

export function OfflineBadge() {
  const { online } = useConnectivity();
  const { pendingCount, sincronizando, sincronizarAhora } = useSync();

  if (!online) {
    return (
      <span
        role="status"
        data-testid="offline-badge"
        title="Los cambios se guardan en el dispositivo y se sincronizarán al recuperar señal"
        className="relative inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-full bg-warning-soft px-2.5 sm:px-3 text-xs font-semibold text-warning border border-warning/30 shadow-2xs shrink-0"
      >
        <WifiOff className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
        <span className="font-semibold text-xs whitespace-nowrap">
          <span className="sm:hidden">Offline</span>
          <span className="hidden sm:inline">
            Sin conexión{pendingCount > 0 ? ` (${pendingCount} pendiente${pendingCount === 1 ? "" : "s"})` : ""}
          </span>
        </span>
        {pendingCount > 0 ? (
          <span
            className="absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-warning text-[10px] font-black text-warning-foreground px-1 shadow-xs border-2 border-background"
            aria-hidden="true"
          >
            {pendingCount}
          </span>
        ) : null}
      </span>
    );
  }

  // En línea pero con mutaciones locales pendientes por sincronizar
  if (pendingCount > 0) {
    return (
      <button
        type="button"
        data-testid="offline-badge"
        onClick={() => sincronizarAhora()}
        disabled={sincronizando}
        title="Hay cambios locales pendientes. Toca para sincronizar ahora."
        className="group relative inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-full bg-primary-soft/90 hover:bg-primary-soft active:scale-95 px-2.5 sm:px-3 text-xs font-bold text-primary border border-primary/30 shadow-2xs transition-all cursor-pointer select-none shrink-0"
        aria-label={`Sincronizar ${pendingCount} cambio${pendingCount === 1 ? "" : "s"} pendiente${pendingCount === 1 ? "" : "s"}`}
      >
        <RefreshCw
          className={`h-3.5 w-3.5 shrink-0 text-primary transition-transform duration-200 group-hover:rotate-45 ${
            sincronizando ? "animate-spin" : ""
          }`}
          aria-hidden="true"
        />

        <span className="text-xs font-bold whitespace-nowrap">
          {sincronizando ? (
            <span className="text-[11px]">Sincronizando…</span>
          ) : (
            <>
              <span className="sm:hidden">Sync</span>
              <span className="hidden sm:inline">Sincronizar</span>
            </>
          )}
        </span>

        {/* Número de cambios superpuesto en la esquina superior derecha */}
        {!sincronizando ? (
          <span
            className="absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary text-[10px] font-black text-white px-1 shadow-xs border-2 border-background animate-in fade-in zoom-in duration-150"
            aria-hidden="true"
          >
            {pendingCount}
          </span>
        ) : null}
      </button>
    );
  }

  // En línea y completamente al día
  return (
    <span
      data-testid="offline-badge"
      title="Conexión activa con el servidor. Datos al día."
      className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-full bg-surface/80 hover:bg-surface px-2 sm:px-2.5 text-xs font-medium text-muted shadow-2xs border border-border/50 backdrop-blur-xs transition-colors shrink-0"
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-success animate-pulse" aria-hidden="true" />
      <span className="text-xs font-semibold text-foreground/80 whitespace-nowrap hidden xs:inline">
        En línea
      </span>
    </span>
  );
}
