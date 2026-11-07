"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

let currentOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

function subscribeConnectivity(callback: () => void): () => void {
  const handleOnline = () => {
    currentOnline = true;
    callback();
  };
  const handleOffline = () => {
    currentOnline = false;
    callback();
  };
  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);
  return () => {
    window.removeEventListener("online", handleOnline);
    window.removeEventListener("offline", handleOffline);
  };
}

function getConnectivitySnapshot(): boolean {
  return currentOnline;
}

function getServerConnectivitySnapshot(): boolean {
  return true;
}

interface ConnectivityValue {
  online: boolean;
}

const ConnectivityContext = createContext<ConnectivityValue>({ online: true });

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const online = useSyncExternalStore(
    subscribeConnectivity,
    getConnectivitySnapshot,
    getServerConnectivitySnapshot,
  );
  const value = useMemo(() => ({ online }), [online]);
  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>;
}

export function useConnectivity(): ConnectivityValue {
  return useContext(ConnectivityContext);
}
