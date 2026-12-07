import { beforeEach, describe, expect, it } from "vitest";
import {
  getLatestRuntimeRate,
  getRuntimeAppConfig,
  getRuntimeExchangeRate,
  prependRuntimeRate,
  resetRuntimeStore,
  setRuntimeConfig,
  setRuntimeRates,
} from "@/lib/domain/runtime-store";
import type { Configuracion, TasaCambio } from "@/types";

describe("runtime-store", () => {
  beforeEach(() => {
    resetRuntimeStore();
  });

  it("returns safe defaults before any provider hydrates config or rates", () => {
    const cfg = getRuntimeAppConfig();
    expect(cfg.ivaPct).toBe(16);
    expect(cfg.plazoCreditoDefault).toBe(15);
    expect(getRuntimeExchangeRate("USD")).toBe(42.5);
    expect(getRuntimeExchangeRate("EUR")).toBe(46.2);
  });

  it("applies runtime configuration rows dynamically", () => {
    const rows: Configuracion[] = [
      {
        id: "cfg-1",
        clave: "umbral_cierre_manual_usd",
        valor: 2.5,
        descripcion: null,
        updated_by: null,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ];
    setRuntimeConfig(rows);
    expect(getRuntimeAppConfig().umbralCierreManualUsd).toBe(2.5);
  });

  it("sorts rates newest-first per currency and supports prepending live rates", () => {
    const older: TasaCambio = {
      id: "r1",
      fecha: "2026-12-01",
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: 50,
      fuente: "BCV",
      created_at: "2026-12-01T10:00:00Z",
    };
    const newer: TasaCambio = {
      id: "r2",
      fecha: "2026-12-05",
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: 55,
      fuente: "BCV",
      created_at: "2026-12-05T10:00:00Z",
    };
    setRuntimeRates([older, newer]);
    expect(getLatestRuntimeRate("USD")?.tasa).toBe(55);

    prependRuntimeRate({
      id: "r3",
      fecha: "2026-12-07",
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: 60,
      fuente: "manual",
      created_at: "2026-12-07T10:00:00Z",
    });
    expect(getRuntimeExchangeRate("USD")).toBe(60);
  });
});
