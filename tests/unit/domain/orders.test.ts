import { describe, expect, it } from "vitest";
import type { Order } from "@/types";
import { computeOverdueDays, getDeliveryStage } from "@/lib/domain/orders";

const base: Order = {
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

describe("getDeliveryStage", () => {
  it("a cancelled order never says 'Por entregar'", () => {
    const stage = getDeliveryStage("cancelado");
    expect(stage.label).toBe("Cancelado");
    expect(stage.label).not.toBe("Por entregar");
    expect(stage.tone).toBe("danger");
  });
  it.each([
    ["captado", "Por aprobar"],
    ["evaluado", "Por entregar"],
    ["entregado", "Entregado"],
    ["cerrado", "Cerrado"],
    ["cancelado", "Cancelado"],
  ] as const)("%s → %s", (estado, label) => {
    expect(getDeliveryStage(estado).label).toBe(label);
  });
});

describe("computeOverdueDays", () => {
  it("counts days since due date when balance remains", () => {
    expect(computeOverdueDays(base, "2026-10-26")).toBe(4);
  });
  it("is 0 if not yet due", () => {
    expect(computeOverdueDays(base, "2026-10-20")).toBe(0);
  });
  it("is 0 if no balance remains", () => {
    expect(computeOverdueDays({ ...base, monto_pagado_usd: 40, deuda_estado: "pagado" }, "2026-10-26")).toBe(0);
  });
  it("is 0 on terminal orders", () => {
    expect(computeOverdueDays({ ...base, estado: "cancelado" }, "2026-10-26")).toBe(0);
    expect(computeOverdueDays({ ...base, estado: "cerrado" }, "2026-10-26")).toBe(0);
  });
});
