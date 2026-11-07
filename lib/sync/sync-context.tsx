"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { countPending } from "@/lib/data/offline/db";
import { syncEngine, type SyncConflictInfo, type SyncEngineResult } from "./sync-engine";

interface SyncContextValue {
  pendingCount: number;
  sincronizando: boolean;
  ultimoSync: Date | null;
  conflictoActual: SyncConflictInfo | null;
  descartarConflicto: () => void;
  sincronizarAhora: () => Promise<SyncEngineResult>;
}

const SyncContext = createContext<SyncContextValue>({
  pendingCount: 0,
  sincronizando: false,
  ultimoSync: null,
  conflictoActual: null,
  descartarConflicto: () => {},
  sincronizarAhora: async () => ({
    sincronizados: 0,
    conflictos: 0,
    errores: 0,
    detallesConflictos: [],
  }),
});

export function SyncProvider({ children }: { children: ReactNode }) {
  const [pendingCount, setPendingCount] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [ultimoSync, setUltimoSync] = useState<Date | null>(null);
  const [conflictoActual, setConflictoActual] = useState<SyncConflictInfo | null>(null);

  const actualizarConteo = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const c = await countPending();
      setPendingCount(c);
    } catch {
      // Ignorar
    }
  }, []);

  const sincronizarAhora = useCallback(async (): Promise<SyncEngineResult> => {
    if (sincronizando) {
      return { sincronizados: 0, conflictos: 0, errores: 0, detallesConflictos: [] };
    }
    setSincronizando(true);
    try {
      const res = await syncEngine.sincronizar();
      setUltimoSync(new Date());
      await actualizarConteo();
      return res;
    } finally {
      setSincronizando(false);
    }
  }, [sincronizando, actualizarConteo]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Conteo inicial diferido para evitar cascada de renders
    const timerInicial = setTimeout(() => {
      void actualizarConteo();
    }, 0);

    // Suscribirse a cambios en la cola de mutaciones
    const desuscribirCola = syncEngine.onCambioCola((conteo) => {
      setPendingCount(conteo);
    });

    // Suscribirse a conflictos LWW
    const desuscribirConflicto = syncEngine.onConflicto((conflicto) => {
      setConflictoActual(conflicto);
    });

    // Auto-sync al recuperar conectividad
    const onOnline = () => {
      sincronizarAhora();
    };

    window.addEventListener("online", onOnline);

    // Actualización inmediata al encolar o desencolar mutaciones locales
    const onQueueChanged = () => {
      void actualizarConteo();
    };
    window.addEventListener("offline-queue-changed", onQueueChanged);

    // Actualizar conteo únicamente al volver a enfocar la pestaña/app (sin polling cada 3s)
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void actualizarConteo();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearTimeout(timerInicial);
      desuscribirCola();
      desuscribirConflicto();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline-queue-changed", onQueueChanged);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [actualizarConteo, sincronizarAhora]);

  const descartarConflicto = useCallback(() => {
    setConflictoActual(null);
  }, []);

  const value = useMemo<SyncContextValue>(
    () => ({
      pendingCount,
      sincronizando,
      ultimoSync,
      conflictoActual,
      descartarConflicto,
      sincronizarAhora,
    }),
    [
      pendingCount,
      sincronizando,
      ultimoSync,
      conflictoActual,
      descartarConflicto,
      sincronizarAhora,
    ],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  return useContext(SyncContext);
}
