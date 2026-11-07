import type { AppConfiguration } from "@/types";

export interface AppConfig {
  precioUnitarioCredito: number;
  precioUnitarioContado: number;
  ivaPct: number;
  recargoMoraPct: number;
  limiteCreditoUnidades: number;
  descuentoUsdPct: number;
  plazoCreditoDefault: number;
  ventanaContadoDias: number;
  diasMora: number;
  umbralCierreManualUsd: number;
}

export const CONFIG_DEFAULTS: AppConfig = {
  precioUnitarioCredito: 2,
  precioUnitarioContado: 2,
  ivaPct: 16,
  recargoMoraPct: 16,
  limiteCreditoUnidades: 40,
  descuentoUsdPct: 10,
  plazoCreditoDefault: 15,
  ventanaContadoDias: 3,
  diasMora: 6,
  umbralCierreManualUsd: 1,
};

const CONFIG_KEY_MAP: Record<string, keyof AppConfig> = {
  precio_unitario_credito: "precioUnitarioCredito",
  precio_unitario_contado: "precioUnitarioContado",
  iva_pct: "ivaPct",
  recargo_mora_pct: "recargoMoraPct",
  limite_credito_unidades: "limiteCreditoUnidades",
  descuento_usd_pct: "descuentoUsdPct",
  plazo_credito_default: "plazoCreditoDefault",
  ventana_contado_dias: "ventanaContadoDias",
  dias_mora: "diasMora",
  umbral_cierre_manual_usd: "umbralCierreManualUsd",
};

export function buildAppConfig(rows: AppConfiguration[]): AppConfig {
  const config: AppConfig = { ...CONFIG_DEFAULTS };
  for (const row of rows) {
    const key = CONFIG_KEY_MAP[row.clave];
    if (key && typeof row.valor === "number") {
      config[key] = row.valor;
    }
  }
  return config;
}

/** Default initial credit limit in USD: `40 units * creditUnitPrice`. */
export function getInitialCreditLimitUsd(config: AppConfig): number {
  return Math.round(config.limiteCreditoUnidades * config.precioUnitarioCredito * 100) / 100;
}

export const construirConfig = buildAppConfig;
export const buildConfig = buildAppConfig;
export const limiteCreditoInicial = getInitialCreditLimitUsd;
export const getInitialCreditLimit = getInitialCreditLimitUsd;
