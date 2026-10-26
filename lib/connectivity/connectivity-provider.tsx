"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

function suscribir(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function obtenerSnapshot(): boolean {
  return navigator.onLine;
}

function obtenerSnapshotServidor(): boolean {
  return true;
}

interface ConnectivityValue {
  online: boolean;
}

const ConnectivityContext = createContext<ConnectivityValue>({ online: true });

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const online = useSyncExternalStore(suscribir, obtenerSnapshot, obtenerSnapshotServidor);
  const value = useMemo(() => ({ online }), [online]);
  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>;
}

export function useConnectivity(): ConnectivityValue {
  return useContext(ConnectivityContext);
}
