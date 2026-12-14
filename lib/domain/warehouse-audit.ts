import { toVenezuelaDateOnly } from "@/lib/domain/prizes";
import type {
  Prize,
  PrizeRedemption,
  VehicleStock,
  WarehouseAuditPrizeLine,
  WarehouseAuditStatus,
} from "@/types";

export interface VehiclePrizePeriodSummary {
  premio_id: string;
  premio_nombre: string;
  cargado: number;
  descargado: number;
  regalado: number;
}

export interface SupervisorPeriodLedger {
  stockInicial: number;
  cargas: number;
  entregas: number;
  devoluciones: number;
  transferenciasNeto: number;
  descargas: number;
  regalos: number;
  ajustesNeto: number;
  stockTeoricoFinal: number;
  periodMovements: VehicleStock[];
  auditMovements: VehicleStock[];
  vehiclePrizesById: Record<string, VehiclePrizePeriodSummary>;
}

export interface SupervisorPrizeSummary {
  premio_id: string;
  premio_nombre: string;
  canjeado_sistema: number;
}

export interface PrizeReconciliationInput {
  premio_id: string;
  premio_nombre: string;
  despachado_almacen: number;
  canjeado_sistema: number;
  retornado_fisico: number;
}

export interface WarehouseAuditEvaluationInput {
  ledger: Pick<SupervisorPeriodLedger, "cargas" | "stockTeoricoFinal">;
  unidadesDespachadasAlmacen: number;
  unidadesFisicasCierre: number;
  unidadesDeterioradas: number;
  premios: PrizeReconciliationInput[];
}

export interface WarehouseAuditEvaluationResult {
  diferenciaCarga: number;
  diferenciaCierre: number;
  premiosDetalle: WarehouseAuditPrizeLine[];
  totalPremiosDiferencia: number;
  hasPrizeDiscrepancy: boolean;
  estado: WarehouseAuditStatus;
  alertas: string[];
}

/**
 * Computes a supervisor's vehicle stock ledger for [startDate, endDate] in Venezuela calendar (UTC-4).
 * When `supervisorId` is empty or `"todos"`, aggregates across all supervisors.
 */
export function computeSupervisorPeriodLedger(
  movements: readonly VehicleStock[],
  supervisorId: string,
  startDate: string,
  endDate: string,
): SupervisorPeriodLedger {
  const filterAll = !supervisorId || supervisorId === "todos";
  let stockInicial = 0;
  let cargas = 0;
  let entregas = 0;
  let devoluciones = 0;
  let transferenciasNeto = 0;
  let descargas = 0;
  let regalos = 0;
  let ajustesNeto = 0;
  let periodProductNet = 0;
  const periodMovements: VehicleStock[] = [];
  const auditMovements: VehicleStock[] = [];
  const vehiclePrizesById: Record<string, VehiclePrizePeriodSummary> = {};

  for (const m of movements) {
    if (m.deleted_at !== null) continue;
    if (!filterAll && m.supervisor_id !== supervisorId) continue;

    const dateVet = toVenezuelaDateOnly(m.created_at);
    if (!dateVet) continue;

    const isPrizeMovement = Boolean(m.premio_id);

    if (dateVet < startDate) {
      if (!isPrizeMovement) stockInicial += m.cantidad;
      continue;
    }
    if (dateVet > endDate) continue;

    periodMovements.push(m);

    if (isPrizeMovement && m.premio_id) {
      auditMovements.push(m);
      const entry = vehiclePrizesById[m.premio_id] ?? {
        premio_id: m.premio_id,
        premio_nombre: m.producto,
        cargado: 0,
        descargado: 0,
        regalado: 0,
      };
      if (m.tipo_movimiento === "carga") entry.cargado += Math.abs(m.cantidad);
      else if (m.tipo_movimiento === "descarga") entry.descargado += Math.abs(m.cantidad);
      else if (m.tipo_movimiento === "regalo") entry.regalado += Math.abs(m.cantidad);
      vehiclePrizesById[m.premio_id] = entry;
      continue;
    }

    periodProductNet += m.cantidad;
    switch (m.tipo_movimiento) {
      case "carga":
        cargas += Math.abs(m.cantidad);
        auditMovements.push(m);
        break;
      case "entrega":
        entregas += Math.abs(m.cantidad);
        auditMovements.push(m);
        break;
      case "devolucion":
        devoluciones += Math.abs(m.cantidad);
        auditMovements.push(m);
        break;
      case "transferencia":
        transferenciasNeto += m.cantidad;
        break;
      case "descarga":
        descargas += Math.abs(m.cantidad);
        auditMovements.push(m);
        break;
      case "regalo":
        regalos += Math.abs(m.cantidad);
        auditMovements.push(m);
        break;
      case "ajuste":
        ajustesNeto += m.cantidad;
        break;
    }
  }

  periodMovements.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  auditMovements.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  const stockTeoricoFinal = stockInicial + periodProductNet;

  return {
    stockInicial,
    cargas,
    entregas,
    devoluciones,
    transferenciasNeto,
    descargas,
    regalos,
    ajustesNeto,
    stockTeoricoFinal,
    periodMovements,
    auditMovements,
    vehiclePrizesById,
  };
}

/**
 * Groups active prize redemptions registered by a supervisor within [startDate, endDate] (UTC-4).
 */
export function computeSupervisorPrizeRedemptionsInRange(
  redemptions: readonly PrizeRedemption[],
  prizes: readonly Prize[],
  supervisorId: string,
  startDate: string,
  endDate: string,
): SupervisorPrizeSummary[] {
  const filterAll = !supervisorId || supervisorId === "todos";
  const prizeNameById = new Map<string, string>();
  for (const p of prizes) {
    prizeNameById.set(p.id, p.nombre);
  }

  const totals = new Map<string, SupervisorPrizeSummary>();
  for (const r of redemptions) {
    if (r.deleted_at !== null || r.anulado_at !== null) continue;
    if (!filterAll && r.registrado_por !== supervisorId) continue;

    const dateVet = toVenezuelaDateOnly(r.fecha_canje);
    if (!dateVet || dateVet < startDate || dateVet > endDate) continue;

    const existing = totals.get(r.premio_id);
    if (existing) {
      existing.canjeado_sistema += r.cantidad;
    } else {
      totals.set(r.premio_id, {
        premio_id: r.premio_id,
        premio_nombre: prizeNameById.get(r.premio_id) ?? r.premio_nombre,
        canjeado_sistema: r.cantidad,
      });
    }
  }

  return [...totals.values()].sort((a, b) =>
    a.premio_nombre.localeCompare(b.premio_nombre, "es", { sensitivity: "base" }),
  );
}

/**
 * Evaluates unit and prize discrepancies between external warehouse dispatches and ERP records.
 */
export function evaluateWarehouseAudit(
  input: WarehouseAuditEvaluationInput,
): WarehouseAuditEvaluationResult {
  const diferenciaCarga = input.ledger.cargas - input.unidadesDespachadasAlmacen;
  const diferenciaCierre = input.unidadesFisicasCierre - input.ledger.stockTeoricoFinal;

  const premiosDetalle: WarehouseAuditPrizeLine[] = input.premios.map((line) => {
    const esperadoRetorno = line.despachado_almacen - line.canjeado_sistema;
    const diferencia = line.retornado_fisico - esperadoRetorno;
    return {
      premio_id: line.premio_id,
      premio_nombre: line.premio_nombre,
      despachado_almacen: line.despachado_almacen,
      canjeado_sistema: line.canjeado_sistema,
      retornado_fisico: line.retornado_fisico,
      esperado_retorno: esperadoRetorno,
      diferencia,
    };
  });

  const totalPremiosDiferencia = premiosDetalle.reduce((sum, l) => sum + l.diferencia, 0);
  const hasPrizeDiscrepancy = premiosDetalle.some((l) => l.diferencia !== 0);
  const hasUnitDiscrepancy =
    diferenciaCarga !== 0 || diferenciaCierre !== 0 || input.unidadesDeterioradas > 0;

  const alertas: string[] = [];
  if (diferenciaCarga < 0) {
    alertas.push(
      `Faltan ${Math.abs(diferenciaCarga)} unidades por registrar como carga en el sistema frente a la salida de almacén.`,
    );
  } else if (diferenciaCarga > 0) {
    alertas.push(
      `Hay ${diferenciaCarga} unidades registradas de más en cargas respecto al despacho de almacén.`,
    );
  }
  if (diferenciaCierre < 0) {
    alertas.push(
      `Faltante de ${Math.abs(diferenciaCierre)} unidades en el conteo físico de cierre.`,
    );
  } else if (diferenciaCierre > 0) {
    alertas.push(`Sobrante de ${diferenciaCierre} unidades en el conteo físico de cierre.`);
  }
  if (input.unidadesDeterioradas > 0) {
    alertas.push(`Se reportan ${input.unidadesDeterioradas} unidades deterioradas o en merma.`);
  }
  for (const p of premiosDetalle) {
    if (p.diferencia < 0) {
      alertas.push(`Premio «${p.premio_nombre}»: faltante de ${Math.abs(p.diferencia)} unid.`);
    } else if (p.diferencia > 0) {
      alertas.push(`Premio «${p.premio_nombre}»: sobrante de ${p.diferencia} unid.`);
    }
  }

  return {
    diferenciaCarga,
    diferenciaCierre,
    premiosDetalle,
    totalPremiosDiferencia,
    hasPrizeDiscrepancy,
    estado: hasUnitDiscrepancy || hasPrizeDiscrepancy ? "con_diferencia" : "cuadrado",
    alertas,
  };
}
