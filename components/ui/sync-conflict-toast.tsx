"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useSync } from "@/lib/sync/sync-context";

const AUTO_DISMISS_MS = 4000;

export function SyncConflictToast() {
  const { conflictoActual, descartarConflicto } = useSync();

  useEffect(() => {
    if (!conflictoActual) return;
    const timer = setTimeout(() => {
      descartarConflicto();
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [conflictoActual, descartarConflicto]);

  if (!conflictoActual) return null;

  return (
    <aside
      role="alert"
      aria-live="polite"
      className="fixed top-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 animate-in fade-in slide-in-from-top-4 duration-200"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-surface p-4 shadow-lg ring-1 ring-black/5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-warning">
            Sincronización LWW (ADR-02)
          </h4>
          <p className="mt-1 text-xs text-foreground/90 leading-relaxed font-medium">
            {conflictoActual.mensaje}
          </p>
        </div>
        <button
          type="button"
          onClick={descartarConflicto}
          aria-label="Cerrar notificación"
          className="flex h-11 w-11 shrink-0 items-center justify-center -mr-2 -mt-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-muted transition-colors active:scale-95"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
