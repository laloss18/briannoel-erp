import {
  calculateCollectionsCommission,
  calculatePayrollPeriodTotals,
  calculateSalesCommission,
  calculateStaffSettlement,
  generatePayrollPeriodCode,
} from "@/lib/domain/payroll";
import { toDateOnly } from "@/lib/utils/date";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  CashFlowMovement,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  Profile,
  ProfileCompensationConfig,
} from "@/types";
import { roundCurrency } from "@/types";
import type {
  CreatePayrollAdvanceInput,
  CreatePayrollPeriodInput,
  DisbursePayrollInput,
} from "../provider";
import { getTasaActualFromState } from "./config";
import { type MockStateContext } from "./state";

export async function listPayrollPeriodsInState(ctx: MockStateContext): Promise<PayrollPeriod[]> {
  return ctx.payrollPeriodos
    .map((p) => ({ ...p }))
    .sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
}

export async function getPayrollPeriodInState(
  ctx: MockStateContext,
  id: string,
): Promise<PayrollPeriod | null> {
  const period = ctx.payrollPeriodos.find((p) => p.id === id);
  return period ? { ...period } : null;
}

export async function createPayrollPeriodInState(
  ctx: MockStateContext,
  input: CreatePayrollPeriodInput,
): Promise<PayrollPeriod> {
  const periodId = generateUuid();
  const ts = new Date().toISOString();
  const codigo = generatePayrollPeriodCode(input.tipo_periodo, input.fecha_fin);

  const tasaObj = await getTasaActualFromState();
  const exchangeRate = tasaObj?.tasa || 40.0;

  const newDetails: PayrollDetail[] = [];

  for (const prof of ctx.profiles) {
    const config = prof.compensation;
    if (!config) continue;

    const salesComm = calculateSalesCommission(
      ctx.pedidos,
      prof.id,
      config,
      input.fecha_inicio,
      input.fecha_fin,
    );

    const collComm = calculateCollectionsCommission(ctx.cobros, prof.id, config, {
      startDate: input.fecha_inicio,
      endDate: input.fecha_fin,
    });

    const approvedAdvances = ctx.payrollAdelantos.filter(
      (a) => a.colaborador_id === prof.id && a.estado === "aprobado",
    );
    const totalAdvanceDebt = approvedAdvances.reduce(
      (sum, a) => sum + (a.saldo_restante_usd ?? a.monto_usd),
      0,
    );

    const settlement = calculateStaffSettlement({
      profile: prof,
      config,
      salesCommissionUsd: salesComm,
      collectionsCommissionUsd: collComm,
      pendingAdvancesUsd: totalAdvanceDebt,
      exchangeRate,
      targetCurrency: "USD",
    });

    const detail: PayrollDetail = {
      id: generateUuid(),
      nomina_periodo_id: periodId,
      colaborador_id: prof.id,
      rol: prof.role,
      salario_base_usd: settlement.baseSalaryUsd,
      comisiones_ventas_usd: settlement.salesCommissionUsd,
      comisiones_cobranza_usd: settlement.collectionsCommissionUsd,
      bonos_usd: settlement.bonosUsd,
      adelantos_usd: settlement.appliedAdvancesUsd,
      deducciones_usd: settlement.deduccionesUsd,
      neto_pagar_usd: settlement.netPayUsd,
      moneda_pago: "USD",
      tasa_pago: exchangeRate,
      estado: "pendiente",
      caja_origen_id: null,
      flujo_caja_movimiento_id: null,
      created_at: ts,
      updated_at: ts,
    };

    newDetails.push(detail);
  }

  const totals = calculatePayrollPeriodTotals(newDetails);

  const newPeriod: PayrollPeriod = {
    id: periodId,
    codigo,
    fecha_inicio: input.fecha_inicio,
    fecha_fin: input.fecha_fin,
    tipo_periodo: input.tipo_periodo,
    estado: "borrador",
    total_base_usd: totals.total_base_usd,
    total_comisiones_usd: totals.total_comisiones_usd,
    total_adelantos_usd: totals.total_adelantos_usd,
    total_pagar_usd: totals.total_pagar_usd,
    creada_por: input.creada_por,
    aprobada_por: null,
    pagada_en: null,
    notas: input.notas ?? null,
    created_at: ts,
    updated_at: ts,
    version: 1,
  };

  ctx.payrollPeriodos.unshift(newPeriod);
  ctx.payrollDetalles.push(...newDetails);

  return { ...newPeriod };
}

export async function updatePayrollPeriodInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<PayrollPeriod>,
): Promise<PayrollPeriod> {
  const idx = ctx.payrollPeriodos.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error(`Período de nómina ${id} no encontrado`);

  const ts = new Date().toISOString();
  const updated = {
    ...ctx.payrollPeriodos[idx],
    ...patch,
    updated_at: ts,
    version: ctx.payrollPeriodos[idx].version + 1,
  };
  ctx.payrollPeriodos[idx] = updated;
  return { ...updated };
}

export async function listPayrollDetailsInState(
  ctx: MockStateContext,
  periodId?: string,
): Promise<PayrollDetail[]> {
  let list = ctx.payrollDetalles;
  if (periodId) {
    list = list.filter((d) => d.nomina_periodo_id === periodId);
  }
  return list.map((d) => ({ ...d }));
}

export async function updatePayrollDetailInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<PayrollDetail>,
): Promise<PayrollDetail> {
  const idx = ctx.payrollDetalles.findIndex((d) => d.id === id);
  if (idx === -1) throw new Error(`Detalle de nómina ${id} no encontrado`);

  const current = ctx.payrollDetalles[idx];
  const ts = new Date().toISOString();

  const merged = { ...current, ...patch, updated_at: ts };

  const gross =
    merged.salario_base_usd +
    merged.comisiones_ventas_usd +
    merged.comisiones_cobranza_usd +
    merged.bonos_usd;
  const deductions = merged.adelantos_usd + merged.deducciones_usd;
  merged.neto_pagar_usd = Math.max(0, roundCurrency(gross - deductions));

  if (merged.moneda_pago === "VES" && merged.tasa_pago > 0) {
    merged.neto_pagar_ves = roundCurrency(merged.neto_pagar_usd * merged.tasa_pago);
  }

  ctx.payrollDetalles[idx] = merged;

  const periodDetails = ctx.payrollDetalles.filter(
    (d) => d.nomina_periodo_id === merged.nomina_periodo_id,
  );
  const totals = calculatePayrollPeriodTotals(periodDetails);

  const pIdx = ctx.payrollPeriodos.findIndex((p) => p.id === merged.nomina_periodo_id);
  if (pIdx !== -1) {
    ctx.payrollPeriodos[pIdx] = {
      ...ctx.payrollPeriodos[pIdx],
      ...totals,
      updated_at: ts,
    };
  }

  return { ...merged };
}

export async function listPayrollAdvancesInState(
  ctx: MockStateContext,
  collaboratorId?: string,
): Promise<PayrollAdvance[]> {
  let list = ctx.payrollAdelantos;
  if (collaboratorId) {
    list = list.filter((a) => a.colaborador_id === collaboratorId);
  }
  return list
    .map((a) => ({ ...a }))
    .sort((a, b) => b.fecha_solicitud.localeCompare(a.fecha_solicitud));
}

export async function createPayrollAdvanceInState(
  ctx: MockStateContext,
  input: CreatePayrollAdvanceInput,
): Promise<PayrollAdvance> {
  const ts = new Date().toISOString();
  const newAdvance: PayrollAdvance = {
    id: generateUuid(),
    colaborador_id: input.colaborador_id,
    monto_usd: roundCurrency(input.monto_usd),
    fecha_solicitud: input.fecha_solicitud || toDateOnly(ts),
    motivo: input.motivo,
    estado: input.aprobado_por ? "aprobado" : "pendiente",
    aprobado_por: input.aprobado_por || null,
    caja_origen_id: input.caja_origen_id || null,
    nomina_periodo_id: null,
    saldo_restante_usd: 0,
    created_at: ts,
    updated_at: ts,
  };

  ctx.payrollAdelantos.unshift(newAdvance);
  return { ...newAdvance };
}

export async function updatePayrollAdvanceInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<PayrollAdvance>,
): Promise<PayrollAdvance> {
  const idx = ctx.payrollAdelantos.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error(`Adelanto ${id} no encontrado`);

  const ts = new Date().toISOString();
  const updated = { ...ctx.payrollAdelantos[idx], ...patch, updated_at: ts };
  ctx.payrollAdelantos[idx] = updated;
  return { ...updated };
}

export async function disbursePayrollInState(
  ctx: MockStateContext,
  input: DisbursePayrollInput,
): Promise<{
  period: PayrollPeriod;
  movements: CashFlowMovement[];
}> {
  const pIdx = ctx.payrollPeriodos.findIndex((p) => p.id === input.periodId);
  if (pIdx === -1) throw new Error(`Período ${input.periodId} no encontrado`);

  const caja = ctx.cajas.find((c) => c.id === input.cajaOrigenId);
  if (!caja) throw new Error(`Caja pagadora ${input.cajaOrigenId} no encontrada`);

  const ts = new Date().toISOString();
  const period = ctx.payrollPeriodos[pIdx];
  const details = ctx.payrollDetalles.filter((d) => d.nomina_periodo_id === input.periodId);

  const generatedMovements: CashFlowMovement[] = [];

  let totalDisbursedUsd = 0;
  let totalDisbursedVes = 0;

  for (const d of details) {
    if (d.neto_pagar_usd <= 0) {
      d.estado = "pagado";
      d.updated_at = ts;
      continue;
    }

    const prof = ctx.profiles.find((p) => p.id === d.colaborador_id);
    const name = prof ? prof.name : "Personal";

    const montoMoneda =
      input.moneda === "VES" ? roundCurrency(d.neto_pagar_usd * input.tasa) : d.neto_pagar_usd;

    const movId = generateUuid();
    const mov: CashFlowMovement = {
      id: movId,
      caja_cuenta_id: input.cajaOrigenId,
      caja_destino_id: null,
      tipo: "egreso",
      categoria: "nomina",
      monto: montoMoneda,
      moneda: input.moneda,
      monto_usd: d.neto_pagar_usd,
      tasa_aplicada: input.tasa,
      referencia: `NOM-${period.codigo}-${name.replace(/\s+/g, "")}`,
      comprobante_url: null,
      estado: "aprobado",
      registrado_por: input.operadorId,
      aprobado_por: input.operadorId,
      fecha: ts,
      notas: `Pago de nómina período ${period.codigo} para ${name}`,
      created_at: ts,
      updated_at: ts,
    };

    ctx.flujoCaja.unshift(mov);
    generatedMovements.push(mov);

    d.estado = "pagado";
    d.caja_origen_id = input.cajaOrigenId;
    d.moneda_pago = input.moneda;
    d.tasa_pago = input.tasa;
    d.flujo_caja_movimiento_id = movId;
    if (input.moneda === "VES") {
      d.neto_pagar_ves = montoMoneda;
    }
    d.updated_at = ts;

    totalDisbursedUsd = roundCurrency(totalDisbursedUsd + d.neto_pagar_usd);
    if (input.moneda === "VES") {
      totalDisbursedVes = roundCurrency(totalDisbursedVes + montoMoneda);
    }
  }

  if (input.moneda === "VES") {
    caja.saldo_actual_ves = roundCurrency(caja.saldo_actual_ves - totalDisbursedVes);
    if (caja.moneda === "USD" || caja.tipo === "efectivo_usd") {
      caja.saldo_actual_usd = roundCurrency(caja.saldo_actual_usd - totalDisbursedUsd);
    }
  } else {
    caja.saldo_actual_usd = roundCurrency(caja.saldo_actual_usd - totalDisbursedUsd);
  }
  caja.updated_at = ts;

  for (const d of details) {
    if (d.adelantos_usd > 0) {
      const advs = ctx.payrollAdelantos.filter(
        (a) => a.colaborador_id === d.colaborador_id && a.estado === "aprobado",
      );
      let remainingToDiscount = d.adelantos_usd;
      for (const adv of advs) {
        const debt = adv.saldo_restante_usd ?? adv.monto_usd;
        if (remainingToDiscount >= debt) {
          adv.estado = "descontado";
          adv.nomina_periodo_id = period.id;
          adv.saldo_restante_usd = 0;
          adv.updated_at = ts;
          remainingToDiscount = roundCurrency(remainingToDiscount - debt);
        } else {
          adv.saldo_restante_usd = roundCurrency(debt - remainingToDiscount);
          adv.updated_at = ts;
          remainingToDiscount = 0;
        }
        if (remainingToDiscount <= 0) break;
      }
    }
  }

  period.estado = "pagada";
  period.pagada_en = ts;
  period.updated_at = ts;
  period.version += 1;

  return { period: { ...period }, movements: generatedMovements };
}

export async function updateProfileCompensationInState(
  ctx: MockStateContext,
  profileId: string,
  config: ProfileCompensationConfig,
): Promise<Profile> {
  const prof = ctx.profiles.find((p) => p.id === profileId);
  if (!prof) throw new Error(`Perfil ${profileId} no encontrado`);

  prof.compensation = { ...config };
  prof.updated_at = new Date().toISOString();
  return { ...prof };
}
