import type { Profile } from "@/types";

const STORAGE_KEY = "briannoel.session.user";

const SERVER_SNAPSHOT = Symbol("briannoel.server-snapshot");

export type SessionSnapshot = string | null | typeof SERVER_SNAPSHOT;

const listeners = new Set<() => void>();

function emitChange(): void {
  for (const listener of listeners) listener();
}

export function subscribeSession(callback: () => void): () => void {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

export function getSessionSnapshot(): SessionSnapshot {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function getServerSessionSnapshot(): SessionSnapshot {
  return SERVER_SNAPSHOT;
}

export function isServerSnapshot(snapshot: SessionSnapshot): boolean {
  return snapshot === SERVER_SNAPSHOT;
}

export function parseProfileSnapshot(snapshot: SessionSnapshot): Profile | null {
  if (typeof snapshot !== "string") return null;
  try {
    return JSON.parse(snapshot) as Profile;
  } catch {
    return null;
  }
}

export function writeSession(profile: Profile | null): void {
  try {
    if (profile) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (private browsing); session persists only in memory
  }
  emitChange();
}

export const suscribir = subscribeSession;
export const obtenerSnapshot = getSessionSnapshot;
export const obtenerSnapshotServidor = getServerSessionSnapshot;
export const esSnapshotServidor = isServerSnapshot;
export const parsearPerfil = parseProfileSnapshot;
export const escribirSesion = writeSession;
