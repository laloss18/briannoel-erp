import type { DebtStatus, OrderStatus, SaleType } from "@/types";

export interface OrderFilters {
  estado: OrderStatus | "todos";
  tipoVenta: SaleType | "";
  deuda: DebtStatus | "";
  estadoCli: string;
  zonasIds: string[];
  entregaDesde: string;
  entregaHasta: string;
  vencDesde: string;
  vencHasta: string;
  promotoresIds: string[];
  supervisoresIds: string[];
  cobradoresIds: string[];
  telefono: string;
  documento: string;
  sinCobrador: boolean;
  conPremio: boolean;
}

export const INITIAL_ORDER_FILTERS: OrderFilters = {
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

export type OrderFilterPreset =
  | "todos"
  | "por_entregar"
  | "vencidos"
  | "por_evaluar"
  | "con_premio"
  | "cerrados"
  | "al_dia";

export interface OrderPresetDefinition {
  id: OrderFilterPreset;
  label: string;
  descripcion: string;
}

export const ORDER_FILTER_PRESETS: readonly OrderPresetDefinition[] = [
  { id: "todos", label: "Todos", descripcion: "Todos los pedidos" },
  { id: "con_premio", label: "Con premio", descripcion: "Pedidos que optan o son elegibles a premio" },
  { id: "por_entregar", label: "Por entregar", descripcion: "Evaluados listos para entrega" },
  { id: "vencidos", label: "Vencidos", descripcion: "Pedidos con deuda en mora" },
  { id: "por_evaluar", label: "Por evaluar", descripcion: "Captados esperando aprobación" },
  { id: "cerrados", label: "Cerrados", descripcion: "Pedidos liquidados y cerrados" },
  { id: "al_dia", label: "Al día", descripcion: "Deuda pagada o al día" },
];

export function applyOrderFilterPreset(
  preset: OrderFilterPreset,
  currentFilters: OrderFilters,
): OrderFilters {
  const base = { ...currentFilters };
  switch (preset) {
    case "todos":
      return { ...base, estado: "todos", deuda: "", conPremio: false };
    case "con_premio":
      return { ...base, estado: "todos", deuda: "", conPremio: true };
    case "por_entregar":
      return { ...base, estado: "evaluado", deuda: "", conPremio: false };
    case "vencidos":
      return { ...base, estado: "todos", deuda: "vencido", conPremio: false };
    case "por_evaluar":
      return { ...base, estado: "captado", deuda: "", conPremio: false };
    case "cerrados":
      return { ...base, estado: "cerrado", deuda: "", conPremio: false };
    case "al_dia":
      return { ...base, estado: "todos", deuda: "pagado", conPremio: false };
  }
}

export function getActiveOrderFilterPreset(filters: OrderFilters): OrderFilterPreset | null {
  if (
    filters.conPremio &&
    filters.estado === "todos" &&
    !filters.deuda &&
    !filters.tipoVenta &&
    filters.zonasIds.length === 0
  ) {
    return "con_premio";
  }
  if (
    !filters.conPremio &&
    filters.estado === "evaluado" &&
    !filters.deuda &&
    !filters.tipoVenta &&
    filters.zonasIds.length === 0
  ) {
    return "por_entregar";
  }
  if (
    !filters.conPremio &&
    filters.deuda === "vencido" &&
    filters.estado === "todos" &&
    !filters.tipoVenta &&
    filters.zonasIds.length === 0
  ) {
    return "vencidos";
  }
  if (
    !filters.conPremio &&
    filters.estado === "captado" &&
    !filters.deuda &&
    !filters.tipoVenta &&
    filters.zonasIds.length === 0
  ) {
    return "por_evaluar";
  }
  if (
    !filters.conPremio &&
    filters.estado === "cerrado" &&
    !filters.deuda &&
    !filters.tipoVenta &&
    filters.zonasIds.length === 0
  ) {
    return "cerrados";
  }
  if (
    !filters.conPremio &&
    filters.deuda === "pagado" &&
    filters.estado === "todos" &&
    !filters.tipoVenta &&
    filters.zonasIds.length === 0
  ) {
    return "al_dia";
  }
  if (
    !filters.conPremio &&
    filters.estado === "todos" &&
    !filters.deuda &&
    !filters.tipoVenta &&
    !filters.estadoCli &&
    filters.zonasIds.length === 0 &&
    !filters.entregaDesde &&
    !filters.entregaHasta &&
    !filters.vencDesde &&
    !filters.vencHasta &&
    filters.promotoresIds.length === 0 &&
    filters.supervisoresIds.length === 0 &&
    filters.cobradoresIds.length === 0 &&
    !filters.telefono &&
    !filters.documento &&
    !filters.sinCobrador
  ) {
    return "todos";
  }
  return null;
}

export type FiltrosPedidos = OrderFilters;
export const FILTROS_PEDIDOS_INICIALES = INITIAL_ORDER_FILTERS;
export type PresetPedidos = OrderFilterPreset;
export type PresetDef = OrderPresetDefinition;
export const PRESETS_PEDIDOS = ORDER_FILTER_PRESETS;
export const resolveActiveOrderPreset = getActiveOrderFilterPreset;
export const applyOrderPreset = applyOrderFilterPreset;
export const aplicarPresetPedidos = applyOrderFilterPreset;
export const determinarPresetActivo = getActiveOrderFilterPreset;
