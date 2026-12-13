"use client";

import { useState } from "react";
import { AlertTriangle, CloudCheck, RefreshCw, WifiOff } from "lucide-react";
import { SyncStatusDrawer } from "@/components/sync/sync-status-drawer";
import { useConnectivity } from "@/lib/connectivity/connectivity-provider";
import { useSync } from "@/lib/sync/sync-context";

function getLiveStatusSentence(params: {
  online: boolean;
  sincronizando: boolean;
  hasSyncError: boolean;
  pendingCount: number;
}): string {
  const { online, sincronizando, hasSyncError, pendingCount } = params;
  const pendingSuffix = `${pendingCount} cambio${pendingCount === 1 ? "" : "s"} pendiente${pendingCount === 1 ? "" : "s"} por sincronizar.`;

  if (!online) {
    return pendingCount > 0
      ? `Sin conexión. ${pendingSuffix}`
      : "Sin conexión. Los cambios se guardan en el dispositivo.";
  }
  if (sincronizando) {
    return "Sincronizando cambios pendientes.";
  }
  if (hasSyncError) {
    return "Error de sincronización pendiente.";
  }
  if (pendingCount > 0) {
    return pendingSuffix;
  }
  return "En línea y sincronizado.";
}

export function OfflineBadge() {
  const { online } = useConnectivity();
  const { pendingCount = 0, pendingMutations = [], sincronizando = false } = useSync();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const hasSyncError = pendingMutations.some((m) => Boolean(m.ultimoError));
  const liveStatus = getLiveStatusSentence({
    online,
    sincronizando,
    hasSyncError,
    pendingCount,
  });

  const basePillClass =
    "group relative inline-flex h-8 sm:h-8.5 items-center justify-center gap-1.5 rounded-full border px-2 sm:px-2.5 text-xs font-medium leading-none transition-colors cursor-pointer select-none shrink-0 active:scale-[0.97] after:absolute after:-inset-y-1.5 after:-inset-x-1 after:content-['']";

  let buttonClassName: string;
  let titleText: string;
  let ariaLabel: string;
  let content: React.ReactNode;

  if (!online) {
    buttonClassName = `${basePillClass} bg-warning-soft hover:bg-warning-soft/80 text-warning border-warning-border`;
    titleText =
      "Sin conexión. Los cambios se guardan en el dispositivo y se sincronizarán al recuperar señal. Toca para ver detalles.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <WifiOff className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only whitespace-nowrap">Sin conexión</span>
        {pendingCount > 0 ? (
          <span
            className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-warning px-1 text-xs font-bold leading-none text-warning-foreground tabular-nums"
            aria-hidden="true"
          >
            {pendingCount}
          </span>
        ) : null}
      </>
    );
  } else if (sincronizando) {
    buttonClassName = `${basePillClass} bg-primary-soft hover:bg-primary-soft/80 text-primary border-primary-border`;
    titleText = "Sincronizando cambios con el servidor. Toca para ver detalles.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <RefreshCw className="h-3.5 w-3.5 shrink-0 text-primary animate-spin" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only whitespace-nowrap">Sincronizando</span>
      </>
    );
  } else if (hasSyncError) {
    buttonClassName = `${basePillClass} bg-danger-soft hover:bg-danger-soft/80 text-danger border-danger-border`;
    titleText = "Hay errores pendientes de sincronización. Toca para revisar.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only whitespace-nowrap">Error de sync</span>
        {pendingCount > 0 ? (
          <span
            className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-xs font-bold leading-none text-danger-foreground tabular-nums"
            aria-hidden="true"
          >
            {pendingCount}
          </span>
        ) : null}
      </>
    );
  } else if (pendingCount > 0) {
    buttonClassName = `${basePillClass} bg-primary-soft hover:bg-primary-soft/80 text-primary border-primary-border`;
    titleText = "Hay cambios locales pendientes. Toca para ver estado y sincronizar.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <RefreshCw
          className="h-3.5 w-3.5 shrink-0 text-primary transition-transform duration-200 group-hover:rotate-45"
          aria-hidden="true"
        />
        <span className="sr-only sm:not-sr-only whitespace-nowrap">Sincronizar</span>
        <span
          className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold leading-none text-primary-foreground tabular-nums animate-in fade-in zoom-in duration-150"
          aria-hidden="true"
        >
          {pendingCount}
        </span>
      </>
    );
  } else {
    buttonClassName = `${basePillClass} bg-surface/90 hover:bg-surface-hover text-foreground/80 border-border/80`;
    titleText = "Conexión activa con el servidor. Datos al día. Toca para ver detalles.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <span className="h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
        <CloudCheck className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-foreground transition-colors" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only whitespace-nowrap text-muted group-hover:text-foreground transition-colors">
          En línea
        </span>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        data-testid="offline-badge"
        onClick={() => setDrawerOpen(true)}
        title={titleText}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={drawerOpen}
        className={buttonClassName}
      >
        {content}
      </button>

      <span role="status" aria-atomic="true" className="sr-only">
        {liveStatus}
      </span>

      <SyncStatusDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
