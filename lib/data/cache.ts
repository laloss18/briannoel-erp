/**
 * Capa de caché en memoria ligera con TTL (Time-To-Live) e invalidación reactiva.
 * Diseñada para evitar cascadas repetitivas de peticiones en navegación PWA móvil
 * y acelerar la respuesta offline/LAN a 0ms de latencia percibida.
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 300_000; // 5 minutos (las mutaciones invalidan explícitamente)

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();

  /**
   * Obtiene un valor en caché de forma síncrona si existe y no ha expirado (0ms).
   */
  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.data as T;
  }

  /**
   * Almacena un valor con un TTL en milisegundos (por defecto 5 minutos).
   */
  set<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS): void {
    this.store.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * Ejecuta o recupera un valor memoizado deduplicando promesas concurrentes en vuelo.
   */
  async fetchOr<T>(key: string, fetcher: () => Promise<T>, ttlMs = DEFAULT_TTL_MS): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) return cached;

    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) return pending;

    const promise = fetcher()
      .then((fresh) => {
        this.set(key, fresh, ttlMs);
        this.inflight.delete(key);
        return fresh;
      })
      .catch((err) => {
        this.inflight.delete(key);
        throw err;
      });

    this.inflight.set(key, promise);
    return promise;
  }

  /**
   * Invalida una clave exacta o todas las claves que comiencen con el prefijo dado.
   */
  invalidate(keyOrPrefix: string): void {
    for (const key of Array.from(this.store.keys())) {
      if (key === keyOrPrefix || key.startsWith(`${keyOrPrefix}:`)) {
        this.store.delete(key);
      }
    }
  }

  /**
   * Limpia todo el caché en memoria.
   */
  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}

export const dataCache = new MemoryCache();
