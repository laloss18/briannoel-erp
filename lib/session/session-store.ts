import type { Profile } from "@/types";

const STORAGE_KEY = "briannoel.session.user";

const SERVER_SNAPSHOT = Symbol("briannoel.server-snapshot");

export type SessionSnapshot = string | null | typeof SERVER_SNAPSHOT;

const listeners = new Set<() => void>();

function emitir(): void {
  for (const listener of listeners) listener();
}

export function suscribir(callback: () => void): () => void {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

export function obtenerSnapshot(): SessionSnapshot {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function obtenerSnapshotServidor(): SessionSnapshot {
  return SERVER_SNAPSHOT;
}

export function esSnapshotServidor(snapshot: SessionSnapshot): boolean {
  return snapshot === SERVER_SNAPSHOT;
}

export function parsearPerfil(snapshot: SessionSnapshot): Profile | null {
  if (typeof snapshot !== "string") return null;
  try {
    return JSON.parse(snapshot) as Profile;
  } catch {
    return null;
  }
}

export function escribirSesion(perfil: Profile | null): void {
  try {
    if (perfil) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(perfil));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Almacenamiento no disponible (modo privado): la sesión se pierde al recargar.
  }
  emitir();
}
