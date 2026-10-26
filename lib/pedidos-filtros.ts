import type { DeudaEstado, EstadoPedido, TipoVenta } from "@/types";

export interface FiltrosPedidos {
  estado: EstadoPedido | "todos";
  tipoVenta: TipoVenta | "";
  deuda: DeudaEstado | "";
  estadoCli: string;
  zonasIds: string[];
  entregaDesde: string;
  entregaHasta: string;
  vencDesde: string;
  vencHasta: string;
  promotoresIds: string[];
  supervisoresIds: string[];
  telefono: string;
  documento: string;
  sinCobrador: boolean;
}

export const FILTROS_PEDIDOS_INICIALES: FiltrosPedidos = {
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

export type PresetPedidos = "todos" | "por_entregar" | "vencidos" | "por_evaluar" | "al_dia";

export interface PresetDef {
  id: PresetPedidos;
  label: string;
  descripcion: string;
}

export const PRESETS_PEDIDOS: readonly PresetDef[] = [
  { id: "todos", label: "Todos", descripcion: "Todos los pedidos" },
  { id: "por_entregar", label: "Por entregar", descripcion: "Evaluados listos para entrega" },
  { id: "vencidos", label: "Vencidos", descripcion: "Pedidos con deuda en mora" },
  { id: "por_evaluar", label: "Por evaluar", descripcion: "Captados esperando aprobación" },
  { id: "al_dia", label: "Al día", descripcion: "Deuda pagada o al día" },
];

export function aplicarPresetPedidos(
  preset: PresetPedidos,
  filtrosActuales: FiltrosPedidos,
): FiltrosPedidos {
  const base = { ...filtrosActuales };
  switch (preset) {
    case "todos":
      return { ...base, estado: "todos", deuda: "" };
    case "por_entregar":
      return { ...base, estado: "evaluado", deuda: "" };
    case "vencidos":
      return { ...base, estado: "todos", deuda: "vencido" };
    case "por_evaluar":
      return { ...base, estado: "captado", deuda: "" };
    case "al_dia":
      return { ...base, estado: "todos", deuda: "pagado" };
  }
}

export function determinarPresetActivo(filtros: FiltrosPedidos): PresetPedidos | null {
  if (
    filtros.estado === "evaluado" &&
    !filtros.deuda &&
    !filtros.tipoVenta &&
    filtros.zonasIds.length === 0
  ) {
    return "por_entregar";
  }
  if (
    filtros.deuda === "vencido" &&
    filtros.estado === "todos" &&
    !filtros.tipoVenta &&
    filtros.zonasIds.length === 0
  ) {
    return "vencidos";
  }
  if (
    filtros.estado === "captado" &&
    !filtros.deuda &&
    !filtros.tipoVenta &&
    filtros.zonasIds.length === 0
  ) {
    return "por_evaluar";
  }
  if (
    filtros.deuda === "pagado" &&
    filtros.estado === "todos" &&
    !filtros.tipoVenta &&
    filtros.zonasIds.length === 0
  ) {
    return "al_dia";
  }
  if (
    filtros.estado === "todos" &&
    !filtros.deuda &&
    !filtros.tipoVenta &&
    !filtros.estadoCli &&
    filtros.zonasIds.length === 0 &&
    !filtros.entregaDesde &&
    !filtros.entregaHasta &&
    !filtros.vencDesde &&
    !filtros.vencHasta &&
    filtros.promotoresIds.length === 0 &&
    filtros.supervisoresIds.length === 0 &&
    !filtros.telefono &&
    !filtros.documento &&
    !filtros.sinCobrador
  ) {
    return "todos";
  }
  return null;
}
