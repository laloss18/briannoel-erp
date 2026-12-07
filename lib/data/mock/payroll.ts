import {
  buildPayrollIncentiveBreakdown,
  calculatePayrollPeriodTotals,
  calculatePeriodBppRate,
  calculateStaffSettlement,
  countWorkedDaysInRange,
  generatePayrollPeriodCode,
  resolvePaymentCollectorId,
} from "@/lib/domain/payroll";
import { toDateOnly } from "@/lib/utils/date";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  CashFlowMovement,
  Order,
  Payment,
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

function buildStaffIndexes(ctx: MockStateContext) {
  const ordersByProfile = new Map<string, Order[]>();
  const paymentsByProfile = new Map<string, Payment[]>();
  const advancesByProfile = new Map<string, PayrollAdvance[]>();

  const pushToMap = <T>(map: Map<string, T[]>, key: string | null | undefined, item: T) => {
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  };

  for (const o of ctx.pedidos) {
    if (o.deleted_at) continue;
    pushToMap(ordersByProfile, o.promotor_id, o);
    if (o.supervisor_id && o.supervisor_id !== o.promotor_id) {
      pushToMap(ordersByProfile, o.supervisor_id, o);
    }
  }

  for (const p of ctx.cobros) {
    if (p.deleted_at) continue;
    const collectorId = resolvePaymentCollectorId(p);
    pushToMap(paymentsByProfile, collectorId, p);
  }

  for (const a of ctx.payrollAdelantos) {
    if (a.estado === "aprobado") {
      pushToMap(advancesByProfile, a.colaborador_id, a);
    }
  }

  return { ordersByProfile, paymentsByProfile, advancesByProfile };
}

function computeDetailsForPeriod(
  ctx: MockStateContext,
  periodId: string,
  startDate: string,
  endDate: string,
  exchangeRate: number,
  ts: string,
  existingByProfile?: Map<string, PayrollDetail>,
  allowedProfileIds?: Set<string>,
): PayrollDetail[] {
  const { ordersByProfile, paymentsByProfile, advancesByProfile } = buildStaffIndexes(ctx);
  const periodBpp = calculatePeriodBppRate(ctx.pedidos, ctx.cobros, startDate, endDate);
  const details: PayrollDetail[] = [];

  for (const prof of ctx.profiles) {
    if (allowedProfileIds && !allowedProfileIds.has(prof.id)) continue;
    const config = prof.compensation;
    if (!config) continue;

    const profOrders = ordersByProfile.get(prof.id) ?? [];
    const profPayments = paymentsByProfile.get(prof.id) ?? [];
    const profAdvances = advancesByProfile.get(prof.id) ?? [];

    const workedDays = countWorkedDaysInRange(
      profOrders,
      profPayments,
      prof.id,
      startDate,
      endDate,
    );

    const { salesCommissionUsd, collectionsCommissionUsd, lines } = buildPayrollIncentiveBreakdown({
      allOrders: ctx.pedidos,
      allPayments: ctx.cobros,
      profile: prof,
      config,
      periodBpp,
      workedDays,
      startDate,
      endDate,
    });

    const totalRemainingDebt = roundCurrency(
      profAdvances.reduce((sum, a) => {
        const rem = a.saldo_restante_usd ?? a.monto_usd;
        return sum + Math.max(0, rem);
      }, 0),
    );

    const existing = existingByProfile?.get(prof.id);
    const effectiveAdvanceTarget =
      existing?.adelantos_override_usd != null
        ? roundCurrency(Math.min(Math.max(0, existing.adelantos_override_usd), totalRemainingDebt))
        : totalRemainingDebt;

    const settlement = calculateStaffSettlement({
      profile: prof,
      config,
      salesCommissionUsd,
      collectionsCommissionUsd,
      bonosUsd: existing?.bonos_usd ?? 0,
      deduccionesUsd: existing?.deducciones_usd ?? 0,
      pendingAdvancesUsd: effectiveAdvanceTarget,
      exchangeRate,
      targetCurrency: "USD",
    });

    details.push({
      id: existing?.id ?? generateUuid(),
      nomina_periodo_id: periodId,
      colaborador_id: prof.id,
      rol: prof.role,
      salario_base_usd: settlement.baseSalaryUsd,
      comisiones_ventas_usd: settlement.salesCommissionUsd,
      comisiones_cobranza_usd: settlement.collectionsCommissionUsd,
      bonos_usd: settlement.bonosUsd,
      adelantos_usd: settlement.appliedAdvancesUsd,
      adelantos_override_usd: existing?.adelantos_override_usd ?? null,
      deducciones_usd: settlement.deduccionesUsd,
      neto_pagar_usd: settlement.netPayUsd,
      desglose_incentivos: lines.length > 0 ? lines : undefined,
      moneda_pago: existing?.moneda_pago ?? "USD",
      tasa_pago: exchangeRate,
      estado: existing?.estado ?? "pendiente",
      caja_origen_id: existing?.caja_origen_id ?? null,
      flujo_caja_movimiento_id: existing?.flujo_caja_movimiento_id ?? null,
      created_at: existing?.created_at ?? ts,
      updated_at: ts,
    });
  }

  return details;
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

  const allowedIds =
    Array.isArray(input.colaborador_ids) && input.colaborador_ids.length > 0
      ? new Set(input.colaborador_ids)
      : undefined;

  const newDetails = computeDetailsForPeriod(
    ctx,
    periodId,
    input.fecha_inicio,
    input.fecha_fin,
    exchangeRate,
    ts,
    undefined,
    allowedIds,
  );

  const totals = calculatePayrollPeriodTotals(newDetails);

  const newPeriod: PayrollPeriod = {
    id: periodId,
    codigo,
    fecha_inicio: input.fecha_inicio,
    fecha_fin: input.fecha_fin,
    tipo_periodo: input.tipo_periodo,
    estado: "borrador",
    colaborador_ids: allowedIds ? Array.from(allowedIds) : null,
    total_base_usd: totals.total_base_usd,
    total_comisiones_usd: totals.total_comisiones_usd,
    total_adelantos_usd: totals.total_adelantos_usd,
    total_pagar_usd: totals.total_pagar_usd,
    monto_pagado_usd: 0,
    pagos_parciales: [],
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

export async function recalculatePayrollPeriodInState(
  ctx: MockStateContext,
  periodId: string,
): Promise<{ period: PayrollPeriod; details: PayrollDetail[] }> {
  const idx = ctx.payrollPeriodos.findIndex((p) => p.id === periodId);
  if (idx === -1) throw new Error(`Período de nómina ${periodId} no encontrado`);

  const period = ctx.payrollPeriodos[idx];
  if (period.estado !== "borrador" || (period.monto_pagado_usd ?? 0) > 0) {
    throw new Error("Solo se pueden recalcular períodos en estado borrador sin abonos.");
  }

  const ts = new Date().toISOString();
  const tasaObj = await getTasaActualFromState();
  const exchangeRate = tasaObj?.tasa || 40.0;

  const existingDetails = ctx.payrollDetalles.filter((d) => d.nomina_periodo_id === periodId);
  const existingByProfile = new Map(existingDetails.map((d) => [d.colaborador_id, d]));

  const allowedIds =
    Array.isArray(period.colaborador_ids) && period.colaborador_ids.length > 0
      ? new Set(period.colaborador_ids)
      : undefined;

  const updatedDetails = computeDetailsForPeriod(
    ctx,
    periodId,
    period.fecha_inicio,
    period.fecha_fin,
    exchangeRate,
    ts,
    existingByProfile,
    allowedIds,
  );

  // Replace details for this period in place
  ctx.payrollDetalles = ctx.payrollDetalles.filter((d) => d.nomina_periodo_id !== periodId);
  ctx.payrollDetalles.push(...updatedDetails);

  const totals = calculatePayrollPeriodTotals(updatedDetails);
  const updatedPeriod: PayrollPeriod = {
    ...period,
    total_base_usd: totals.total_base_usd,
    total_comisiones_usd: totals.total_comisiones_usd,
    total_adelantos_usd: totals.total_adelantos_usd,
    total_pagar_usd: totals.total_pagar_usd,
    updated_at: ts,
    version: period.version + 1,
  };
  ctx.payrollPeriodos[idx] = updatedPeriod;

  return {
    period: { ...updatedPeriod },
    details: updatedDetails.map((d) => ({ ...d })),
  };
}

export async function updatePayrollPeriodInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<PayrollPeriod>,
): Promise<PayrollPeriod> {
  const idx = ctx.payrollPeriodos.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error(`Período de nómina ${id} no encontrado`);

  const current = ctx.payrollPeriodos[idx];
  if ((current.monto_pagado_usd ?? 0) > 0 && patch.estado === "borrador") {
    throw new Error("No se puede devolver a borrador una nómina con abonos registrados.");
  }

  const ts = new Date().toISOString();
  const updated = {
    ...current,
    ...patch,
    updated_at: ts,
    version: current.version + 1,
  };
  ctx.payrollPeriodos[idx] = updated;
  return { ...updated };
}

export interface DeletePayrollPeriodResult {
  deletedDetailIds: string[];
  revertedMovementIds: string[];
  revertedAccountIds: string[];
  restoredAdvances: PayrollAdvance[];
}

export async function deletePayrollPeriodInState(
  ctx: MockStateContext,
  id: string,
): Promise<DeletePayrollPeriodResult> {
  const idx = ctx.payrollPeriodos.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error(`Período de nómina ${id} no encontrado`);

  const period = ctx.payrollPeriodos[idx];
  const ts = new Date().toISOString();
  const periodDetails = ctx.payrollDetalles.filter((d) => d.nomina_periodo_id === id);
  const deletedDetailIds = periodDetails.map((d) => d.id);

  const revertedMovementIds: string[] = [];
  const revertedAccountIds = new Set<string>();
  const restoredAdvances: PayrollAdvance[] = [];

  if (period.estado === "pagada" || (period.pagos_parciales?.length ?? 0) > 0) {
    const movIds = new Set<string>();
    for (const pp of period.pagos_parciales ?? []) {
      if (pp.movimiento_id) movIds.add(pp.movimiento_id);
    }
    for (const d of periodDetails) {
      if (d.flujo_caja_movimiento_id) movIds.add(d.flujo_caja_movimiento_id);
    }
    for (const m of ctx.flujoCaja) {
      if (m.referencia?.startsWith(`NOM-${period.codigo}`) && m.categoria === "nomina") {
        movIds.add(m.id);
      }
    }

    for (const movId of movIds) {
      const mIdx = ctx.flujoCaja.findIndex((m) => m.id === movId);
      if (mIdx === -1) continue;
      const mov = ctx.flujoCaja[mIdx];
      revertedAccountIds.add(mov.caja_cuenta_id);
      ctx.flujoCaja.splice(mIdx, 1);
      revertedMovementIds.push(movId);
    }

    for (const adv of ctx.payrollAdelantos) {
      const matchingDiscounts = (adv.descuentos ?? []).filter((d) => d.nomina_periodo_id === id);
      if (matchingDiscounts.length > 0) {
        const restoreSum = roundCurrency(
          matchingDiscounts.reduce((sum, d) => sum + d.monto_usd, 0),
        );
        adv.descuentos = (adv.descuentos ?? []).filter((d) => d.nomina_periodo_id !== id);
        adv.saldo_restante_usd = roundCurrency(
          Math.min(adv.monto_usd, (adv.saldo_restante_usd ?? 0) + restoreSum),
        );
        if (adv.saldo_restante_usd > 0) {
          adv.estado = "aprobado";
          if (adv.nomina_periodo_id === id) adv.nomina_periodo_id = null;
        }
        adv.updated_at = ts;
        restoredAdvances.push({ ...adv });
      } else if (adv.nomina_periodo_id === id && adv.estado === "descontado") {
        adv.estado = "aprobado";
        adv.nomina_periodo_id = null;
        adv.saldo_restante_usd = adv.monto_usd;
        adv.updated_at = ts;
        restoredAdvances.push({ ...adv });
      }
    }
  }

  ctx.payrollDetalles = ctx.payrollDetalles.filter((d) => d.nomina_periodo_id !== id);
  ctx.payrollPeriodos.splice(idx, 1);

  return {
    deletedDetailIds,
    revertedMovementIds,
    revertedAccountIds: Array.from(revertedAccountIds),
    restoredAdvances,
  };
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
  const parentPeriod = ctx.payrollPeriodos.find((p) => p.id === current.nomina_periodo_id);
  if (
    parentPeriod &&
    (parentPeriod.estado !== "borrador" || (parentPeriod.monto_pagado_usd ?? 0) > 0)
  ) {
    throw new Error("Solo se pueden editar montos de nóminas en borrador sin abonos.");
  }

  const ts = new Date().toISOString();

  const merged = { ...current, ...patch, updated_at: ts };
  if (patch.adelantos_usd !== undefined || patch.adelantos_override_usd !== undefined) {
    const approvedRemainingDebt = roundCurrency(
      ctx.payrollAdelantos
        .filter((a) => a.colaborador_id === current.colaborador_id && a.estado === "aprobado")
        .reduce((sum, a) => sum + Math.max(0, a.saldo_restante_usd ?? a.monto_usd), 0),
    );
    if (patch.adelantos_usd !== undefined) {
      merged.adelantos_usd = roundCurrency(
        Math.min(Math.max(0, merged.adelantos_usd), approvedRemainingDebt),
      );
    }
    if (patch.adelantos_override_usd !== undefined && merged.adelantos_override_usd != null) {
      merged.adelantos_override_usd = roundCurrency(
        Math.min(Math.max(0, merged.adelantos_override_usd), approvedRemainingDebt),
      );
    }
  }
  if (
    patch.comisiones_ventas_usd !== undefined ||
    patch.comisiones_cobranza_usd !== undefined
  ) {
    merged.desglose_incentivos = undefined;
  }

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

async function recordAdvanceOutflow(
  ctx: MockStateContext,
  advance: PayrollAdvance,
  ts: string,
): Promise<void> {
  if (advance.monto_usd <= 0) return;

  const targetAccount =
    (advance.caja_origen_id
      ? ctx.cajas.find((c) => c.id === advance.caja_origen_id && c.activo)
      : undefined) ||
    ctx.cajas.find((c) => c.activo && c.es_predeterminada) ||
    ctx.cajas.find((c) => c.activo);

  if (!targetAccount) {
    throw new Error("No hay ninguna caja o cuenta activa para debitar el anticipo.");
  }

  const tasaObj = await getTasaActualFromState();
  const rate = tasaObj?.tasa || ctx.tasaActual("USD");
  const prof = ctx.profiles.find((p) => p.id === advance.colaborador_id);
  const staffName = prof?.name ?? "Colaborador";
  const isVes = targetAccount.moneda === "VES";
  const montoMoneda = isVes
    ? roundCurrency(advance.monto_usd * rate)
    : advance.monto_usd;

  const mov: CashFlowMovement = {
    id: generateUuid(),
    caja_cuenta_id: targetAccount.id,
    caja_destino_id: null,
    tipo: "egreso",
    categoria: "nomina",
    monto: montoMoneda,
    moneda: targetAccount.moneda,
    monto_usd: advance.monto_usd,
    tasa_aplicada: rate,
    referencia: `ANT-${advance.id.slice(0, 6).toUpperCase()}`,
    comprobante_url: null,
    estado: "aprobado",
    registrado_por: advance.aprobado_por || advance.colaborador_id,
    aprobado_por: advance.aprobado_por || null,
    fecha: ts,
    notas: `Anticipo de nómina para ${staffName}: ${advance.motivo}`,
    created_at: ts,
    updated_at: ts,
  };
  ctx.flujoCaja.unshift(mov);
  advance.caja_origen_id = targetAccount.id;
  advance.flujo_caja_movimiento_id = mov.id;
}

export async function createPayrollAdvanceInState(
  ctx: MockStateContext,
  input: CreatePayrollAdvanceInput,
): Promise<PayrollAdvance> {
  const ts = new Date().toISOString();
  const amountUsd = roundCurrency(input.monto_usd);
  const cuota =
    input.cuota_por_nomina_usd != null && input.cuota_por_nomina_usd > 0
      ? roundCurrency(Math.min(input.cuota_por_nomina_usd, amountUsd))
      : null;

  const newAdvance: PayrollAdvance = {
    id: generateUuid(),
    colaborador_id: input.colaborador_id,
    monto_usd: amountUsd,
    fecha_solicitud: input.fecha_solicitud || toDateOnly(ts),
    motivo: input.motivo,
    estado: input.aprobado_por ? "aprobado" : "pendiente",
    aprobado_por: input.aprobado_por || null,
    caja_origen_id: input.caja_origen_id || null,
    flujo_caja_movimiento_id: null,
    nomina_periodo_id: null,
    saldo_restante_usd: amountUsd,
    cuota_por_nomina_usd: cuota,
    descuentos: [],
    created_at: ts,
    updated_at: ts,
  };

  if (newAdvance.estado === "aprobado" && newAdvance.monto_usd > 0) {
    await recordAdvanceOutflow(ctx, newAdvance, ts);
  }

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

  const prev = ctx.payrollAdelantos[idx];
  const ts = new Date().toISOString();

  if (prev.estado === "descontado") {
    throw new Error("No se puede editar un anticipo que ya fue descontado en su totalidad.");
  }
  if (prev.estado === "rechazado") {
    throw new Error("No se puede editar un anticipo rechazado.");
  }

  const isUnapproved = prev.estado === "pendiente";
  const prevRemaining = isUnapproved ? prev.monto_usd : (prev.saldo_restante_usd ?? prev.monto_usd);
  const alreadyDiscounted = isUnapproved
    ? 0
    : roundCurrency(Math.max(0, prev.monto_usd - prevRemaining));

  const nextMontoUsd =
    patch.monto_usd != null ? roundCurrency(patch.monto_usd) : prev.monto_usd;
  if (nextMontoUsd <= 0) {
    throw new Error("El monto del anticipo debe ser mayor a $0.00.");
  }
  if (nextMontoUsd < alreadyDiscounted - 0.009) {
    throw new Error(
      `El monto no puede ser menor a lo ya descontado ($${alreadyDiscounted.toFixed(2)}).`,
    );
  }

  const nextCuota =
    patch.cuota_por_nomina_usd !== undefined
      ? patch.cuota_por_nomina_usd != null && patch.cuota_por_nomina_usd > 0
        ? roundCurrency(Math.min(patch.cuota_por_nomina_usd, nextMontoUsd))
        : null
      : prev.cuota_por_nomina_usd ?? null;

  const updated: PayrollAdvance = {
    ...prev,
    ...patch,
    monto_usd: nextMontoUsd,
    cuota_por_nomina_usd: nextCuota,
    saldo_restante_usd:
      isUnapproved
        ? nextMontoUsd
        : patch.monto_usd != null
          ? roundCurrency(Math.max(0, nextMontoUsd - alreadyDiscounted))
          : prevRemaining,
    updated_at: ts,
  };

  if (updated.estado === "aprobado" && (updated.saldo_restante_usd ?? 0) <= 0.009 && alreadyDiscounted > 0) {
    updated.saldo_restante_usd = 0;
    updated.estado = "descontado";
  }

  // Case 1: Transition from pendiente -> aprobado (record new outflow)
  if (prev.estado !== "aprobado" && updated.estado === "aprobado" && updated.monto_usd > 0) {
    await recordAdvanceOutflow(ctx, updated, ts);
  } else if (prev.estado === "aprobado" && updated.estado === "aprobado") {
    // Case 2: Editing an already-approved advance -> adjust linked cash movement & account balance if amount/account/reason changed
    const amountChanged = Math.abs(updated.monto_usd - prev.monto_usd) >= 0.01;
    const accountChanged = Boolean(
      patch.caja_origen_id && patch.caja_origen_id !== prev.caja_origen_id,
    );
    const reasonChanged = patch.motivo !== undefined && patch.motivo !== prev.motivo;

    if (amountChanged || accountChanged || reasonChanged) {
      const refCode = `ANT-${prev.id.slice(0, 6).toUpperCase()}`;
      const mov =
        (prev.flujo_caja_movimiento_id
          ? ctx.flujoCaja.find((m) => m.id === prev.flujo_caja_movimiento_id)
          : undefined) ||
        ctx.flujoCaja.find((m) => m.referencia === refCode && m.categoria === "nomina");

      const tasaObj = await getTasaActualFromState();
      const rate = tasaObj?.tasa || 40.0;

      if (mov) {
        const oldCaja = ctx.cajas.find((c) => c.id === mov.caja_cuenta_id);
        const newCaja =
          (updated.caja_origen_id
            ? ctx.cajas.find((c) => c.id === updated.caja_origen_id && c.activo)
            : undefined) ||
          oldCaja ||
          ctx.cajas.find((c) => c.activo && c.es_predeterminada) ||
          ctx.cajas.find((c) => c.activo);

        if (!newCaja) {
          throw new Error("No hay ninguna caja o cuenta activa para reajustar el anticipo.");
        }

        if (amountChanged || accountChanged) {
          const isVes = newCaja.moneda === "VES";
          mov.caja_cuenta_id = newCaja.id;
          mov.moneda = newCaja.moneda;
          mov.monto_usd = updated.monto_usd;
          mov.monto = isVes ? roundCurrency(updated.monto_usd * rate) : updated.monto_usd;
          mov.tasa_aplicada = rate;
          updated.caja_origen_id = newCaja.id;
        }

        const prof = ctx.profiles.find((p) => p.id === updated.colaborador_id);
        const staffName = prof?.name ?? "Colaborador";
        mov.notas = `Anticipo de nómina para ${staffName}: ${updated.motivo}`;
        mov.updated_at = ts;
        updated.flujo_caja_movimiento_id = mov.id;
      }
    }
  }

  ctx.payrollAdelantos[idx] = updated;
  return { ...updated };
}

export async function deletePayrollAdvanceInState(
  ctx: MockStateContext,
  id: string,
): Promise<void> {
  const idx = ctx.payrollAdelantos.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error(`Anticipo ${id} no encontrado`);

  const target = ctx.payrollAdelantos[idx];
  if (target.estado !== "pendiente" && target.estado !== "rechazado") {
    throw new Error("Solo se pueden eliminar anticipos pendientes o rechazados.");
  }

  ctx.payrollAdelantos.splice(idx, 1);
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

  const period = ctx.payrollPeriodos[pIdx];
  if (period.estado !== "aprobada") {
    throw new Error("Solo se pueden pagar períodos de nómina en estado aprobada.");
  }

  const details = ctx.payrollDetalles.filter((d) => d.nomina_periodo_id === input.periodId);
  if (details.length === 0) {
    throw new Error("El período no tiene colaboradores configurados para liquidar.");
  }

  const ts = new Date().toISOString();
  const generatedMovements: CashFlowMovement[] = [];
  const alreadyPaidUsd = roundCurrency(period.monto_pagado_usd ?? 0);
  const remainingUsd = roundCurrency(Math.max(0, period.total_pagar_usd - alreadyPaidUsd));

  const payAmountUsd =
    remainingUsd <= 0
      ? 0
      : input.montoUsd != null
        ? roundCurrency(Math.min(input.montoUsd, remainingUsd))
        : remainingUsd;

  if (remainingUsd > 0 && payAmountUsd <= 0) {
    throw new Error("El monto del abono debe ser mayor a $0.00.");
  }

  const payAmountMoneda =
    input.moneda === "VES" ? roundCurrency(payAmountUsd * input.tasa) : payAmountUsd;

  let latestMovId: string | null = null;
  const existingPartialPayments = [...(period.pagos_parciales ?? [])];

  if (payAmountUsd > 0) {
    const caja = ctx.cajas.find((c) => c.id === input.cajaOrigenId && c.activo);
    if (!caja) throw new Error(`Caja pagadora ${input.cajaOrigenId} no encontrada o inactiva`);

    latestMovId = generateUuid();
    const isPartial = payAmountUsd < remainingUsd - 0.01 || alreadyPaidUsd > 0;
    const partialNo = existingPartialPayments.length + 1;
    const mov: CashFlowMovement = {
      id: latestMovId,
      caja_cuenta_id: input.cajaOrigenId,
      caja_destino_id: null,
      tipo: "egreso",
      categoria: "nomina",
      monto: payAmountMoneda,
      moneda: input.moneda,
      monto_usd: payAmountUsd,
      tasa_aplicada: input.tasa,
      referencia: isPartial ? `NOM-${period.codigo}-P${partialNo}` : `NOM-${period.codigo}`,
      comprobante_url: null,
      estado: "aprobado",
      registrado_por: input.operadorId,
      aprobado_por: input.operadorId,
      fecha: ts,
      notas: isPartial
        ? `Abono #${partialNo} nómina ${period.codigo} (${details.length} colab.)`
        : `Pago nómina ${period.codigo} · ${details.length} colaboradores`,
      created_at: ts,
      updated_at: ts,
    };

    ctx.flujoCaja.unshift(mov);
    generatedMovements.push(mov);

    existingPartialPayments.push({
      id: generateUuid(),
      caja_cuenta_id: caja.id,
      caja_nombre: caja.nombre,
      monto_usd: payAmountUsd,
      monto: payAmountMoneda,
      moneda: input.moneda,
      tasa: input.tasa,
      fecha: ts,
      movimiento_id: latestMovId,
    });
  }

  const nextPaidUsd = roundCurrency(alreadyPaidUsd + payAmountUsd);
  const isFullySettled = nextPaidUsd >= period.total_pagar_usd - 0.01;

  period.monto_pagado_usd = isFullySettled ? period.total_pagar_usd : nextPaidUsd;
  period.pagos_parciales = existingPartialPayments;
  period.updated_at = ts;
  period.version += 1;

  if (isFullySettled) {
    for (const d of details) {
      d.estado = "pagado";
      d.updated_at = ts;
      if (d.neto_pagar_usd <= 0) continue;

      d.caja_origen_id = input.cajaOrigenId;
      d.moneda_pago = input.moneda;
      d.tasa_pago = input.tasa;
      d.flujo_caja_movimiento_id = latestMovId;
      if (input.moneda === "VES") {
        d.neto_pagar_ves = roundCurrency(d.neto_pagar_usd * input.tasa);
      }
    }

    for (const d of details) {
      if (d.adelantos_usd > 0) {
        const advs = ctx.payrollAdelantos.filter(
          (a) => a.colaborador_id === d.colaborador_id && a.estado === "aprobado",
        );
        let remainingToDiscount = d.adelantos_usd;
        for (const adv of advs) {
          const debt = adv.saldo_restante_usd ?? adv.monto_usd;
          const applied = Math.min(remainingToDiscount, debt);
          if (applied <= 0) continue;

          adv.descuentos = [
            ...(adv.descuentos ?? []),
            { nomina_periodo_id: period.id, monto_usd: roundCurrency(applied), fecha: ts },
          ];
          const nextRemaining = roundCurrency(Math.max(0, debt - applied));
          adv.saldo_restante_usd = nextRemaining;
          adv.updated_at = ts;
          if (nextRemaining <= 0.009) {
            adv.saldo_restante_usd = 0;
            adv.estado = "descontado";
            adv.nomina_periodo_id = period.id;
          }
          remainingToDiscount = roundCurrency(remainingToDiscount - applied);
          if (remainingToDiscount <= 0.009) break;
        }
      }
    }

    period.estado = "pagada";
    period.pagada_en = ts;
  }

  return { period: { ...period }, movements: generatedMovements };
}

export async function updateProfileCompensationInState(
  ctx: MockStateContext,
  profileId: string,
  config: ProfileCompensationConfig | null,
): Promise<Profile> {
  const prof = ctx.profiles.find((p) => p.id === profileId);
  if (!prof) throw new Error(`Perfil ${profileId} no encontrado`);

  prof.compensation = config ? { ...config } : undefined;
  prof.updated_at = new Date().toISOString();
  return { ...prof };
}
