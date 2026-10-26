import type { Configuracion } from "@/types";

/**
 * Valores de configuración normalizados (claves de `configuracion`).
 * El dueño/admin los ajusta; aquí se exponen con valores por defecto.
 */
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
};

const CLAVES: Record<string, keyof AppConfig> = {
  precio_unitario_credito: "precioUnitarioCredito",
  precio_unitario_contado: "precioUnitarioContado",
  iva_pct: "ivaPct",
  recargo_mora_pct: "recargoMoraPct",
  limite_credito_unidades: "limiteCreditoUnidades",
  descuento_usd_pct: "descuentoUsdPct",
  plazo_credito_default: "plazoCreditoDefault",
  ventana_contado_dias: "ventanaContadoDias",
  dias_mora: "diasMora",
};

export function construirConfig(rows: Configuracion[]): AppConfig {
  const cfg: AppConfig = { ...CONFIG_DEFAULTS };
  for (const row of rows) {
    const key = CLAVES[row.clave];
    if (key && typeof row.valor === "number") {
      cfg[key] = row.valor;
    }
  }
  return cfg;
}

/** Límite de crédito inicial por defecto: 40 unidades × precio de venta a crédito. */
export function limiteCreditoInicial(cfg: AppConfig): number {
  return Math.round(cfg.limiteCreditoUnidades * cfg.precioUnitarioCredito * 100) / 100;
}
