"use client";

import { useCallback, useEffect, useState } from "react";
import { getDataProvider } from "@/lib/data";
import {
  convertAmountFromUsd,
  getReferenceCurrency,
  getStoredExchangeRate,
  setReferenceCurrency,
} from "@/lib/domain/exchange-rate";
import { formatEur, formatUsd, formatVes } from "@/lib/utils/format";
import type { ExchangeRate } from "@/types";

export type ReferenceCurrency = "USD" | "EUR";

export interface UseCurrencyRefReturn {
  currencyRef: ReferenceCurrency;
  rates: { usd: number; eur: number };
  changeCurrencyRef: (nextCurrency: ReferenceCurrency) => void;
  formatRef: (amountUsd: number, maxFractionDigits?: number) => string;
  formatVesEquivalent: (amountUsd: number) => string;
  formatWithEquivalent: (amountUsd: number) => { principal: string; ves: string };
  convertRef: (amountUsd: number) => number;

  monedaRef: ReferenceCurrency;
  tasas: { usd: number; eur: number };
  cambiarMonedaRef: (nextCurrency: ReferenceCurrency) => void;
  formatearRef: (amountUsd: number, maxFractionDigits?: number) => string;
  formatearVesEquivalente: (amountUsd: number) => string;
  formatearConEquivalente: (amountUsd: number) => { principal: string; ves: string };
  convertirRef: (amountUsd: number) => number;
}

export function useCurrencyRef(): UseCurrencyRefReturn {
  const [referenceCurrency, setReferenceCurrencyState] = useState<ReferenceCurrency>(() =>
    getReferenceCurrency(),
  );
  const [rates, setRates] = useState<{ usd: number; eur: number }>(() => ({
    usd: getStoredExchangeRate("USD") ?? 42.5,
    eur: getStoredExchangeRate("EUR") ?? 46.2,
  }));

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.getTasaActual ? provider.getTasaActual("USD") : Promise.resolve(null),
      provider.getTasaActual ? provider.getTasaActual("EUR") : Promise.resolve(null),
    ]).then(([usdRate, eurRate]) => {
      if (!active) return;
      const localUsd = getStoredExchangeRate("USD");
      const localEur = getStoredExchangeRate("EUR");
      const nextUsd = localUsd ?? usdRate?.tasa ?? 42.5;
      const nextEur = localEur ?? eurRate?.tasa ?? 46.2;
      setRates((prev) => (prev.usd === nextUsd && prev.eur === nextEur ? prev : { usd: nextUsd, eur: nextEur }));
    });

    function handleCurrencyChanged(event: Event) {
      const custom = event as CustomEvent<ReferenceCurrency>;
      if (custom.detail === "USD" || custom.detail === "EUR") {
        setReferenceCurrencyState(custom.detail);
      }
    }

    function handleRateUpdated(event: Event) {
      const custom = event as CustomEvent<ExchangeRate>;
      if (custom.detail) {
        const originCurrency = custom.detail.moneda_origen ?? "USD";
        setRates((prev) => ({
          ...prev,
          [originCurrency === "EUR" ? "eur" : "usd"]: custom.detail.tasa,
        }));
      }
    }

    window.addEventListener("moneda-ref:actualizada", handleCurrencyChanged);
    window.addEventListener("tasa:actualizada", handleRateUpdated);

    return () => {
      active = false;
      window.removeEventListener("moneda-ref:actualizada", handleCurrencyChanged);
      window.removeEventListener("tasa:actualizada", handleRateUpdated);
    };
  }, []);

  const changeReferenceCurrency = useCallback((nextCurrency: ReferenceCurrency) => {
    setReferenceCurrencyState(nextCurrency);
    setReferenceCurrency(nextCurrency);
  }, []);

  const convertToReference = useCallback(
    (amountUsd: number): number => convertAmountFromUsd(amountUsd, referenceCurrency, rates),
    [referenceCurrency, rates],
  );

  const formatReference = useCallback(
    (amountUsd: number, maxFractionDigits = 2): string => {
      const converted = convertAmountFromUsd(amountUsd, referenceCurrency, rates, maxFractionDigits);
      if (referenceCurrency === "EUR") return formatEur(converted, maxFractionDigits);
      return formatUsd(converted, maxFractionDigits);
    },
    [referenceCurrency, rates],
  );

  const formatVesEquivalent = useCallback(
    (amountUsd: number): string => {
      const amountVes = convertAmountFromUsd(amountUsd, "VES", rates);
      return formatVes(amountVes);
    },
    [rates],
  );

  const formatWithEquivalent = useCallback(
    (amountUsd: number): { principal: string; ves: string } => {
      const converted = convertAmountFromUsd(amountUsd, referenceCurrency, rates);
      const principal = referenceCurrency === "EUR" ? formatEur(converted) : formatUsd(converted);
      const amountVes = convertAmountFromUsd(amountUsd, "VES", rates);
      return {
        principal,
        ves: `(${formatVes(amountVes)})`,
      };
    },
    [referenceCurrency, rates],
  );

  return {
    currencyRef: referenceCurrency,
    rates,
    changeCurrencyRef: changeReferenceCurrency,
    formatRef: formatReference,
    formatVesEquivalent,
    formatWithEquivalent,
    convertRef: convertToReference,

    monedaRef: referenceCurrency,
    tasas: rates,
    cambiarMonedaRef: changeReferenceCurrency,
    formatearRef: formatReference,
    formatearVesEquivalente: formatVesEquivalent,
    formatearConEquivalente: formatWithEquivalent,
    convertirRef: convertToReference,
  };
}

export type MonedaReferencia = ReferenceCurrency;
export type UseMonedaRefReturn = UseCurrencyRefReturn;
export const useMonedaRef = useCurrencyRef;
