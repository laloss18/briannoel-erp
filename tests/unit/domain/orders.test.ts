import { describe, expect, it } from "vitest";
import type { Order } from "@/types";
import {
  assignMissingOrderNumbers,
  computeOverdueDays,
  formatCorrelativeNumber,
  formatOrderNumber,
  formatShortId,
  getDeliveryStage,
  getNextOrderNumber,
} from "@/lib/domain/orders";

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

describe("formatShortId", () => {
  it("formats IDs without '#' prefix", () => {
    expect(formatShortId("ped-101")).not.toContain("#");
    expect(formatShortId("ped-101")).toBe("101");
  });

  it("extracts clean numeric order IDs from mock patterns", () => {
    expect(formatShortId("00000000-0000-4000-8000-0000000p01039")).toBe("1039");
    expect(formatShortId("00000000-0000-4000-8000-0000000p00001")).toBe("0001");
  });

  it("supports order IDs with 6 or more digits without truncation", () => {
    expect(formatShortId("00000000-0000-4000-8000-0000000p100123")).toBe("100123");
    expect(formatShortId("00000000-0000-4000-8000-0000000p1234567")).toBe("1234567");
    expect(formatShortId("100999")).toBe("100999");
  });

  it("formats arbitrary UUIDs cleanly without '#'", () => {
    const formatted = formatShortId("c52c2608-d6f7-495e-9960-4aa2e6146fed");
    expect(formatted).not.toContain("#");
    expect(formatted.length).toBeGreaterThanOrEqual(6);
  });
});

describe("order numeric correlative helpers", () => {
  it("formats correlatives with at least 4 digits and '#' prefix", () => {
    expect(formatCorrelativeNumber(1)).toBe("#0001");
    expect(formatCorrelativeNumber(42)).toBe("#0042");
    expect(formatCorrelativeNumber(1039)).toBe("#1039");
    expect(formatCorrelativeNumber(12345)).toBe("#12345");
  });

  it("prefers numero_pedido in formatOrderNumber and falls back to formatShortId", () => {
    expect(formatOrderNumber({ id: "c52c2608-d6f7-495e-9960-4aa2e6146fed", numero_pedido: 7 })).toBe(
      "#0007",
    );
    expect(
      formatOrderNumber({ id: "c52c2608-d6f7-495e-9960-4aa2e6146fed", numero_pedido: null }),
    ).toBe("146FED");
    expect(formatOrderNumber("ped-101")).toBe("101");
  });

  it("computes the next sequential correlative", () => {
    expect(getNextOrderNumber([])).toBe(1);
    expect(getNextOrderNumber([{ numero_pedido: null }, { numero_pedido: undefined }])).toBe(1);
    expect(getNextOrderNumber([{ numero_pedido: 3 }, { numero_pedido: 12 }, { numero_pedido: 5 }])).toBe(
      13,
    );
  });

  it("chronologically backfills missing numero_pedido while preserving existing ones", () => {
    const older: Order = {
      ...base,
      id: "ord-older",
      numero_pedido: null,
      created_at: "2026-10-01T08:00:00Z",
    };
    const newer: Order = {
      ...base,
      id: "ord-newer",
      numero_pedido: undefined,
      created_at: "2026-10-02T08:00:00Z",
    };
    const existing: Order = {
      ...base,
      id: "ord-existing",
      numero_pedido: 5,
      created_at: "2026-09-30T08:00:00Z",
    };

    const result = assignMissingOrderNumbers([newer, existing, older]);
    expect(result.find((o) => o.id === "ord-existing")?.numero_pedido).toBe(5);
    expect(result.find((o) => o.id === "ord-older")?.numero_pedido).toBe(6);
    expect(result.find((o) => o.id === "ord-newer")?.numero_pedido).toBe(7);
  });
});
