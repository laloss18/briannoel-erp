/**
 * Lightweight bounded in-memory cache with Stale-While-Revalidate (SWR),
 * request deduplication, and prefix-based invalidation.
 *
 * Designed to eliminate redundant fetch cascades during mobile PWA tab
 * switches and keep perceived offline/LAN read latency near 0ms.
 */

export interface CacheFetchOptions {
  /** Freshness window in milliseconds before background revalidation starts (default: 60s). */
  staleMs?: number;
  /** Hard expiration window in milliseconds after which the entry is evicted (default: 5m). */
  ttlMs?: number;
}

interface CacheEntry<T> {
  data: T;
  staleAt: number;
  expiresAt: number;
}

const DEFAULT_STALE_MS = 60_000;
const DEFAULT_TTL_MS = 300_000;
const DEFAULT_MAX_ENTRIES = 150;

export class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();
  private revalidating = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
  }

  /**
   * Synchronously reads a non-expired entry in 0ms and refreshes its LRU position.
   */
  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    // Refresh insertion order for LRU eviction.
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.data as T;
  }

  /**
   * Stores a value with optional freshness (`staleMs`) and hard TTL (`ttlMs`) windows.
   */
  set<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS, staleMs = DEFAULT_STALE_MS): void {
    const now = Date.now();
    const effectiveTtl = Math.max(0, ttlMs);
    const effectiveStale = Math.min(Math.max(0, staleMs), effectiveTtl);

    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      data,
      staleAt: now + effectiveStale,
      expiresAt: now + effectiveTtl,
    });
  }

  /**
   * Returns a cached value or executes `fetcher` once for concurrent callers.
   * When an entry is stale but not expired, returns the stale value immediately
   * and triggers a deduplicated background revalidation (SWR).
   */
  async fetchOr<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlMsOrOptions: number | CacheFetchOptions = DEFAULT_TTL_MS,
  ): Promise<T> {
    const options: CacheFetchOptions =
      typeof ttlMsOrOptions === "number" ? { ttlMs: ttlMsOrOptions } : ttlMsOrOptions;
    const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    const staleMs = options.staleMs ?? Math.min(DEFAULT_STALE_MS, ttlMs);

    const entry = this.store.get(key);
    const now = Date.now();

    if (entry && now <= entry.expiresAt) {
      this.store.delete(key);
      this.store.set(key, entry);

      if (now > entry.staleAt && !this.revalidating.has(key)) {
        const bgPromise = fetcher()
          .then((fresh) => {
            this.set(key, fresh, ttlMs, staleMs);
            return fresh;
          })
          .catch(() => undefined)
          .finally(() => {
            this.revalidating.delete(key);
          });
        this.revalidating.set(key, bgPromise);
      }

      return entry.data as T;
    }

    if (entry) {
      this.store.delete(key);
    }

    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) return pending;

    const promise = fetcher()
      .then((fresh) => {
        this.set(key, fresh, ttlMs, staleMs);
        this.inflight.delete(key);
        return fresh;
      })
      .catch((error) => {
        this.inflight.delete(key);
        throw error;
      });

    this.inflight.set(key, promise);
    return promise;
  }

  /**
   * Invalidates an exact key or any prefixed keys (`prefix:*`) and cancels pending revalidations.
   */
  invalidate(keyOrPrefix: string): void {
    for (const key of Array.from(this.store.keys())) {
      if (key === keyOrPrefix || key.startsWith(`${keyOrPrefix}:`)) {
        this.store.delete(key);
      }
    }
    for (const key of Array.from(this.revalidating.keys())) {
      if (key === keyOrPrefix || key.startsWith(`${keyOrPrefix}:`)) {
        this.revalidating.delete(key);
      }
    }
  }

  /** Clears all cached entries and in-flight tracking maps. */
  clear(): void {
    this.store.clear();
    this.inflight.clear();
    this.revalidating.clear();
  }

  /** Returns the current number of cached keys (for diagnostics and tests). */
  size(): number {
    return this.store.size;
  }
}

export const dataCache = new MemoryCache();
