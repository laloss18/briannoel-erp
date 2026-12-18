import { dataCache } from "@/lib/data/cache";
import { clearAllOfflineData } from "@/lib/data/offline/db";
import { writeSession } from "@/lib/session/session-store";

export interface PurgeSessionOptions {
  /** Whether to wipe IndexedDB (default: true). */
  clearIndexedDb?: boolean;
}

const PRESERVED_SW_CACHES = new Set(["next-static-immutable", "pwa-static-assets"]);

/**
 * Purges all client-side authenticated state: in-memory SWR cache, sessionStorage,
 * app-scoped localStorage keys, dynamic Service Worker Cache Storage entries, and
 * (optionally) IndexedDB offline database.
 */
export async function purgeClientSessionData(
  options: PurgeSessionOptions = {},
): Promise<void> {
  const { clearIndexedDb = true } = options;

  writeSession(null);
  dataCache.clear();

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage access errors in private browsing
    }

    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("briannoel")) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors
    }

    if ("caches" in window) {
      try {
        const cacheNames = await window.caches.keys();
        await Promise.all(
          cacheNames
            .filter((name) => !PRESERVED_SW_CACHES.has(name))
            .map((name) => window.caches.delete(name)),
        );
      } catch {
        // Ignore Cache Storage errors
      }
    }
  }

  if (clearIndexedDb) {
    try {
      await clearAllOfflineData();
    } catch {
      // Ignore IndexedDB errors
    }
  }
}
