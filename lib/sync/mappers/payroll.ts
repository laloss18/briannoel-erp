import type { PayrollAdvance, PayrollDetail, PayrollPeriod } from "@/types";
import { toNullableNum, toNum } from "./helpers";

export const PAYROLL_COLUMNS = {
  nomina_periodo: [
    "id",
    "codigo",
    "fecha_inicio",
    "fecha_fin",
    "tipo_periodo",
    "estado",
    "total_base_usd",
    "total_comisiones_usd",
    "total_adelantos_usd",
    "total_pagar_usd",
    "creada_por",
    "aprobada_por",
    "pagada_en",
    "monto_pagado_usd",
    "notas",
    "colaborador_ids",
    "pagos_parciales",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  nomina_detalle: [
    "id",
    "nomina_periodo_id",
    "colaborador_id",
    "rol",
    "salario_base_usd",
    "comisiones_ventas_usd",
    "comisiones_cobranza_usd",
    "bonos_usd",
    "adelantos_usd",
    "deducciones_usd",
    "neto_pagar_usd",
    "moneda_pago",
    "tasa_pago",
    "neto_pagar_ves",
    "estado",
    "caja_origen_id",
    "flujo_caja_movimiento_id",
    "recibo_firmado_url",
    "adelantos_override_usd",
    "desglose_incentivos",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
  nomina_adelanto: [
    "id",
    "colaborador_id",
    "monto_usd",
    "saldo_restante_usd",
    "fecha_solicitud",
    "motivo",
    "estado",
    "aprobado_por",
    "nomina_periodo_id",
    "nomina_detalle_id",
    "caja_origen_id",
    "flujo_caja_movimiento_id",
    "cuota_por_nomina_usd",
    "descuentos",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
} as const;

export function mapPayrollRowFromPostgres(
  entity: keyof typeof PAYROLL_COLUMNS,
  row: Record<string, unknown>,
): unknown {
  switch (entity) {
    case "nomina_periodo": {
      const period: PayrollPeriod = {
        id: String(row.id),
        codigo: String(row.codigo ?? ""),
        fecha_inicio: String(row.fecha_inicio ?? ""),
        fecha_fin: String(row.fecha_fin ?? ""),
        tipo_periodo: row.tipo_periodo as PayrollPeriod["tipo_periodo"],
        estado: row.estado as PayrollPeriod["estado"],
        colaborador_ids: (row.colaborador_ids as string[] | null) ?? null,
        total_base_usd: toNum(row.total_base_usd, 0),
        total_comisiones_usd: toNum(row.total_comisiones_usd, 0),
        total_adelantos_usd: toNum(row.total_adelantos_usd, 0),
        total_pagar_usd: toNum(row.total_pagar_usd, 0),
        monto_pagado_usd: toNum(row.monto_pagado_usd, 0),
        pagos_parciales: (row.pagos_parciales as PayrollPeriod["pagos_parciales"]) ?? [],
        creada_por: String(row.creada_por ?? ""),
        aprobada_por: (row.aprobada_por as string | null) ?? null,
        pagada_en: (row.pagada_en as string | null) ?? null,
        notas: (row.notas as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
        version: toNum(row.version, 1),
      };
      return period;
    }

    case "nomina_detalle": {
      const detail: PayrollDetail = {
        id: String(row.id),
        nomina_periodo_id: String(row.nomina_periodo_id ?? ""),
        colaborador_id: String(row.colaborador_id ?? ""),
        rol: row.rol as PayrollDetail["rol"],
        salario_base_usd: toNum(row.salario_base_usd, 0),
        comisiones_ventas_usd: toNum(row.comisiones_ventas_usd, 0),
        comisiones_cobranza_usd: toNum(row.comisiones_cobranza_usd, 0),
        bonos_usd: toNum(row.bonos_usd, 0),
        adelantos_usd: toNum(row.adelantos_usd, 0),
        adelantos_override_usd: toNullableNum(row.adelantos_override_usd),
        deducciones_usd: toNum(row.deducciones_usd, 0),
        neto_pagar_usd: toNum(row.neto_pagar_usd, 0),
        desglose_incentivos:
          (row.desglose_incentivos as PayrollDetail["desglose_incentivos"]) ?? undefined,
        moneda_pago: (row.moneda_pago as PayrollDetail["moneda_pago"]) ?? "USD",
        tasa_pago: toNum(row.tasa_pago, 1),
        neto_pagar_ves: toNullableNum(row.neto_pagar_ves) ?? undefined,
        estado: (row.estado as PayrollDetail["estado"]) ?? "pendiente",
        caja_origen_id: (row.caja_origen_id as string | null) ?? null,
        flujo_caja_movimiento_id: (row.flujo_caja_movimiento_id as string | null) ?? null,
        recibo_firmado_url: (row.recibo_firmado_url as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return detail;
    }

    case "nomina_adelanto": {
      const advance: PayrollAdvance = {
        id: String(row.id),
        colaborador_id: String(row.colaborador_id ?? ""),
        monto_usd: toNum(row.monto_usd, 0),
        fecha_solicitud: String(row.fecha_solicitud ?? ""),
        motivo: String(row.motivo ?? ""),
        estado: row.estado as PayrollAdvance["estado"],
        aprobado_por: (row.aprobado_por as string | null) ?? null,
        caja_origen_id: (row.caja_origen_id as string | null) ?? null,
        flujo_caja_movimiento_id: (row.flujo_caja_movimiento_id as string | null) ?? null,
        nomina_periodo_id: (row.nomina_periodo_id as string | null) ?? null,
        saldo_restante_usd: toNum(row.saldo_restante_usd, toNum(row.monto_usd, 0)),
        cuota_por_nomina_usd: toNullableNum(row.cuota_por_nomina_usd),
        descuentos: (row.descuentos as PayrollAdvance["descuentos"]) ?? [],
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return advance;
    }
  }
}
