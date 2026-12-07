import { buildAppConfig, CONFIG_DEFAULTS, type AppConfig } from "@/lib/domain/config";
import type { Configuracion, TasaCambio } from "@/types";

let runtimeConfigRows: Configuracion[] = [];
let runtimeRates: TasaCambio[] = [];

/** Replaces the active runtime configuration rows (populated by the active DataProvider). */
export function setRuntimeConfig(rows: readonly Configuracion[]): void {
  runtimeConfigRows = [...rows];
}

/** Returns a shallow copy of the active runtime configuration rows. */
export function getRuntimeConfigRows(): Configuracion[] {
  return [...runtimeConfigRows];
}

/** Upserts a single configuration key in the active runtime store. */
export function upsertRuntimeConfigRow(row: Configuracion): void {
  const index = runtimeConfigRows.findIndex((item) => item.clave === row.clave);
  if (index !== -1) {
    runtimeConfigRows[index] = row;
  } else {
    runtimeConfigRows.push(row);
  }
}

/** Returns the resolved application configuration from runtime rows or safe defaults. */
export function getRuntimeAppConfig(): AppConfig {
  if (runtimeConfigRows.length === 0) {
    return { ...CONFIG_DEFAULTS };
  }
  return buildAppConfig(runtimeConfigRows);
}

/** Replaces the active runtime exchange rates sorted newest-first by date. */
export function setRuntimeRates(rows: readonly TasaCambio[]): void {
  runtimeRates = [...rows].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
}

/** Prepends a newly created exchange rate into the runtime store. */
export function prependRuntimeRate(rate: TasaCambio): void {
  runtimeRates = [rate, ...runtimeRates].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
}

/** Returns all runtime exchange rates sorted newest-first. */
export function getRuntimeRates(): TasaCambio[] {
  return [...runtimeRates];
}

/** Returns the latest exchange rate record for the requested reference currency. */
export function getLatestRuntimeRate(currency: "USD" | "EUR" = "USD"): TasaCambio | null {
  const match = runtimeRates.find((item) => (item.moneda_origen ?? "USD") === currency);
  return match ?? null;
}

/** Returns the latest numeric exchange rate or a safe default when no rate has loaded yet. */
export function getRuntimeExchangeRate(currency: "USD" | "EUR" = "USD"): number {
  return getLatestRuntimeRate(currency)?.tasa ?? (currency === "EUR" ? 46.2 : 42.5);
}

/** Resets runtime configuration and rate stores (useful between tests and DB resets). */
export function resetRuntimeStore(): void {
  runtimeConfigRows = [];
  runtimeRates = [];
}
