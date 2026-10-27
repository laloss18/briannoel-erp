import { describe, it, expect } from "vitest";
import type { Cobro } from "@/types";
import { resumirConciliacion } from "./conciliacion";

function crearCobroMock(overrides: Partial<Cobro> = {}): Cobro {
  return {
    id: "cobro-" + Math.random().toString(36).slice(2, 7),
    pedido_id: "ped-1",
    cliente_id: "cli-1",
    registrado_por: "user-1",
    supervisor_id: null,
    cobrador_id: null,
    monto: 50,
    moneda: "USD",
    tasa_aplicada: 40,
    monto_usd: 50,
    metodo_pago: "efectivo_usd",
    numero_recibo: "REC-001",
    numero_transaccion: null,
    banco_emisor: null,
    fecha_cobro: "2026-10-26T10:00:00Z",
    verificado: false,
    verificado_por: null,
    verificado_at: null,
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: "2026-10-26T10:00:00Z",
    updated_at: "2026-10-26T10:00:00Z",
    ...overrides,
  };
}

describe("resumirConciliacion", () => {
  it("maneja lista vacía devolviendo totales en cero y pctVerificado 0", () => {
    const resumen = resumirConciliacion([]);
    expect(resumen.totalCobros).toBe(0);
    expect(resumen.totalUsd).toBe(0);
    expect(resumen.totalVerificadoUsd).toBe(0);
    expect(resumen.totalPendienteUsd).toBe(0);
    expect(resumen.cobrosVerificadosCount).toBe(0);
    expect(resumen.cobrosPendientesCount).toBe(0);
    expect(resumen.pctVerificado).toBe(0);
    expect(resumen.metodosActivos).toHaveLength(0);
  });

  it("calcula totales correctamente con cobros verificados y pendientes", () => {
    const cobros: Cobro[] = [
      crearCobroMock({ monto_usd: 100, verificado: true, metodo_pago: "efectivo_usd" }),
      crearCobroMock({ monto_usd: 50, verificado: false, metodo_pago: "pago_movil", moneda: "VES", monto: 2000, tasa_aplicada: 40 }),
      crearCobroMock({ monto_usd: 50, verificado: false, metodo_pago: "zelle" }),
    ];

    const resumen = resumirConciliacion(cobros);
    expect(resumen.totalCobros).toBe(3);
    expect(resumen.totalUsd).toBe(200);
    expect(resumen.totalVerificadoUsd).toBe(100);
    expect(resumen.totalPendienteUsd).toBe(100);
    expect(resumen.cobrosVerificadosCount).toBe(1);
    expect(resumen.cobrosPendientesCount).toBe(2);
    expect(resumen.pctVerificado).toBe(50);
  });

  it("ignora cobros eliminados (soft-deleted)", () => {
    const cobros: Cobro[] = [
      crearCobroMock({ monto_usd: 80, verificado: false }),
      crearCobroMock({ monto_usd: 120, verificado: true, deleted_at: "2026-10-26T12:00:00Z" }),
    ];

    const resumen = resumirConciliacion(cobros);
    expect(resumen.totalCobros).toBe(1);
    expect(resumen.totalUsd).toBe(80);
    expect(resumen.totalPendienteUsd).toBe(80);
  });

  it("desglosa por método de pago y calcula equivalentes en Bs", () => {
    const cobros: Cobro[] = [
      crearCobroMock({ monto_usd: 50, metodo_pago: "efectivo_usd", verificado: true }),
      crearCobroMock({ monto_usd: 25, metodo_pago: "pago_movil", moneda: "VES", monto: 1000, tasa_aplicada: 40, verificado: false }),
      crearCobroMock({ monto_usd: 25, metodo_pago: "pago_movil", moneda: "USD", tasa_aplicada: 40, verificado: false }),
    ];

    const resumen = resumirConciliacion(cobros);
    const efectivoUsd = resumen.porMetodo.efectivo_usd;
    expect(efectivoUsd.cantidad).toBe(1);
    expect(efectivoUsd.totalUsd).toBe(50);
    expect(efectivoUsd.verificadosCount).toBe(1);
    expect(efectivoUsd.pendientesCount).toBe(0);

    const pagoMovil = resumen.porMetodo.pago_movil;
    expect(pagoMovil.cantidad).toBe(2);
    expect(pagoMovil.totalUsd).toBe(50);
    expect(pagoMovil.pendientesCount).toBe(2);
    // Un cobro tenía 1000 Bs explícito; el otro 25 USD * 40 = 1000 Bs => 2000 Bs total
    expect(pagoMovil.totalVes).toBe(2000);

    expect(resumen.metodosActivos).toHaveLength(2);
  });

  it("protege contra valores NaN o null en tasas o montos", () => {
    const cobros: Cobro[] = [
      crearCobroMock({ monto_usd: Number.NaN, monto: Number.NaN, tasa_aplicada: 0 }),
      crearCobroMock({ monto_usd: 30, moneda: "VES", monto: 1200, tasa_aplicada: Number.NaN }),
    ];

    const resumen = resumirConciliacion(cobros);
    expect(resumen.totalUsd).toBe(30);
    expect(Number.isNaN(resumen.totalUsd)).toBe(false);
  });
});
