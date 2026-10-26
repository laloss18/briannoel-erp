import { describe, expect, it } from "vitest";
import {
  PRESETS_PEDIDOS,
  aplicarPresetPedidos,
  determinarPresetActivo,
  type PresetPedidos,
  type FiltrosPedidos,
} from "./pedidos-filtros";

const FILTROS_VACIOS: FiltrosPedidos = {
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
  telefono: "",
  documento: "",
  sinCobrador: false,
};

describe("pedidos-filtros", () => {
  it("contiene los 5 presets clave para ruta", () => {
    const keys = PRESETS_PEDIDOS.map((p) => p.id);
    expect(keys).toEqual(["todos", "por_entregar", "vencidos", "por_evaluar", "al_dia"]);
  });

  it("aplicar preset 'por_entregar' establece estado evaluado", () => {
    const nuevo = aplicarPresetPedidos("por_entregar", FILTROS_VACIOS);
    expect(nuevo.estado).toBe("evaluado");
    expect(nuevo.deuda).toBe("");
  });

  it("aplicar preset 'vencidos' establece deuda vencido", () => {
    const nuevo = aplicarPresetPedidos("vencidos", FILTROS_VACIOS);
    expect(nuevo.deuda).toBe("vencido");
    expect(nuevo.estado).toBe("todos");
  });

  it("detecta preset activo correctamente", () => {
    expect(determinarPresetActivo(FILTROS_VACIOS)).toBe("todos");
    expect(determinarPresetActivo({ ...FILTROS_VACIOS, estado: "evaluado" })).toBe("por_entregar");
    expect(determinarPresetActivo({ ...FILTROS_VACIOS, deuda: "vencido" })).toBe("vencidos");
  });
});
