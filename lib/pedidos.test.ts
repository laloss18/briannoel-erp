import { describe, expect, it } from "vitest";
import type { Pedido } from "@/types";
import { diasVencido, etapaEntrega } from "./pedidos";

const base: Pedido = {
  id: "ped-1",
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
  estado: "entregado",
  motivo_rechazo: null,
  supervisor_id: null,
  promotor_id: "u-1",
  cobrador_asignado_id: null,
  tasa_bcv: 40,
  monto_pagado_usd: 10,
  deuda_estado: "vencido",
  dias_credito: 15,
  fecha_pedido: "2026-10-01T10:00:00Z",
  fecha_entrega: "2026-10-07T10:00:00Z",
  fecha_vencimiento: "2026-10-22T10:00:00Z",
  version: 1,
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-01T10:00:00Z",
  deleted_at: null,
};

describe("etapaEntrega", () => {
  it("un pedido rechazado nunca dice 'Por entregar'", () => {
    const etapa = etapaEntrega("rechazado");
    expect(etapa.label).toBe("Rechazado");
    expect(etapa.label).not.toBe("Por entregar");
    expect(etapa.tone).toBe("danger");
  });
  it.each([
    ["captado", "Por aprobar"],
    ["evaluado", "Por entregar"],
    ["entregado", "Entregado"],
    ["pagado_parcial", "Entregado"],
    ["pagado_total", "Entregado"],
    ["cancelado", "Cancelado"],
    ["devuelto", "Devuelto"],
  ] as const)("%s → %s", (estado, label) => {
    expect(etapaEntrega(estado).label).toBe(label);
  });
});

describe("diasVencido", () => {
  it("cuenta los días desde el vencimiento cuando hay saldo", () => {
    expect(diasVencido(base, "2026-10-26")).toBe(4);
  });
  it("es 0 si aún no vence", () => {
    expect(diasVencido(base, "2026-10-20")).toBe(0);
  });
  it("es 0 si no queda saldo", () => {
    expect(diasVencido({ ...base, monto_pagado_usd: 40, deuda_estado: "pagado" }, "2026-10-26")).toBe(0);
  });
  it("es 0 en pedidos terminales", () => {
    expect(diasVencido({ ...base, estado: "cancelado" }, "2026-10-26")).toBe(0);
    expect(diasVencido({ ...base, estado: "rechazado" }, "2026-10-26")).toBe(0);
  });
});
