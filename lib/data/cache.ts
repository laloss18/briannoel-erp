/**
 * Capa de caché en memoria ligera con TTL (Time-To-Live) e invalidación reactiva.
 * Diseñada para evitar cascadas repetitivas de peticiones en navegación PWA móvil
 * y acelerar la respuesta offline a 0ms de latencia percibida.
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();

  /**
   * Obtiene un valor en caché si existe y no ha expirado.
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
   * Almacena un valor con un TTL en milisegundos (por defecto 60 segundos).
   */
  set<T>(key: string, data: T, ttlMs = 60_000): void {
    this.store.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * Ejecuta o recupera un valor memoizado mediante una función async si no está en caché.
   */
  async fetchOr<T>(key: string, fetcher: () => Promise<T>, ttlMs = 60_000): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) return cached;
    const fresh = await fetcher();
    this.set(key, fresh, ttlMs);
    return fresh;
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
  }
}

export const dataCache = new MemoryCache();
