import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  setStoredExchangeRate,
  fetchLiveExchangeRate,
  getStoredExchangeRate,
} from "@/lib/domain/exchange-rate";

describe("Network resilience and official rate validation (lib/domain/exchange-rate.ts)", () => {
  const originalFetch = global.fetch;
  const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, "onLine");

  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalOnLine) {
      Object.defineProperty(window.navigator, "onLine", originalOnLine);
    }
  });

  it("rejects corrupted or out-of-range values in getStoredExchangeRate and setStoredExchangeRate", () => {
    window.localStorage.setItem("briannoel.tasa_usd", "-50");
    expect(getStoredExchangeRate("USD")).toBeNull();

    window.localStorage.setItem("briannoel.tasa_usd", "999999999");
    expect(getStoredExchangeRate("USD")).toBeNull();

    setStoredExchangeRate(42.5, "USD");
    expect(getStoredExchangeRate("USD")).toBe(42.5);
  });

  it("returns null immediately without calling fetch when navigator.onLine is false (LAN offline mode)", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      value: false,
      configurable: true,
    });
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await fetchLiveExchangeRate("USD");
    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("resolves quickly with the first valid source in parallel even if another source fails", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      value: true,
      configurable: true,
    });

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("oficial")) {
        return Promise.reject(new Error("Network error"));
      }
      if (url.includes("bcv")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ promedio: 44.75 }),
        });
      }
      return Promise.reject(new Error("Timeout"));
    }) as unknown as typeof fetch;

    const rate = await fetchLiveExchangeRate("USD");
    expect(rate).toBe(44.75);
    expect(getStoredExchangeRate("USD")).toBe(44.75);
  });
});
