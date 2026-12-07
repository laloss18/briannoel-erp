import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Supplier,
  SupplierPayment,
} from "@/types";
import { PG_TO_TS_PAYABLE_STATUS, toNullableNum, toNum } from "./helpers";

export const TREASURY_COLUMNS = {
  caja_cuenta: [
    "id",
    "nombre",
    "tipo",
    "moneda",
    "saldo_actual_usd",
    "saldo_actual_ves",
    "activo",
    "es_predeterminada",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  categoria_flujo: [
    "id",
    "codigo",
    "nombre",
    "tipo",
    "es_sistema",
    "activo",
    "icono",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  proveedor: [
    "id",
    "nombre",
    "rif",
    "telefono",
    "contacto",
    "notas",
    "activo",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  cuenta_por_pagar: [
    "id",
    "proveedor_id",
    "numero_factura",
    "concepto",
    "categoria",
    "fecha_emision",
    "fecha_vencimiento",
    "moneda_origen",
    "monto_original",
    "tasa_emision",
    "monto_total_usd",
    "monto_pagado_usd",
    "saldo_pendiente_usd",
    "estado",
    "notas",
    "registrado_por",
    "tipo",
    "contraparte_tipo",
    "contraparte_id",
    "contraparte_nombre",
    "numero_cuotas",
    "frecuencia_cuotas",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  pago_proveedor: [
    "id",
    "cuenta_por_pagar_id",
    "proveedor_id",
    "caja_origen_id",
    "flujo_caja_movimiento_id",
    "moneda_pago",
    "monto_original",
    "tasa_aplicada",
    "monto_usd",
    "referencia",
    "notas",
    "fecha_pago",
    "registrado_por",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  flujo_caja: [
    "id",
    "caja_cuenta_id",
    "caja_destino_id",
    "tipo",
    "categoria",
    "monto",
    "moneda",
    "monto_usd",
    "tasa_aplicada",
    "referencia",
    "comprobante_url",
    "estado",
    "registrado_por",
    "aprobado_por",
    "pedido_id",
    "cobro_id",
    "nomina_detalle_id",
    "proveedor_id",
    "cuenta_por_pagar_id",
    "gasto_reembolsado_id",
    "fecha",
    "notas",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
} as const;

export function mapTreasuryRowFromPostgres(
  entity: keyof typeof TREASURY_COLUMNS,
  row: Record<string, unknown>,
): unknown {
  switch (entity) {
    case "caja_cuenta": {
      const account: CashAccount = {
        id: String(row.id),
        nombre: String(row.nombre ?? ""),
        tipo: row.tipo as CashAccount["tipo"],
        moneda: row.moneda as CashAccount["moneda"],
        saldo_actual_usd: toNum(row.saldo_actual_usd, 0),
        saldo_actual_ves: toNum(row.saldo_actual_ves, 0),
        activo: Boolean(row.activo ?? true),
        es_predeterminada: Boolean(row.es_predeterminada ?? false),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return account;
    }

    case "categoria_flujo": {
      const category: CashCategory & { codigo?: string } = {
        id: String(row.id),
        nombre: String(row.nombre ?? ""),
        tipo: row.tipo as CashCategory["tipo"],
        es_sistema: Boolean(row.es_sistema ?? false),
        activo: Boolean(row.activo ?? true),
        icono: (row.icono as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        ...(typeof row.codigo === "string" ? { codigo: row.codigo } : {}),
      };
      return category;
    }

    case "proveedor": {
      const supplier: Supplier = {
        id: String(row.id),
        nombre: String(row.nombre ?? ""),
        rif: (row.rif as string | null) ?? null,
        telefono: (row.telefono as string | null) ?? null,
        contacto: (row.contacto as string | null) ?? null,
        activo: Boolean(row.activo ?? true),
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return supplier;
    }

    case "cuenta_por_pagar": {
      const pgEstado = String(row.estado ?? "pendiente");
      const payable: AccountPayable = {
        id: String(row.id),
        proveedor_id: String(row.proveedor_id ?? ""),
        tipo: (row.tipo as AccountPayable["tipo"]) ?? "egreso",
        contraparte_tipo: (row.contraparte_tipo as AccountPayable["contraparte_tipo"]) ?? undefined,
        contraparte_id: (row.contraparte_id as string | null) ?? null,
        contraparte_nombre: (row.contraparte_nombre as string | null) ?? null,
        categoria: (row.categoria as AccountPayable["categoria"]) ?? null,
        numero_cuotas: toNullableNum(row.numero_cuotas) ?? undefined,
        frecuencia_cuotas:
          (row.frecuencia_cuotas as AccountPayable["frecuencia_cuotas"]) ?? undefined,
        numero_factura: (row.numero_factura as string | null) ?? null,
        concepto: String(row.concepto ?? ""),
        monto_total: toNum(row.monto_original, 0),
        moneda: (row.moneda_origen as AccountPayable["moneda"]) ?? "USD",
        monto_total_usd: toNum(row.monto_total_usd, 0),
        monto_pagado_usd: toNum(row.monto_pagado_usd, 0),
        saldo_pendiente_usd: toNum(row.saldo_pendiente_usd, 0),
        tasa_aplicada: toNum(row.tasa_emision, 1),
        fecha_emision: String(row.fecha_emision ?? ""),
        fecha_vencimiento: String(row.fecha_vencimiento ?? ""),
        estado: PG_TO_TS_PAYABLE_STATUS[pgEstado] ?? "pendiente",
        registrado_por: String(row.registrado_por ?? ""),
        notas: (row.notas as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return payable;
    }

    case "pago_proveedor": {
      const payment: SupplierPayment & { proveedor_id?: string } = {
        id: String(row.id),
        cuenta_por_pagar_id: String(row.cuenta_por_pagar_id ?? ""),
        caja_cuenta_id: String(row.caja_origen_id ?? ""),
        movimiento_flujo_id: String(row.flujo_caja_movimiento_id ?? ""),
        monto: toNum(row.monto_original, 0),
        moneda: (row.moneda_pago as SupplierPayment["moneda"]) ?? "USD",
        monto_usd: toNum(row.monto_usd, 0),
        tasa_aplicada: toNum(row.tasa_aplicada, 1),
        referencia: (row.referencia as string | null) ?? null,
        fecha: String(row.fecha_pago ?? ""),
        registrado_por: String(row.registrado_por ?? ""),
        notas: (row.notas as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        ...(typeof row.proveedor_id === "string" ? { proveedor_id: row.proveedor_id } : {}),
      };
      return payment;
    }

    case "flujo_caja": {
      const movement: CashFlowMovement = {
        id: String(row.id),
        caja_cuenta_id: String(row.caja_cuenta_id ?? ""),
        caja_destino_id: (row.caja_destino_id as string | null) ?? null,
        tipo: row.tipo as CashFlowMovement["tipo"],
        categoria: String(row.categoria ?? "otro"),
        monto: toNum(row.monto, 0),
        moneda: (row.moneda as CashFlowMovement["moneda"]) ?? "USD",
        monto_usd: toNum(row.monto_usd, 0),
        tasa_aplicada: toNum(row.tasa_aplicada, 1),
        referencia: (row.referencia as string | null) ?? null,
        comprobante_url: (row.comprobante_url as string | null) ?? null,
        estado: (row.estado as CashFlowMovement["estado"]) ?? "aprobado",
        registrado_por: String(row.registrado_por ?? ""),
        aprobado_por: (row.aprobado_por as string | null) ?? null,
        pedido_id: (row.pedido_id as string | null) ?? null,
        cobro_id: (row.cobro_id as string | null) ?? null,
        nomina_detalle_id: (row.nomina_detalle_id as string | null) ?? null,
        proveedor_id: (row.proveedor_id as string | null) ?? null,
        cuenta_por_pagar_id: (row.cuenta_por_pagar_id as string | null) ?? null,
        gasto_reembolsado_id: (row.gasto_reembolsado_id as string | null) ?? null,
        fecha: String(row.fecha ?? ""),
        notas: (row.notas as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return movement;
    }
  }
}
