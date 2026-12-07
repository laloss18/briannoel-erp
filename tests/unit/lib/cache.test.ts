import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryCache } from "@/lib/data/cache";

describe("MemoryCache (SWR & LRU)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("deduplicates concurrent in-flight fetches for the same key", async () => {
    const cache = new MemoryCache();
    const fetcher = vi.fn().mockResolvedValue(["order-1"]);

    const [a, b] = await Promise.all([
      cache.fetchOr("pedidos", fetcher),
      cache.fetchOr("pedidos", fetcher),
    ]);

    expect(a).toEqual(["order-1"]);
    expect(b).toEqual(["order-1"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("serves stale data immediately and triggers background revalidation (SWR)", async () => {
    const cache = new MemoryCache();
    const fetcher = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("v1")
      .mockResolvedValueOnce("v2");

    const first = await cache.fetchOr("config", fetcher, { staleMs: 1_000, ttlMs: 10_000 });
    expect(first).toBe("v1");
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Advance past stale window (1s) but before hard expiry (10s)
    vi.advanceTimersByTime(2_000);
    const second = await cache.fetchOr("config", fetcher, { staleMs: 1_000, ttlMs: 10_000 });
    expect(second).toBe("v1");
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Allow microtasks from background revalidation to flush
    await vi.runAllTimersAsync();
    const third = await cache.fetchOr("config", fetcher, { staleMs: 1_000, ttlMs: 10_000 });
    expect(third).toBe("v2");
  });

  it("evicts least-recently-used entries when exceeding maxEntries", () => {
    const cache = new MemoryCache(2);
    cache.set("k1", 1);
    cache.set("k2", 2);
    // Access k1 so k2 becomes least recently used
    expect(cache.get("k1")).toBe(1);

    cache.set("k3", 3);
    expect(cache.size()).toBe(2);
    expect(cache.get("k1")).toBe(1);
    expect(cache.get("k2")).toBeNull();
    expect(cache.get("k3")).toBe(3);
  });

  it("invalidates exact keys and colon-prefixed variants", () => {
    const cache = new MemoryCache();
    cache.set("profiles:all", ["a"]);
    cache.set("profiles:owner", ["b"]);
    cache.set("clientes", ["c"]);

    cache.invalidate("profiles");
    expect(cache.get("profiles:all")).toBeNull();
    expect(cache.get("profiles:owner")).toBeNull();
    expect(cache.get("clientes")).toEqual(["c"]);
  });
});
