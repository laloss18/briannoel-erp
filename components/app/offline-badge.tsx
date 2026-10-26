"use client";

import { WifiOff } from "lucide-react";
import { useConnectivity } from "@/lib/connectivity/connectivity-provider";

export function OfflineBadge() {
  const { online } = useConnectivity();

  if (online) {
    return (
      <span
        title="Conexión activa con el servidor"
        className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-muted shadow-soft"
      >
        <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
        <span className="hidden text-[11px] font-semibold text-foreground sm:inline">En línea</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      title="Los cambios se guardan en el teléfono y se sincronizarán al recuperar señal"
      className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning border border-warning/30 shadow-soft"
    >
      <WifiOff className="h-3.5 w-3.5 text-warning" aria-hidden />
      <span className="text-[11px] sm:text-xs">Sin conexión — guardando local</span>
    </span>
  );
}
