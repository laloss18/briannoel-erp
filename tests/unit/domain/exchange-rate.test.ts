import { describe, expect, it } from "vitest";
import {
  convertAmountFromUsd,
  getStoredExchangeRate,
  setStoredExchangeRate,
  setReferenceCurrency,
  getReferenceCurrency,
} from "@/lib/domain/exchange-rate";
import { computePaymentUsd } from "@/types";

describe("lib/domain/exchange-rate and multi-currency", () => {
  it("converts USD amounts to VES, EUR, and USD accurately", () => {
    const rates = { usd: 40.0, eur: 48.0 };

    expect(convertAmountFromUsd(100, "USD", rates)).toBe(100);
    expect(convertAmountFromUsd(100, "VES", rates)).toBe(4000);
    expect(convertAmountFromUsd(100, "EUR", rates)).toBe(83.33);
  });

  it("calculates computePaymentUsd for EUR payments using settlement rate", () => {
    expect(computePaymentUsd(100, "EUR", 48, 40)).toBe(120);
    expect(computePaymentUsd(100, "USD", 40)).toBe(100);
    expect(computePaymentUsd(4000, "VES", 40)).toBe(100);
  });

  it("persists and retrieves local rates for USD and EUR", () => {
    setStoredExchangeRate(43.5, "USD");
    setStoredExchangeRate(47.2, "EUR");

    expect(getStoredExchangeRate("USD")).toBe(43.5);
    expect(getStoredExchangeRate("EUR")).toBe(47.2);
  });

  it("persists and retrieves global reference currency", () => {
    setReferenceCurrency("EUR");
    expect(getReferenceCurrency()).toBe("EUR");

    setReferenceCurrency("USD");
    expect(getReferenceCurrency()).toBe("USD");
  });
});
