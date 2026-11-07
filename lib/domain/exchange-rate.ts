import { roundCurrency, type Currency } from "@/types";

const STORAGE_KEY_LEGACY = "briannoel.tasa_bcv";
const STORAGE_KEY_USD = "briannoel.tasa_usd";
const STORAGE_KEY_EUR = "briannoel.tasa_eur";
const STORAGE_KEY_REF_CURRENCY = "briannoel.moneda_referencia";
const MAX_VALID_RATE = 1_000_000;
const BCV_FETCH_TIMEOUT_MS = 3_500;

export type ExchangeRateCurrency = "USD" | "EUR";
export type ExchangeCurrency = ExchangeRateCurrency;

interface ExchangeRateEndpoint {
  url: string;
  extract: (payload: unknown) => number | null;
}

function isValidRate(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value < MAX_VALID_RATE
  );
}

function parseDolarApiPayload(payload: unknown): number | null {
  const data = payload as {
    venta?: number | null;
    promedio?: number | { venta?: number } | null;
  } | null;
  if (isValidRate(data?.venta)) return data.venta;
  const average = typeof data?.promedio === "number" ? data.promedio : data?.promedio?.venta;
  return isValidRate(average) ? average : null;
}

function parsePyDolarVePayload(payload: unknown): number | null {
  const data = payload as { monitor?: { price?: string | number } } | null;
  const price = Number(data?.monitor?.price);
  return isValidRate(price) ? price : null;
}

const USD_ENDPOINTS: ExchangeRateEndpoint[] = [
  {
    url: "https://ve.dolarapi.com/v1/dolares/oficial",
    extract: parseDolarApiPayload,
  },
  {
    url: "https://ve.dolarapi.com/v1/dolares/bcv",
    extract: parseDolarApiPayload,
  },
  {
    url: "https://pydolarve.org/api/v1/dollar?monitor=bcv",
    extract: parsePyDolarVePayload,
  },
];

const EUR_ENDPOINTS: ExchangeRateEndpoint[] = [
  {
    url: "https://ve.dolarapi.com/v1/euros/oficial",
    extract: parseDolarApiPayload,
  },
  {
    url: "https://ve.dolarapi.com/v1/euros/bcv",
    extract: parseDolarApiPayload,
  },
  {
    url: "https://pydolarve.org/api/v1/euro?monitor=bcv",
    extract: parsePyDolarVePayload,
  },
];

export type ExchangeRateSourceType = "internet" | "guardada" | "manual";

export function getStoredExchangeRate(currency: ExchangeRateCurrency = "USD"): number | null {
  if (typeof window === "undefined") return null;
  try {
    if (currency === "EUR") {
      const eurRate = Number(window.localStorage.getItem(STORAGE_KEY_EUR));
      return isValidRate(eurRate) ? eurRate : null;
    }
    const usdRate = Number(window.localStorage.getItem(STORAGE_KEY_USD));
    if (isValidRate(usdRate)) return usdRate;
    const legacyRate = Number(window.localStorage.getItem(STORAGE_KEY_LEGACY));
    return isValidRate(legacyRate) ? legacyRate : null;
  } catch {
    return null;
  }
}

export function setStoredExchangeRate(rate: number, currency: ExchangeRateCurrency = "USD"): void {
  if (typeof window === "undefined" || !isValidRate(rate)) return;
  try {
    if (currency === "EUR") {
      window.localStorage.setItem(STORAGE_KEY_EUR, String(rate));
    } else {
      window.localStorage.setItem(STORAGE_KEY_USD, String(rate));
      window.localStorage.setItem(STORAGE_KEY_LEGACY, String(rate));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getReferenceCurrency(): "USD" | "EUR" {
  if (typeof window === "undefined") return "USD";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY_REF_CURRENCY);
    if (stored === "EUR") return "EUR";
  } catch {
    // Ignore storage access errors
  }
  return "USD";
}

export function setReferenceCurrency(currency: "USD" | "EUR"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY_REF_CURRENCY, currency);
    window.dispatchEvent(new CustomEvent("moneda-ref:actualizada", { detail: currency }));
  } catch {
    // Ignore storage access errors
  }
}

/** Converts a USD amount into the target currency using the provided USD/VES and EUR/VES rates. */
export function convertAmountFromUsd(
  amountUsd: number,
  targetCurrency: Currency,
  rates: { usd: number; eur: number },
): number {
  if (targetCurrency === "USD") return roundCurrency(amountUsd);
  if (targetCurrency === "VES") {
    const usdRate = rates.usd > 0 ? rates.usd : 1;
    return roundCurrency(amountUsd * usdRate);
  }
  if (targetCurrency === "EUR") {
    const usdRate = rates.usd > 0 ? rates.usd : 1;
    const eurRate = rates.eur > 0 ? rates.eur : 1;
    return roundCurrency((amountUsd * usdRate) / eurRate);
  }
  return roundCurrency(amountUsd);
}

/**
 * Queries public exchange-rate endpoints in parallel with a 3.5s AbortController timeout.
 * Short-circuits in 0ms when offline (`navigator.onLine === false`) and aborts remaining
 * requests as soon as the fastest mirror responds with a valid rate.
 */
export async function fetchLiveExchangeRate(
  currency: ExchangeRateCurrency = "USD",
): Promise<number | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }

  const endpoints = currency === "EUR" ? EUR_ENDPOINTS : USD_ENDPOINTS;
  const controllers = endpoints.map(() => new AbortController());

  const requests = endpoints.map(async (endpoint, index) => {
    const controller = controllers[index];
    const timeoutId = setTimeout(() => controller.abort(), BCV_FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint.url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload: unknown = await response.json();
      const rate = endpoint.extract(payload);
      if (!isValidRate(rate)) {
        throw new Error("Invalid rate");
      }
      return rate;
    } finally {
      clearTimeout(timeoutId);
    }
  });

  try {
    const winningRate = await Promise.any(requests);
    for (const controller of controllers) {
      controller.abort();
    }
    setStoredExchangeRate(winningRate, currency);
    return winningRate;
  } catch {
    return null;
  }
}

export type DivisaTasa = ExchangeRateCurrency;
export type FuenteTasaBcv = ExchangeRateSourceType;
export const obtenerTasaLocal = getStoredExchangeRate;
export const guardarTasaLocal = setStoredExchangeRate;
export const getLocalExchangeRate = getStoredExchangeRate;
export const saveLocalExchangeRate = setStoredExchangeRate;
export const saveReferenceCurrency = setReferenceCurrency;
export const convertUsdAmount = convertAmountFromUsd;
export const fetchOfficialExchangeRate = fetchLiveExchangeRate;
export const fetchOfficialRate = fetchLiveExchangeRate;
export const fetchOfficialBcvRate = fetchLiveExchangeRate;
export const obtenerMonedaReferencia = getReferenceCurrency;
export const guardarMonedaReferencia = setReferenceCurrency;
export const convertirMonto = convertAmountFromUsd;
export const obtenerTasaBcv = fetchLiveExchangeRate;
