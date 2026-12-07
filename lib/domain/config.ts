import type { AppConfiguration } from "@/types";

export interface AppConfig {
  precioUnitarioCredito: number;
  precioUnitarioContado: number;
  precioUnitarioPremio: number;
  unidadesMinimasPremio: number;
  controlarStockPremios: boolean;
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
  precioUnitarioCredito: 1.4285,
  precioUnitarioContado: 1.75,
  precioUnitarioPremio: 2,
  unidadesMinimasPremio: 42,
  controlarStockPremios: false,
  ivaPct: 16,
  recargoMoraPct: 16,
  limiteCreditoUnidades: 42,
  descuentoUsdPct: 10,
  plazoCreditoDefault: 15,
  ventanaContadoDias: 3,
  diasMora: 6,
  umbralCierreManualUsd: 1,
};

const NUMERIC_CONFIG_KEY_MAP: Record<string, Exclude<keyof AppConfig, "controlarStockPremios">> = {
  precio_unitario_credito: "precioUnitarioCredito",
  precio_unitario_contado: "precioUnitarioContado",
  precio_unitario_premio: "precioUnitarioPremio",
  unidades_minimas_premio: "unidadesMinimasPremio",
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
    if (row.clave === "controlar_stock_premios") {
      if (typeof row.valor === "boolean") {
        config.controlarStockPremios = row.valor;
      } else if (typeof row.valor === "string") {
        config.controlarStockPremios = row.valor === "true";
      }
      continue;
    }
    const key = NUMERIC_CONFIG_KEY_MAP[row.clave];
    if (key && typeof row.valor === "number") {
      config[key] = row.valor;
    }
  }
  return config;
}

/** Default initial credit limit in USD based on full prize unit price so new customers can place 42-unit orders. */
export function getInitialCreditLimitUsd(config: AppConfig): number {
  const refPrice = Math.max(config.precioUnitarioPremio, config.precioUnitarioCredito);
  return Math.round(config.limiteCreditoUnidades * refPrice * 100) / 100;
}
