import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveLocalExchangeRate, fetchOfficialRate, getLocalExchangeRate } from "@/lib/domain/exchange-rate";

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

  it("rejects corrupted or out-of-range values in getLocalExchangeRate and saveLocalExchangeRate", () => {
    window.localStorage.setItem("briannoel.tasa_usd", "-50");
    expect(getLocalExchangeRate("USD")).toBeNull();

    window.localStorage.setItem("briannoel.tasa_usd", "999999999");
    expect(getLocalExchangeRate("USD")).toBeNull();

    saveLocalExchangeRate(42.5, "USD");
    expect(getLocalExchangeRate("USD")).toBe(42.5);
  });

  it("returns null immediately without calling fetch when navigator.onLine is false (LAN offline mode)", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      value: false,
      configurable: true,
    });
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await fetchOfficialRate("USD");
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

    const rate = await fetchOfficialRate("USD");
    expect(rate).toBe(44.75);
    expect(getLocalExchangeRate("USD")).toBe(44.75);
  });
});
