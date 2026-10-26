import { describe, expect, it } from "vitest";
import type { Cobro, Pedido } from "@/types";
import { fecha, usd, ves } from "./format";
import { construirComprobante } from "./comprobante";

const pedido: Pedido = {
  id: "ped-3f2a",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  tipo_venta: "credito",
  precio_unitario_usd: 2,
  cantidad: 20,
  subtotal_usd: 40,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 5.52,
  recargo_mora_usd: 0,
  monto_total_usd: 40,
  estado: "pagado_parcial",
  motivo_rechazo: null,
  supervisor_id: null,
  promotor_id: "u-1",
  cobrador_asignado_id: null,
  tasa_bcv: 42,
  monto_pagado_usd: 30,
  deuda_estado: "pagando",
  dias_credito: 15,
  fecha_pedido: "2026-10-01T10:00:00Z",
  fecha_entrega: "2026-10-07T10:00:00Z",
  fecha_vencimiento: "2026-10-22T10:00:00Z",
  version: 3,
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-01T10:00:00Z",
  deleted_at: null,
};

const cobro: Cobro = {
  id: "cob-1",
  pedido_id: "ped-3f2a",
  cliente_id: "cli-1",
  registrado_por: "u-2",
  supervisor_id: null,
  cobrador_id: "u-2",
  monto: 840,
  moneda: "VES",
  tasa_aplicada: 42,
  monto_usd: 20,
  metodo_pago: "pago_movil",
  numero_recibo: "REC-0045",
  numero_transaccion: "482910",
  banco_emisor: null,
  fecha_cobro: "2026-10-20T15:00:00Z",
  verificado: false,
  verificado_por: null,
  verificado_at: null,
  editado_por: null,
  editado_en: null,
  deleted_at: null,
  created_at: "2026-10-20T15:00:00Z",
  updated_at: "2026-10-20T15:00:00Z",
};

describe("construirComprobante", () => {
  const texto = construirComprobante({
    cobro,
    pedido,
    clienteNombre: "Doña Carmen — Almacén La Esquina",
    cobradorNombre: "Luis Hernández",
  });

  it("incluye recibo, cliente, método y monto", () => {
    expect(texto).toContain("REC-0045");
    expect(texto).toContain("Doña Carmen — Almacén La Esquina");
    expect(texto).toContain("Pago Móvil");
    expect(texto).toContain(usd(20));
  });

  it("muestra el equivalente en bolívares con su tasa si el cobro fue en VES", () => {
    expect(texto).toContain(ves(840));
    expect(texto).toContain("42");
  });

  it("rotula el saldo como actual (no como 'restante') y da el vencimiento", () => {
    expect(texto).toContain(`Saldo actual del pedido: ${usd(10)}`);
    expect(texto).toContain(fecha(pedido.fecha_vencimiento));
    expect(texto.toLowerCase()).not.toContain("saldo restante");
  });

  it("sin número de recibo usa un identificador derivado", () => {
    const sin = construirComprobante({
      cobro: { ...cobro, numero_recibo: null },
      pedido,
      clienteNombre: "X",
      cobradorNombre: "Y",
    });
    expect(sin).toMatch(/REC-/);
  });

  it("un cobro en USD no muestra línea de bolívares", () => {
    const enUsd = construirComprobante({
      cobro: { ...cobro, moneda: "USD", monto: 20, metodo_pago: "zelle" },
      pedido,
      clienteNombre: "X",
      cobradorNombre: "Y",
    });
    expect(enUsd).not.toContain("Bs");
  });
});
