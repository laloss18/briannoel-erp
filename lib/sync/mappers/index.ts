import type { MutationEntity } from "@/lib/data/offline/types";
import { COMMERCIAL_COLUMNS, mapCommercialRowFromPostgres } from "./commercial";
import { CORE_COLUMNS, mapCoreRowFromPostgres } from "./core";
import {
  ENTITY_TABLE_MAP,
  extractRowVersion,
  isSoftDeletableEntity,
  isVersionedEntity,
  TABLE_ENTITY_MAP,
  toDateOnlyString,
  toSlug,
  TS_TO_PG_PAYABLE_STATUS,
} from "./helpers";
import { INVENTORY_COLUMNS, mapInventoryRowFromPostgres } from "./inventory";
import { mapPayrollRowFromPostgres, PAYROLL_COLUMNS } from "./payroll";
import { mapTreasuryRowFromPostgres, TREASURY_COLUMNS } from "./treasury";

export {
  ENTITY_TABLE_MAP,
  extractRowVersion,
  isSoftDeletableEntity,
  isVersionedEntity,
  TABLE_ENTITY_MAP,
};

const ALLOWED_COLUMNS: Record<MutationEntity, readonly string[]> = {
  ...CORE_COLUMNS,
  ...COMMERCIAL_COLUMNS,
  ...TREASURY_COLUMNS,
  ...INVENTORY_COLUMNS,
  ...PAYROLL_COLUMNS,
};

function projectColumns(
  entity: MutationEntity,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const allowed = ALLOWED_COLUMNS[entity];
  const projected: Record<string, unknown> = {};
  for (const col of allowed) {
    if (col in source && source[col] !== undefined) {
      projected[col] = source[col];
    }
  }
  return projected;
}

/**
 * Converts a client-side domain entity record into a PostgREST-safe row payload,
 * stripping client-only fields (`_server_version`, `items`, `incluye_devolucion`, etc.)
 * and translating column names where PostgreSQL schema differs from TypeScript interfaces.
 */
export function toPostgresRow(
  entity: MutationEntity,
  record: Record<string, unknown>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = { ...record };
  delete clean._server_version;

  switch (entity) {
    case "cliente": {
      if (clean.latitud === null || clean.latitud === undefined) clean.latitud = 0;
      if (clean.longitud === null || clean.longitud === undefined) clean.longitud = 0;
      if (!clean.ubicacion_fuente) clean.ubicacion_fuente = "manual";
      if (clean.saldo_a_favor_usd === undefined) clean.saldo_a_favor_usd = 0;
      break;
    }

    case "pedido": {
      delete clean.items;
      delete clean.incluye_devolucion;
      // numero_pedido is server-authoritative (assigned by pedidos_numero_pedido_seq);
      // never send client-side provisional numbers that could collide with soft-deleted or RLS-hidden orders.
      delete clean.numero_pedido;
      break;
    }

    case "categoria_flujo": {
      if (!clean.codigo && typeof clean.nombre === "string") {
        const baseSlug = toSlug(clean.nombre) || "categoria";
        const suffix = typeof clean.id === "string" ? clean.id.slice(0, 4) : "";
        clean.codigo = suffix ? `${baseSlug}_${suffix}`.slice(0, 60) : baseSlug;
      }
      break;
    }

    case "cuenta_por_pagar": {
      if ("monto_total" in clean) {
        clean.monto_original = clean.monto_total;
        delete clean.monto_total;
      }
      if ("tasa_aplicada" in clean) {
        clean.tasa_emision = clean.tasa_aplicada;
        delete clean.tasa_aplicada;
      }
      if ("moneda" in clean) {
        clean.moneda_origen = clean.moneda;
        delete clean.moneda;
      }
      if (typeof clean.estado === "string") {
        clean.estado = TS_TO_PG_PAYABLE_STATUS[clean.estado] ?? clean.estado;
      }
      if (!clean.categoria) {
        clean.categoria = clean.tipo === "ingreso" ? "cobro_pedido" : "pago_proveedor";
      }
      if (clean.fecha_emision !== undefined) {
        clean.fecha_emision = toDateOnlyString(clean.fecha_emision);
      }
      if (clean.fecha_vencimiento !== undefined) {
        clean.fecha_vencimiento = toDateOnlyString(clean.fecha_vencimiento);
      }
      break;
    }

    case "pago_proveedor": {
      if ("caja_cuenta_id" in clean) {
        clean.caja_origen_id = clean.caja_cuenta_id;
        delete clean.caja_cuenta_id;
      }
      if ("movimiento_flujo_id" in clean) {
        clean.flujo_caja_movimiento_id = clean.movimiento_flujo_id;
        delete clean.movimiento_flujo_id;
      }
      if ("monto" in clean) {
        clean.monto_original = clean.monto;
        delete clean.monto;
      }
      if ("moneda" in clean) {
        clean.moneda_pago = clean.moneda;
        delete clean.moneda;
      }
      if ("fecha" in clean) {
        clean.fecha_pago = clean.fecha;
        delete clean.fecha;
      }
      break;
    }

    case "tasa": {
      if (clean.fecha !== undefined) {
        clean.fecha = toDateOnlyString(clean.fecha);
      }
      break;
    }

    case "nomina_adelanto": {
      if (clean.saldo_restante_usd === undefined && clean.monto_usd !== undefined) {
        clean.saldo_restante_usd = clean.monto_usd;
      }
      if (clean.fecha_solicitud !== undefined) {
        clean.fecha_solicitud = toDateOnlyString(clean.fecha_solicitud);
      }
      break;
    }

    case "nomina_periodo": {
      if (clean.fecha_inicio !== undefined) {
        clean.fecha_inicio = toDateOnlyString(clean.fecha_inicio);
      }
      if (clean.fecha_fin !== undefined) {
        clean.fecha_fin = toDateOnlyString(clean.fecha_fin);
      }
      break;
    }

    default:
      break;
  }

  return projectColumns(entity, clean);
}

/**
 * Converts a PostgreSQL / PostgREST row into the client-side TypeScript domain shape.
 */
export function fromPostgresRow<T = Record<string, unknown>>(
  entity: MutationEntity,
  row: Record<string, unknown>,
): T {
  if (entity in CORE_COLUMNS) {
    return mapCoreRowFromPostgres(entity as keyof typeof CORE_COLUMNS, row) as T;
  }
  if (entity in COMMERCIAL_COLUMNS) {
    return mapCommercialRowFromPostgres(entity as keyof typeof COMMERCIAL_COLUMNS, row) as T;
  }
  if (entity in TREASURY_COLUMNS) {
    return mapTreasuryRowFromPostgres(entity as keyof typeof TREASURY_COLUMNS, row) as T;
  }
  if (entity in INVENTORY_COLUMNS) {
    return mapInventoryRowFromPostgres(entity as keyof typeof INVENTORY_COLUMNS, row) as T;
  }
  return mapPayrollRowFromPostgres(entity as keyof typeof PAYROLL_COLUMNS, row) as T;
}
