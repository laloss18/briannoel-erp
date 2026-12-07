import { describe, expect, it } from "vitest";
import {
  ORDER_FILTER_PRESETS,
  applyOrderFilterPreset,
  resolveActiveOrderPreset,
  type OrderFilters,
} from "@/lib/domain/order-filters";

const EMPTY_FILTERS: OrderFilters = {
  estado: "todos",
  tipoVenta: "",
  deuda: "",
  estadoCli: "",
  zonasIds: [],
  entregaDesde: "",
  entregaHasta: "",
  vencDesde: "",
  vencHasta: "",
  promotoresIds: [],
  supervisoresIds: [],
  cobradoresIds: [],
  telefono: "",
  documento: "",
  sinCobrador: false,
  conPremio: false,
};

describe("order-filters", () => {
  it("contains key field presets", () => {
    const keys = ORDER_FILTER_PRESETS.map((p) => p.id);
    expect(keys).toEqual([
      "todos",
      "con_premio",
      "por_entregar",
      "vencidos",
      "por_evaluar",
      "cerrados",
      "al_dia",
    ]);
  });

  it("applying 'con_premio' preset activates conPremio filter", () => {
    const next = applyOrderFilterPreset("con_premio", EMPTY_FILTERS);
    expect(next.conPremio).toBe(true);
    expect(resolveActiveOrderPreset(next)).toBe("con_premio");
  });

  it("applying 'por_entregar' preset sets estado to evaluado", () => {
    const next = applyOrderFilterPreset("por_entregar", EMPTY_FILTERS);
    expect(next.estado).toBe("evaluado");
    expect(next.deuda).toBe("");
  });

  it("applying 'vencidos' preset sets deuda to vencido", () => {
    const next = applyOrderFilterPreset("vencidos", EMPTY_FILTERS);
    expect(next.deuda).toBe("vencido");
    expect(next.estado).toBe("todos");
  });

  it("detects active preset accurately", () => {
    expect(resolveActiveOrderPreset(EMPTY_FILTERS)).toBe("todos");
    expect(resolveActiveOrderPreset({ ...EMPTY_FILTERS, estado: "evaluado" })).toBe("por_entregar");
    expect(resolveActiveOrderPreset({ ...EMPTY_FILTERS, deuda: "vencido" })).toBe("vencidos");
  });
});
