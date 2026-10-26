"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Profile } from "@/types";
import {
  escribirSesion,
  esSnapshotServidor,
  obtenerSnapshot,
  obtenerSnapshotServidor,
  parsearPerfil,
  suscribir,
} from "./session-store";

interface SessionValue {
  user: Profile | null;
  ready: boolean;
  signIn: (profile: Profile) => void;
  signOut: () => void;
  updateUser: (profile: Profile) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(suscribir, obtenerSnapshot, obtenerSnapshotServidor);
  const ready = !esSnapshotServidor(snapshot);
  const user = useMemo(() => parsearPerfil(snapshot), [snapshot]);

  const signIn = useCallback((profile: Profile) => escribirSesion(profile), []);
  const signOut = useCallback(() => escribirSesion(null), []);
  const updateUser = useCallback((profile: Profile) => escribirSesion(profile), []);

  const value = useMemo(
    () => ({ user, ready, signIn, signOut, updateUser }),
    [user, ready, signIn, signOut, updateUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de SessionProvider");
  return ctx;
}
