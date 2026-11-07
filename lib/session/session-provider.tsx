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
  getServerSessionSnapshot,
  getSessionSnapshot,
  isServerSnapshot,
  parseProfileSnapshot,
  subscribeSession,
  writeSession,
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
  const snapshot = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );
  const ready = !isServerSnapshot(snapshot);
  const user = useMemo(() => parseProfileSnapshot(snapshot), [snapshot]);

  const signIn = useCallback((profile: Profile) => writeSession(profile), []);
  const signOut = useCallback(() => writeSession(null), []);
  const updateUser = useCallback((profile: Profile) => writeSession(profile), []);

  const value = useMemo(
    () => ({ user, ready, signIn, signOut, updateUser }),
    [user, ready, signIn, signOut, updateUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
