import type {
  CashFlowMovement,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
} from "@/types";
import {
  createPayrollAdvanceInState,
  createPayrollPeriodInState,
  deletePayrollAdvanceInState,
  deletePayrollPeriodInState,
  disbursePayrollInState,
  getPayrollPeriodInState,
  listPayrollAdvancesInState,
  listPayrollDetailsInState,
  listPayrollPeriodsInState,
  recalculatePayrollPeriodInState,
  updatePayrollAdvanceInState,
  updatePayrollDetailInState,
  updatePayrollPeriodInState,
} from "../mock/payroll";
import type {
  CreatePayrollAdvanceInput,
  CreatePayrollPeriodInput,
  DisbursePayrollInput,
} from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function listPayrollPeriodsOp(
  host: SupabaseProviderHost,
): Promise<PayrollPeriod[]> {
  await host.ensureInitialized();
  return listPayrollPeriodsInState(host);
}

export async function getPayrollPeriodOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<PayrollPeriod | null> {
  await host.ensureInitialized();
  return getPayrollPeriodInState(host, id);
}

export async function createPayrollPeriodOp(
  host: SupabaseProviderHost,
  input: CreatePayrollPeriodInput,
): Promise<PayrollPeriod> {
  await host.ensureInitialized();
  const period = await createPayrollPeriodInState(host, input);
  await host.persistAndEnqueue("nomina_periodo", "create", period, input, 1);

  for (const det of host.payrollDetalles.filter((d) => d.nomina_periodo_id === period.id)) {
    await host.persistAndEnqueue("nomina_detalle", "create", det, det, 1);
  }

  return period;
}

export async function recalculatePayrollPeriodOp(
  host: SupabaseProviderHost,
  periodId: string,
): Promise<{ period: PayrollPeriod; details: PayrollDetail[] }> {
  await host.ensureInitialized();
  const prevPeriodVersion =
    host.payrollPeriodos.find((p) => p.id === periodId)?.version ?? 1;
  const existingDetailMap = new Map(
    host.payrollDetalles
      .filter((d) => d.nomina_periodo_id === periodId)
      .map((d) => [d.id, (d as PayrollDetail & { version?: number }).version ?? 1]),
  );

  const res = await recalculatePayrollPeriodInState(host, periodId);
  await host.persistAndEnqueue(
    "nomina_periodo",
    "update",
    res.period,
    { periodId },
    prevPeriodVersion,
  );

  for (const det of res.details) {
    const existingVer = existingDetailMap.get(det.id);
    if (existingVer !== undefined) {
      await host.persistAndEnqueue("nomina_detalle", "update", det, det, existingVer);
    } else {
      await host.persistAndEnqueue("nomina_detalle", "create", det, det, 1);
    }
  }

  return res;
}

export async function updatePayrollPeriodOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<PayrollPeriod>,
): Promise<PayrollPeriod> {
  await host.ensureInitialized();
  const prevVersion = host.payrollPeriodos.find((p) => p.id === id)?.version ?? 1;
  const period = await updatePayrollPeriodInState(host, id, patch);
  await host.persistAndEnqueue("nomina_periodo", "update", period, patch, prevVersion);
  return period;
}

export async function deletePayrollPeriodOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<void> {
  await host.ensureInitialized();
  const prevVersion = host.payrollPeriodos.find((p) => p.id === id)?.version ?? 1;
  const result = await deletePayrollPeriodInState(host, id);

  await host.persistAndEnqueue(
    "nomina_periodo",
    "delete",
    { id, version: prevVersion },
    { id },
    prevVersion,
  );

  for (const detId of result.deletedDetailIds) {
    await host.persistAndEnqueue("nomina_detalle", "delete", { id: detId }, { id: detId }, 1);
  }
  for (const movId of result.revertedMovementIds) {
    await host.persistAndEnqueue("flujo_caja", "delete", { id: movId }, { id: movId }, 1);
  }
  for (const adv of result.restoredAdvances) {
    const ver = (adv as PayrollAdvance & { version?: number }).version ?? 1;
    await host.persistAndEnqueue("nomina_adelanto", "update", adv, adv, ver);
  }
}

export async function listPayrollDetailsOp(
  host: SupabaseProviderHost,
  periodId?: string,
): Promise<PayrollDetail[]> {
  await host.ensureInitialized();
  return listPayrollDetailsInState(host, periodId);
}

export async function updatePayrollDetailOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<PayrollDetail>,
): Promise<PayrollDetail> {
  await host.ensureInitialized();
  const prevDetailVersion =
    (host.payrollDetalles.find((d) => d.id === id) as (PayrollDetail & { version?: number }) | undefined)
      ?.version ?? 1;
  const existingDetail = host.payrollDetalles.find((d) => d.id === id);
  const prevPeriodVersion = existingDetail
    ? (host.payrollPeriodos.find((p) => p.id === existingDetail.nomina_periodo_id)?.version ?? 1)
    : 1;

  const detail = await updatePayrollDetailInState(host, id, patch);
  await host.persistAndEnqueue("nomina_detalle", "update", detail, patch, prevDetailVersion);

  const parentPeriod = host.payrollPeriodos.find((p) => p.id === detail.nomina_periodo_id);
  if (parentPeriod) {
    await host.persistAndEnqueue(
      "nomina_periodo",
      "update",
      parentPeriod,
      parentPeriod,
      prevPeriodVersion,
    );
  }

  return detail;
}

export async function listPayrollAdvancesOp(
  host: SupabaseProviderHost,
  collaboratorId?: string,
): Promise<PayrollAdvance[]> {
  await host.ensureInitialized();
  return listPayrollAdvancesInState(host, collaboratorId);
}

export async function createPayrollAdvanceOp(
  host: SupabaseProviderHost,
  input: CreatePayrollAdvanceInput,
): Promise<PayrollAdvance> {
  await host.ensureInitialized();
  const prevFlowCount = host.flujoCaja.length;

  const advance = await createPayrollAdvanceInState(host, input);
  await host.persistAndEnqueue("nomina_adelanto", "create", advance, input, 1);

  if (advance.estado === "aprobado" && host.flujoCaja.length > prevFlowCount) {
    const latestMov = host.flujoCaja[0];
    if (latestMov) {
      await host.persistAndEnqueue("flujo_caja", "create", latestMov, latestMov, 1);
    }
  }

  return advance;
}

export async function updatePayrollAdvanceOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<PayrollAdvance>,
): Promise<PayrollAdvance> {
  await host.ensureInitialized();
  const prevAdv = host.payrollAdelantos.find((a) => a.id === id);
  const prevVersion =
    (prevAdv as (PayrollAdvance & { version?: number }) | undefined)?.version ?? 1;
  const prevFlowCount = host.flujoCaja.length;

  const advance = await updatePayrollAdvanceInState(host, id, patch);
  await host.persistAndEnqueue("nomina_adelanto", "update", advance, patch, prevVersion);

  if (advance.estado === "aprobado" || advance.estado === "descontado") {
    if (advance.flujo_caja_movimiento_id) {
      const mov = host.flujoCaja.find((m) => m.id === advance.flujo_caja_movimiento_id);
      if (mov) {
        const isNewFlow = host.flujoCaja.length > prevFlowCount;
        const movVer = (mov as CashFlowMovement & { version?: number }).version ?? 1;
        await host.persistAndEnqueue(
          "flujo_caja",
          isNewFlow ? "create" : "update",
          mov,
          mov,
          isNewFlow ? 1 : movVer,
        );
      }
    }
  }

  return advance;
}

export async function deletePayrollAdvanceOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<void> {
  await host.ensureInitialized();
  const prevVersion =
    (host.payrollAdelantos.find((a) => a.id === id) as (PayrollAdvance & { version?: number }) | undefined)
      ?.version ?? 1;
  await deletePayrollAdvanceInState(host, id);
  await host.persistAndEnqueue(
    "nomina_adelanto",
    "delete",
    { id, version: prevVersion },
    { id },
    prevVersion,
  );
}

export async function disbursePayrollOp(
  host: SupabaseProviderHost,
  input: DisbursePayrollInput,
): Promise<{ period: PayrollPeriod; movements: CashFlowMovement[] }> {
  await host.ensureInitialized();
  const prevPeriodVersion =
    host.payrollPeriodos.find((p) => p.id === input.periodId)?.version ?? 1;

  const detailVersions = new Map<string, number>();
  for (const d of host.payrollDetalles.filter((d) => d.nomina_periodo_id === input.periodId)) {
    detailVersions.set(d.id, (d as PayrollDetail & { version?: number }).version ?? 1);
  }

  const advanceVersions = new Map<string, number>();
  for (const a of host.payrollAdelantos) {
    advanceVersions.set(a.id, (a as PayrollAdvance & { version?: number }).version ?? 1);
  }

  const res = await disbursePayrollInState(host, input);
  await host.persistAndEnqueue(
    "nomina_periodo",
    "update",
    res.period,
    input,
    prevPeriodVersion,
  );

  for (const mov of res.movements) {
    await host.persistAndEnqueue("flujo_caja", "create", mov, mov, 1);
  }

  if (res.period.estado === "pagada") {
    for (const det of host.payrollDetalles.filter((d) => d.nomina_periodo_id === res.period.id)) {
      await host.persistAndEnqueue(
        "nomina_detalle",
        "update",
        det,
        det,
        detailVersions.get(det.id) ?? 1,
      );
    }
    for (const adv of host.payrollAdelantos) {
      await host.persistAndEnqueue(
        "nomina_adelanto",
        "update",
        adv,
        adv,
        advanceVersions.get(adv.id) ?? 1,
      );
    }
  }

  return res;
}
