"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  discardPendingMutation,
  listPending,
  listPendingBlobs,
} from "@/lib/data/offline/db";
import type { PendingMutation } from "@/lib/data/offline/types";
import { isSupabaseMode } from "@/lib/supabase/config";
import { realtimeManager, type RealtimeStatus } from "./realtime-manager";
import { syncEngine, type SyncConflictInfo, type SyncEngineResult } from "./sync-engine";

export interface SyncContextValue {
  pendingCount: number;
  pendingMutations: PendingMutation[];
  pendingBlobsCount: number;
  sincronizando: boolean;
  ultimoSync: Date | null;
  realtimeStatus: RealtimeStatus;
  autoSyncEnabled: boolean;
  setAutoSyncEnabled: (enabled: boolean) => void;
  conflictoActual: SyncConflictInfo | null;
  conflictHistory: SyncConflictInfo[];
  descartarConflicto: () => void;
  limpiarHistorialConflictos: () => void;
  descartarMutacion: (id: string) => Promise<void>;
  sincronizarAhora: () => Promise<SyncEngineResult>;
}

const MAX_CONFLICT_HISTORY = 50;
const AUTO_SYNC_STORAGE_KEY = "briannoel:auto-sync-enabled";
const AUTO_SYNC_DEBOUNCE_MS = 1500;

function readAutoSyncPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(AUTO_SYNC_STORAGE_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

const SyncContext = createContext<SyncContextValue>({
  pendingCount: 0,
  pendingMutations: [],
  pendingBlobsCount: 0,
  sincronizando: false,
  ultimoSync: null,
  realtimeStatus: "offline",
  autoSyncEnabled: true,
  setAutoSyncEnabled: () => {},
  conflictoActual: null,
  conflictHistory: [],
  descartarConflicto: () => {},
  limpiarHistorialConflictos: () => {},
  descartarMutacion: async () => {},
  sincronizarAhora: async () => ({
    sincronizados: 0,
    conflictos: 0,
    errores: 0,
    detallesConflictos: [],
  }),
});

export function SyncProvider({ children }: { children: ReactNode }) {
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingMutations, setPendingMutations] = useState<PendingMutation[]>([]);
  const [pendingBlobsCount, setPendingBlobsCount] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [ultimoSync, setUltimoSync] = useState<Date | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("offline");
  const [autoSyncEnabled, setAutoSyncEnabledState] = useState<boolean>(() => readAutoSyncPreference());
  const [conflictoActual, setConflictoActual] = useState<SyncConflictInfo | null>(null);
  const [conflictHistory, setConflictHistory] = useState<SyncConflictInfo[]>([]);
  const syncingRef = useRef(false);
  const autoSyncRef = useRef(autoSyncEnabled);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    autoSyncRef.current = autoSyncEnabled;
  }, [autoSyncEnabled]);

  const actualizarCola = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const [mutations, blobs] = await Promise.all([listPending(), listPendingBlobs()]);
      setPendingMutations(mutations);
      setPendingCount(mutations.length);
      setPendingBlobsCount(blobs.length);
    } catch {
      // Ignore if IndexedDB is unavailable
    }
  }, []);

  const sincronizarAhora = useCallback(async (): Promise<SyncEngineResult> => {
    if (syncingRef.current) {
      return { sincronizados: 0, conflictos: 0, errores: 0, detallesConflictos: [] };
    }
    syncingRef.current = true;
    setSincronizando(true);
    try {
      const res = await syncEngine.sincronizar();
      if (isSupabaseMode()) {
        await syncEngine.pullDelta();
      }
      setUltimoSync(new Date());
      await actualizarCola();
      return res;
    } finally {
      syncingRef.current = false;
      setSincronizando(false);
    }
  }, [actualizarCola]);

  const descartarMutacion = useCallback(
    async (id: string) => {
      if (typeof window === "undefined") return;
      const current = await listPending();
      const target = current.find((m) => m.id === id);
      await discardPendingMutation(id);
      if (target && isSupabaseMode()) {
        await syncEngine.pullEntity(target.entidad);
      }
      await actualizarCola();
      await syncEngine.notificarCambioCola();
    },
    [actualizarCola],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const timerInicial = setTimeout(() => {
      void actualizarCola();
    }, 0);

    const desuscribirCola = syncEngine.onCambioCola(() => {
      void actualizarCola();
    });

    const desuscribirConflicto = syncEngine.onConflicto((conflicto) => {
      setConflictoActual(conflicto);
      setConflictHistory((prev) => [conflicto, ...prev].slice(0, MAX_CONFLICT_HISTORY));
    });

    const onOnline = () => {
      if (autoSyncRef.current) {
        void sincronizarAhora();
      }
    };
    window.addEventListener("online", onOnline);

    const onQueueChanged = () => {
      void actualizarCola().then(() => {
        if (!autoSyncRef.current) return;
        if (typeof navigator !== "undefined" && !navigator.onLine) return;
        if (autoSyncTimerRef.current) {
          clearTimeout(autoSyncTimerRef.current);
        }
        autoSyncTimerRef.current = setTimeout(() => {
          autoSyncTimerRef.current = null;
          if (!autoSyncRef.current) return;
          if (typeof navigator !== "undefined" && !navigator.onLine) return;
          void listPending().then((list) => {
            // Auto-sync only when there are fresh (untried) mutations to avoid retry loops
            if (list.some((m) => (m.intentos ?? 0) === 0)) {
              void sincronizarAhora();
            }
          });
        }, AUTO_SYNC_DEBOUNCE_MS);
      });
    };
    window.addEventListener("offline-queue-changed", onQueueChanged);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void actualizarCola();
        if (autoSyncRef.current && (typeof navigator === "undefined" || navigator.onLine)) {
          void listPending().then((list) => {
            if (list.some((m) => (m.intentos ?? 0) === 0)) {
              void sincronizarAhora();
            }
          });
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (isSupabaseMode()) {
      realtimeManager.start((status) => {
        setRealtimeStatus(status);
      });
    }

    return () => {
      clearTimeout(timerInicial);
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current);
        autoSyncTimerRef.current = null;
      }
      desuscribirCola();
      desuscribirConflicto();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline-queue-changed", onQueueChanged);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (isSupabaseMode()) {
        realtimeManager.stop();
      }
    };
  }, [actualizarCola, sincronizarAhora]);

  const setAutoSyncEnabled = useCallback(
    (enabled: boolean) => {
      setAutoSyncEnabledState(enabled);
      autoSyncRef.current = enabled;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(AUTO_SYNC_STORAGE_KEY, String(enabled));
        } catch {
          // Ignore storage quota / private mode errors
        }
      }
      if (enabled && (typeof navigator === "undefined" || navigator.onLine)) {
        void listPending().then((list) => {
          if (list.length > 0) {
            void sincronizarAhora();
          }
        });
      }
    },
    [sincronizarAhora],
  );

  const descartarConflicto = useCallback(() => {
    setConflictoActual(null);
  }, []);

  const limpiarHistorialConflictos = useCallback(() => {
    setConflictHistory([]);
  }, []);

  const value = useMemo<SyncContextValue>(
    () => ({
      pendingCount,
      pendingMutations,
      pendingBlobsCount,
      sincronizando,
      ultimoSync,
      realtimeStatus,
      autoSyncEnabled,
      setAutoSyncEnabled,
      conflictoActual,
      conflictHistory,
      descartarConflicto,
      limpiarHistorialConflictos,
      descartarMutacion,
      sincronizarAhora,
    }),
    [
      pendingCount,
      pendingMutations,
      pendingBlobsCount,
      sincronizando,
      ultimoSync,
      realtimeStatus,
      autoSyncEnabled,
      setAutoSyncEnabled,
      conflictoActual,
      conflictHistory,
      descartarConflicto,
      limpiarHistorialConflictos,
      descartarMutacion,
      sincronizarAhora,
    ],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  return useContext(SyncContext);
}
