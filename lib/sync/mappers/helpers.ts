import type { MutationEntity } from "@/lib/data/offline/types";
import type { AccountPayableStatus } from "@/types";

export const ENTITY_TABLE_MAP: Record<MutationEntity, string> = {
  cliente: "clientes",
  pedido: "pedidos",
  pedido_detalle: "pedido_detalles",
  pedido_historial: "pedidos_historial",
  cobro: "cobros",
  zona: "zonas",
  producto: "productos",
  stock: "stock_vehiculo",
  perfil: "profiles",
  tasa: "tasas_cambio",
  configuracion: "configuracion",
  visita: "visitas_programadas",
  devolucion: "devoluciones",
  estado: "estados",
  municipio: "municipios",
  caja_cuenta: "cajas_cuentas",
  flujo_caja: "flujo_caja_movimientos",
  categoria_flujo: "categorias_flujo",
  proveedor: "proveedores",
  cuenta_por_pagar: "cuentas_por_pagar",
  pago_proveedor: "pagos_proveedores",
  nomina_periodo: "nominas_periodos",
  nomina_detalle: "nominas_detalles",
  nomina_adelanto: "nominas_adelantos",
  premio: "premios",
  premio_stock: "premios_stock_movimientos",
  canje_premio: "canjes_premios",
  arqueo_almacen: "arqueos_almacen",
};

export const TABLE_ENTITY_MAP: Record<string, MutationEntity> = Object.fromEntries(
  Object.entries(ENTITY_TABLE_MAP).map(([entity, table]) => [table, entity as MutationEntity]),
);

const NON_VERSIONED_ENTITIES = new Set<MutationEntity>([
  "perfil",
  "tasa",
  "pedido_historial",
  "pedido_detalle",
]);

const NON_SOFT_DELETABLE_ENTITIES = new Set<MutationEntity>([
  "perfil",
  "tasa",
  "pedido_historial",
]);

export function isVersionedEntity(entity: MutationEntity): boolean {
  return !NON_VERSIONED_ENTITIES.has(entity);
}

export function isSoftDeletableEntity(entity: MutationEntity): boolean {
  return !NON_SOFT_DELETABLE_ENTITIES.has(entity);
}

export function toNum(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export function toNullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 56);
}

export function toDateOnlyString(value: unknown): string {
  if (typeof value === "string" && value.length >= 10) {
    return value.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export const PG_TO_TS_PAYABLE_STATUS: Record<string, AccountPayableStatus> = {
  pendiente: "pendiente",
  parcial: "pagando",
  pagada: "pagado",
  vencida: "vencido",
  anulada: "anulado",
};

export const TS_TO_PG_PAYABLE_STATUS: Record<string, string> = {
  pendiente: "pendiente",
  pagando: "parcial",
  pagado: "pagada",
  vencido: "vencida",
  anulado: "anulada",
};

export function extractRowVersion(row: Record<string, unknown>, fallback = 1): number {
  return typeof row.version === "number" && Number.isFinite(row.version) ? row.version : fallback;
}
