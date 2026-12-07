import type {
  Prize,
  PrizeRedemption,
  PrizeStockMovement,
  ProductReturn,
  VehicleStock,
  WarehouseAudit,
  WarehouseAuditDiscrepancyReason,
  WarehouseAuditPrizeLine,
  WarehouseAuditStatus,
} from "@/types";
import { toNum } from "./helpers";

export const INVENTORY_COLUMNS = {
  stock: [
    "id",
    "supervisor_id",
    "producto",
    "tipo_movimiento",
    "cantidad",
    "pedido_id",
    "premio_id",
    "destinatario_tipo",
    "notas",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
  devolucion: [
    "id",
    "pedido_id",
    "cliente_id",
    "registrado_por",
    "cantidad",
    "motivo",
    "tipo_resolucion",
    "destino_dinero",
    "caja_cuenta_id",
    "notas",
    "ajusta_stock",
    "ajusta_deuda",
    "monto_ajuste_usd",
    "fecha",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
  premio: [
    "id",
    "nombre",
    "sku",
    "categoria",
    "descripcion",
    "costo_referencial_usd",
    "stock_actual",
    "activo",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
  premio_stock: [
    "id",
    "premio_id",
    "tipo_movimiento",
    "cantidad",
    "pedido_id",
    "canje_id",
    "registrado_por",
    "notas",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
  canje_premio: [
    "id",
    "pedido_id",
    "cliente_id",
    "premio_id",
    "premio_nombre",
    "cantidad",
    "es_concesion",
    "motivo_concesion",
    "registrado_por",
    "fecha_canje",
    "anulado_at",
    "anulado_por",
    "motivo_anulacion",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
  arqueo_almacen: [
    "id",
    "supervisor_id",
    "fecha_inicio",
    "fecha_fin",
    "referencia_externa",
    "stock_inicial_sistema",
    "cargas_sistema",
    "entregas_sistema",
    "devoluciones_sistema",
    "transferencias_neto_sistema",
    "descargas_sistema",
    "regalos_sistema",
    "ajustes_neto_sistema",
    "stock_teorico_final",
    "unidades_despachadas_almacen",
    "unidades_fisicas_cierre",
    "unidades_deterioradas",
    "diferencia_carga",
    "diferencia_cierre",
    "premios_detalle",
    "estado",
    "motivo_diferencia",
    "notas",
    "registrado_por",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
} as const;

export function mapInventoryRowFromPostgres(
  entity: keyof typeof INVENTORY_COLUMNS,
  row: Record<string, unknown>,
): unknown {
  switch (entity) {
    case "stock": {
      const stock: VehicleStock = {
        id: String(row.id),
        supervisor_id: String(row.supervisor_id ?? ""),
        producto: String(row.producto ?? ""),
        tipo_movimiento: row.tipo_movimiento as VehicleStock["tipo_movimiento"],
        cantidad: toNum(row.cantidad, 0),
        pedido_id: (row.pedido_id as string | null) ?? null,
        premio_id: (row.premio_id as string | null) ?? null,
        destinatario_tipo:
          (row.destinatario_tipo as VehicleStock["destinatario_tipo"]) ?? null,
        notas: (row.notas as string | null) ?? null,
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return stock;
    }

    case "devolucion": {
      const ret: ProductReturn = {
        id: String(row.id),
        pedido_id: String(row.pedido_id ?? ""),
        cliente_id: String(row.cliente_id ?? ""),
        registrado_por: String(row.registrado_por ?? ""),
        cantidad: toNum(row.cantidad, 0),
        motivo: row.motivo as ProductReturn["motivo"],
        tipo_resolucion: (row.tipo_resolucion as ProductReturn["tipo_resolucion"]) ?? "mercancia",
        destino_dinero: (row.destino_dinero as ProductReturn["destino_dinero"]) ?? null,
        caja_cuenta_id: (row.caja_cuenta_id as string | null) ?? null,
        notas: (row.notas as string | null) ?? null,
        ajusta_stock: Boolean(row.ajusta_stock ?? true),
        ajusta_deuda: Boolean(row.ajusta_deuda ?? true),
        monto_ajuste_usd: toNum(row.monto_ajuste_usd, 0),
        fecha: String(row.fecha ?? ""),
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return ret;
    }

    case "premio": {
      const prize: Prize = {
        id: String(row.id),
        nombre: String(row.nombre ?? ""),
        sku: String(row.sku ?? ""),
        categoria: String(row.categoria ?? "General"),
        descripcion: (row.descripcion as string | null) ?? null,
        costo_referencial_usd: toNum(row.costo_referencial_usd, 0),
        stock_actual: Math.trunc(toNum(row.stock_actual, 0)),
        activo: Boolean(row.activo ?? true),
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return prize;
    }

    case "premio_stock": {
      const movement: PrizeStockMovement = {
        id: String(row.id),
        premio_id: String(row.premio_id ?? ""),
        tipo_movimiento: row.tipo_movimiento as PrizeStockMovement["tipo_movimiento"],
        cantidad: Math.trunc(toNum(row.cantidad, 0)),
        pedido_id: (row.pedido_id as string | null) ?? null,
        canje_id: (row.canje_id as string | null) ?? null,
        registrado_por: String(row.registrado_por ?? ""),
        notas: (row.notas as string | null) ?? null,
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return movement;
    }

    case "canje_premio": {
      const redemption: PrizeRedemption = {
        id: String(row.id),
        pedido_id: String(row.pedido_id ?? ""),
        cliente_id: String(row.cliente_id ?? ""),
        premio_id: String(row.premio_id ?? ""),
        premio_nombre: String(row.premio_nombre ?? ""),
        cantidad: Math.trunc(toNum(row.cantidad, 1)),
        es_concesion: Boolean(row.es_concesion ?? false),
        motivo_concesion: (row.motivo_concesion as string | null) ?? null,
        registrado_por: String(row.registrado_por ?? ""),
        fecha_canje: String(row.fecha_canje ?? ""),
        anulado_at: (row.anulado_at as string | null) ?? null,
        anulado_por: (row.anulado_por as string | null) ?? null,
        motivo_anulacion: (row.motivo_anulacion as string | null) ?? null,
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return redemption;
    }

    case "arqueo_almacen": {
      const audit: WarehouseAudit = {
        id: String(row.id),
        supervisor_id: String(row.supervisor_id ?? ""),
        fecha_inicio: String(row.fecha_inicio ?? ""),
        fecha_fin: String(row.fecha_fin ?? ""),
        referencia_externa: (row.referencia_externa as string | null) ?? null,
        stock_inicial_sistema: Math.trunc(toNum(row.stock_inicial_sistema, 0)),
        cargas_sistema: Math.trunc(toNum(row.cargas_sistema, 0)),
        entregas_sistema: Math.trunc(toNum(row.entregas_sistema, 0)),
        devoluciones_sistema: Math.trunc(toNum(row.devoluciones_sistema, 0)),
        transferencias_neto_sistema: Math.trunc(toNum(row.transferencias_neto_sistema, 0)),
        descargas_sistema: Math.trunc(toNum(row.descargas_sistema, 0)),
        regalos_sistema: Math.trunc(toNum(row.regalos_sistema, 0)),
        ajustes_neto_sistema: Math.trunc(toNum(row.ajustes_neto_sistema, 0)),
        stock_teorico_final: Math.trunc(toNum(row.stock_teorico_final, 0)),
        unidades_despachadas_almacen: Math.trunc(toNum(row.unidades_despachadas_almacen, 0)),
        unidades_fisicas_cierre: Math.trunc(toNum(row.unidades_fisicas_cierre, 0)),
        unidades_deterioradas: Math.trunc(toNum(row.unidades_deterioradas, 0)),
        diferencia_carga: Math.trunc(toNum(row.diferencia_carga, 0)),
        diferencia_cierre: Math.trunc(toNum(row.diferencia_cierre, 0)),
        premios_detalle: Array.isArray(row.premios_detalle)
          ? (row.premios_detalle as WarehouseAuditPrizeLine[])
          : [],
        estado: (row.estado as WarehouseAuditStatus) ?? "cuadrado",
        motivo_diferencia: (row.motivo_diferencia as WarehouseAuditDiscrepancyReason) ?? "cuadrado",
        notas: (row.notas as string | null) ?? null,
        registrado_por: String(row.registrado_por ?? ""),
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return audit;
    }
  }
}
