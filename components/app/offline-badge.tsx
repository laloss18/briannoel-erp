"use client";

import { useState } from "react";
import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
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

  const baseCircleClass =
    "group relative inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-colors cursor-pointer select-none shrink-0 active:scale-[0.97]";

  let buttonClassName: string;
  let titleText: string;
  let ariaLabel: string;
  let content: React.ReactNode;

  if (!online) {
    buttonClassName = `${baseCircleClass} bg-warning-soft hover:bg-warning-soft/80 text-warning border-warning-border`;
    titleText =
      "Sin conexión. Los cambios se guardan en el dispositivo y se sincronizarán al recuperar señal. Toca para ver detalles.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <WifiOff className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
        <span className="sr-only">Sin conexión</span>
        {pendingCount > 0 ? (
          <span
            className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-warning text-xs font-bold text-warning-foreground px-1 border border-border tabular-nums"
            aria-hidden="true"
          >
            {pendingCount}
          </span>
        ) : null}
      </>
    );
  } else if (sincronizando) {
    buttonClassName = `${baseCircleClass} bg-primary-soft hover:bg-primary-soft/80 text-primary border-primary-border`;
    titleText = "Sincronizando cambios con el servidor. Toca para ver detalles.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <RefreshCw className="h-4 w-4 shrink-0 text-primary animate-spin" aria-hidden="true" />
        <span className="sr-only">Sincronizando</span>
      </>
    );
  } else if (hasSyncError) {
    buttonClassName = `${baseCircleClass} bg-danger-soft hover:bg-danger-soft/80 text-danger border-danger-border`;
    titleText = "Hay errores pendientes de sincronización. Toca para revisar.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <AlertTriangle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
        <span className="sr-only">Error de sync</span>
        {pendingCount > 0 ? (
          <span
            className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger text-xs font-bold text-danger-foreground px-1 border border-border tabular-nums"
            aria-hidden="true"
          >
            {pendingCount}
          </span>
        ) : null}
      </>
    );
  } else if (pendingCount > 0) {
    buttonClassName = `${baseCircleClass} bg-primary-soft hover:bg-primary-soft/80 text-primary border-primary-border`;
    titleText = "Hay cambios locales pendientes. Toca para ver estado y sincronizar.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <RefreshCw
          className="h-4 w-4 shrink-0 text-primary transition-transform duration-200 group-hover:rotate-45"
          aria-hidden="true"
        />
        <span className="sr-only">Sincronizar</span>
        <span
          className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground px-1 border border-border tabular-nums animate-in fade-in zoom-in duration-150"
          aria-hidden="true"
        >
          {pendingCount}
        </span>
      </>
    );
  } else {
    buttonClassName = `${baseCircleClass} bg-surface hover:bg-surface-hover text-muted border-border`;
    titleText = "Conexión activa con el servidor. Datos al día. Toca para ver detalles.";
    ariaLabel = `${liveStatus} Ver estado de sincronización`;
    content = (
      <>
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success animate-pulse" aria-hidden="true" />
        <span className="sr-only">En línea</span>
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
