import { formatUsd } from "@/lib/utils/format";
import { roundCurrency } from "@/types";
import type {
  Order,
  Payment,
  Profile,
  ProfileCompensationConfig,
  PayrollDetail,
  PayrollIncentiveLine,
  PayrollPeriod,
  PayrollPeriodType,
  Role,
} from "@/types";

export interface SettlementCalculationParams {
  profile: Profile;
  config?: ProfileCompensationConfig;
  salesCommissionUsd: number;
  collectionsCommissionUsd: number;
  bonosUsd?: number;
  deduccionesUsd?: number;
  pendingAdvancesUsd?: number;
  exchangeRate: number;
  targetCurrency?: "USD" | "VES";
}

export interface SettlementCalculationResult {
  baseSalaryUsd: number;
  salesCommissionUsd: number;
  collectionsCommissionUsd: number;
  bonosUsd: number;
  appliedAdvancesUsd: number;
  rolledOverAdvanceUsd: number;
  deduccionesUsd: number;
  netPayUsd: number;
  netPayVes?: number;
}

function getEffectiveOrderDate(o: Order): string {
  return (o.fecha_entrega || o.fecha_pedido || o.created_at || "").slice(0, 10);
}

function getEffectiveCloseDate(o: Order): string {
  return (o.cerrado_at || o.updated_at || o.fecha_entrega || "").slice(0, 10);
}

/**
 * Resolves the single attributed collector/supervisor of a payment per ADR-32:
 * cobrador_id -> supervisor_id -> registrado_por.
 */
export function resolvePaymentCollectorId(p: Payment): string {
  return p.cobrador_id || p.supervisor_id || p.registrado_por;
}

/**
 * Calculates volume or percentage sales commissions for delivered orders.
 */
export function calculateSalesCommission(
  orders: Order[],
  profileId: string,
  config?: ProfileCompensationConfig,
  startDate?: string,
  endDate?: string,
): number {
  if (!config || config.salesCommissionType === "none" || !config.salesCommissionValue) {
    return 0;
  }

  const eligibleOrders = orders.filter((o) => {
    if (o.deleted_at) return false;
    if (o.promotor_id !== profileId && o.supervisor_id !== profileId) return false;
    if (o.estado !== "entregado" && o.estado !== "cerrado") return false;

    const orderDate = getEffectiveOrderDate(o);
    if (startDate && orderDate < startDate) return false;
    if (endDate && orderDate > endDate) return false;

    return true;
  });

  let totalCommission = 0;

  if (config.salesCommissionType === "fixed_per_package") {
    const totalPackages = eligibleOrders.reduce((sum, order) => {
      const orderPackages = (order.items || []).reduce((pSum, item) => pSum + item.cantidad, 0);
      return sum + orderPackages;
    }, 0);
    totalCommission = totalPackages * config.salesCommissionValue;
  } else if (config.salesCommissionType === "percentage") {
    const totalDeliveredSubtotal = eligibleOrders.reduce((sum, order) => {
      const amount = order.subtotal_usd ?? order.monto_total_usd;
      return sum + amount;
    }, 0);
    totalCommission = totalDeliveredSubtotal * (config.salesCommissionValue / 100);
  }

  return roundCurrency(totalCommission);
}

/**
 * Counts unique new clients whose first-ever delivered/closed order falls within
 * [startDate, endDate] and is attributed to the promoter (global order history required).
 */
export function countNewClientsInRange(
  allOrders: Order[],
  profileId: string,
  startDate?: string,
  endDate?: string,
): number {
  const ordersByClient = new Map<string, Order[]>();

  for (const o of allOrders) {
    if (o.deleted_at) continue;
    if (o.estado !== "entregado" && o.estado !== "cerrado") continue;
    const day = getEffectiveOrderDate(o);
    if (!day) continue;
    const list = ordersByClient.get(o.cliente_id);
    if (list) list.push(o);
    else ordersByClient.set(o.cliente_id, [o]);
  }

  let newClients = 0;
  for (const clientOrders of ordersByClient.values()) {
    clientOrders.sort((a, b) => {
      const da = getEffectiveOrderDate(a);
      const db = getEffectiveOrderDate(b);
      if (da !== db) return da.localeCompare(db);
      const ca = a.created_at || "";
      const cb = b.created_at || "";
      if (ca !== cb) return ca.localeCompare(cb);
      return a.id.localeCompare(b.id);
    });

    const first = clientOrders[0];
    if (!first || first.promotor_id !== profileId) continue;
    const firstDay = getEffectiveOrderDate(first);
    if (startDate && firstDay < startDate) continue;
    if (endDate && firstDay > endDate) continue;
    newClients += 1;
  }

  return newClients;
}

/**
 * Counts unique reactivated clients per ADR-28: clients who already had at least one
 * distinct delivered/closed order strictly before startDate and received a delivered/closed
 * order within [startDate, endDate] attributed to the supervisor (counted once per period).
 */
export function countReactivatedClientsInRange(
  allOrders: Order[],
  profileId: string,
  startDate?: string,
  endDate?: string,
): number {
  if (!startDate) return 0;

  const priorOrderByClient = new Map<string, Set<string>>();
  for (const o of allOrders) {
    if (o.deleted_at) continue;
    if (o.estado !== "entregado" && o.estado !== "cerrado") continue;
    const day = getEffectiveOrderDate(o);
    if (!day || day >= startDate) continue;
    const set = priorOrderByClient.get(o.cliente_id);
    if (set) set.add(o.id);
    else priorOrderByClient.set(o.cliente_id, new Set([o.id]));
  }

  const reactivatedClients = new Set<string>();
  for (const o of allOrders) {
    if (o.deleted_at) continue;
    if (o.supervisor_id !== profileId) continue;
    if (o.estado !== "entregado" && o.estado !== "cerrado") continue;
    const day = getEffectiveOrderDate(o);
    if (!day || day < startDate) continue;
    if (endDate && day > endDate) continue;

    const priorIds = priorOrderByClient.get(o.cliente_id);
    if (!priorIds || priorIds.size === 0) continue;
    // Ensure prior order is a distinct record
    if (priorIds.size === 1 && priorIds.has(o.id)) continue;

    reactivatedClients.add(o.cliente_id);
  }

  return reactivatedClients.size;
}

/**
 * Counts closed paid orders in [startDate, endDate] with single-owner attribution
 * to prevent double-counting between supervisor and collector:
 * - If the order has cobrador_asignado_id (or its latest verified payment belongs to a
 *   collector distinct from supervisor_id), it is attributed ONLY to that collector.
 * - Otherwise, it is attributed to supervisor_id.
 */
export function countClosedOrdersInRange(
  allOrders: Order[],
  allPayments: Payment[],
  profileId: string,
  role: Role,
  startDate?: string,
  endDate?: string,
): number {
  const latestVerifiedCollectorByOrder = new Map<string, { collectorId: string; sortKey: string }>();

  for (const p of allPayments) {
    if (p.deleted_at || !p.verificado) continue;
    const payDate = (p.fecha_cobro || p.created_at || "").slice(0, 10);
    const sortKey = `${payDate}|${p.created_at || ""}|${p.id}`;
    const existing = latestVerifiedCollectorByOrder.get(p.pedido_id);
    if (!existing || sortKey > existing.sortKey) {
      latestVerifiedCollectorByOrder.set(p.pedido_id, {
        collectorId: resolvePaymentCollectorId(p),
        sortKey,
      });
    }
  }

  let count = 0;
  for (const o of allOrders) {
    if (o.deleted_at) continue;
    if (o.estado !== "cerrado") continue;
    if (o.deuda_estado !== "pagado" || (o.monto_pagado_usd ?? 0) <= 0) continue;

    const closeDay = getEffectiveCloseDate(o);
    if (!closeDay) continue;
    if (startDate && closeDay < startDate) continue;
    if (endDate && closeDay > endDate) continue;

    const latestCollector = latestVerifiedCollectorByOrder.get(o.id)?.collectorId ?? null;
    const explicitCollector =
      o.cobrador_asignado_id ||
      (latestCollector && latestCollector !== o.supervisor_id ? latestCollector : null);

    if (explicitCollector) {
      if (role === "cobrador" && explicitCollector === profileId) {
        count += 1;
      }
    } else if (role === "supervisor" && o.supervisor_id === profileId) {
      count += 1;
    }
  }

  return count;
}

/**
 * Calculates collection commission, daily allowances, volume bonus and BPP bonus.
 */
export function calculateCollectionsCommission(
  payments: Payment[],
  profileId: string,
  config?: ProfileCompensationConfig,
  params?: {
    periodBpp?: number;
    workedDays?: number;
    startDate?: string;
    endDate?: string;
  },
): number {
  if (!config) return 0;

  const eligiblePayments = payments.filter((p) => {
    if (p.deleted_at || !p.verificado) return false;
    if (resolvePaymentCollectorId(p) !== profileId) return false;

    const payDate = (p.fecha_cobro || p.created_at || "").slice(0, 10);
    if (params?.startDate && payDate < params.startDate) return false;
    if (params?.endDate && payDate > params.endDate) return false;

    return true;
  });

  const totalCollectedUsd = eligiblePayments.reduce((sum, p) => sum + (p.monto_usd || 0), 0);
  let commission = 0;

  if (config.collectionsCommissionType === "percentage" || config.collectionsCommissionType === "hybrid") {
    commission += totalCollectedUsd * ((config.collectionsCommissionValue || 0) / 100);
  }

  // Verified collection volume threshold bonus
  if (
    config.collectionVolumeThresholdUsd != null &&
    config.collectionVolumeThresholdUsd > 0 &&
    config.collectionVolumeBonusUsd != null &&
    config.collectionVolumeBonusUsd > 0 &&
    totalCollectedUsd >= config.collectionVolumeThresholdUsd
  ) {
    commission += config.collectionVolumeBonusUsd;
  }

  // BPP (Punctual collections index) threshold bonus
  if (
    config.bppBonusThreshold != null &&
    config.bppBonusThreshold > 0 &&
    config.bppBonusUsd != null &&
    config.bppBonusUsd > 0 &&
    params?.periodBpp != null &&
    params.periodBpp >= config.bppBonusThreshold
  ) {
    commission += config.bppBonusUsd;
  }

  return roundCurrency(commission);
}

/**
 * Single orchestrator computing both sales & collection totals plus itemized breakdown lines
 * for paystub and WhatsApp transparency.
 */
export function buildPayrollIncentiveBreakdown(params: {
  allOrders: Order[];
  allPayments: Payment[];
  profile: Profile;
  config?: ProfileCompensationConfig;
  periodBpp: number;
  workedDays?: number;
  startDate?: string;
  endDate?: string;
}): {
  salesCommissionUsd: number;
  collectionsCommissionUsd: number;
  lines: PayrollIncentiveLine[];
} {
  const { allOrders, allPayments, profile, config, periodBpp, startDate, endDate } =
    params;

  if (!config) {
    return { salesCommissionUsd: 0, collectionsCommissionUsd: 0, lines: [] };
  }

  const lines: PayrollIncentiveLine[] = [];
  let salesTotal = 0;
  let collectionsTotal = 0;

  // 1. Sales base commission (packages or %)
  const baseSales = calculateSalesCommission(allOrders, profile.id, config, startDate, endDate);
  if (baseSales > 0) {
    salesTotal = roundCurrency(salesTotal + baseSales);
    lines.push({
      key: "sales_base",
      label:
        config.salesCommissionType === "fixed_per_package"
          ? "Comisión por unidades entregadas"
          : `Comisión por ventas (${config.salesCommissionValue}%)`,
      amount_usd: baseSales,
    });
  }

  // 2. Promoter: New clients bonus
  if (config.newClientBonusUsd && config.newClientBonusUsd > 0) {
    const newCount = countNewClientsInRange(allOrders, profile.id, startDate, endDate);
    if (newCount > 0) {
      const amount = roundCurrency(newCount * config.newClientBonusUsd);
      salesTotal = roundCurrency(salesTotal + amount);
      lines.push({
        key: "new_clients",
        label: "Clientes nuevos",
        count: newCount,
        amount_usd: amount,
      });
    }
  }

  // 3. Supervisor: Reactivated clients bonus (ADR-28)
  if (config.reactivatedClientBonusUsd && config.reactivatedClientBonusUsd > 0) {
    const reactivatedCount = countReactivatedClientsInRange(
      allOrders,
      profile.id,
      startDate,
      endDate,
    );
    if (reactivatedCount > 0) {
      const amount = roundCurrency(reactivatedCount * config.reactivatedClientBonusUsd);
      salesTotal = roundCurrency(salesTotal + amount);
      lines.push({
        key: "reactivated_clients",
        label: "Clientes reactivados",
        count: reactivatedCount,
        amount_usd: amount,
      });
    }
  }

  // 4. Collections verified amount
  const eligiblePayments = allPayments.filter((p) => {
    if (p.deleted_at || !p.verificado) return false;
    if (resolvePaymentCollectorId(p) !== profile.id) return false;
    const payDate = (p.fecha_cobro || p.created_at || "").slice(0, 10);
    if (startDate && payDate < startDate) return false;
    if (endDate && payDate > endDate) return false;
    return true;
  });
  const totalCollectedUsd = roundCurrency(
    eligiblePayments.reduce((sum, p) => sum + (p.monto_usd || 0), 0),
  );

  // 4a. % of verified collections
  if (
    (config.collectionsCommissionType === "percentage" ||
      config.collectionsCommissionType === "hybrid") &&
    (config.collectionsCommissionValue || 0) > 0
  ) {
    const pctAmount = roundCurrency(totalCollectedUsd * (config.collectionsCommissionValue / 100));
    if (pctAmount > 0) {
      collectionsTotal = roundCurrency(collectionsTotal + pctAmount);
      lines.push({
        key: "collections_pct",
        label: `Comisión por cobranza (${config.collectionsCommissionValue}%)`,
        amount_usd: pctAmount,
      });
    }
  }

  // 4c. Closed paid orders / accounts bonus (Supervisor / Collector, single-owner)
  if (config.closedOrderBonusUsd && config.closedOrderBonusUsd > 0) {
    const closedCount = countClosedOrdersInRange(
      allOrders,
      allPayments,
      profile.id,
      profile.role,
      startDate,
      endDate,
    );
    if (closedCount > 0) {
      const amount = roundCurrency(closedCount * config.closedOrderBonusUsd);
      collectionsTotal = roundCurrency(collectionsTotal + amount);
      lines.push({
        key: "closed_orders",
        label: profile.role === "cobrador" ? "Cuentas cerradas" : "Pedidos cerrados",
        count: closedCount,
        amount_usd: amount,
      });
    }
  }

  // 4d. Collection volume threshold bonus
  if (
    config.collectionVolumeThresholdUsd != null &&
    config.collectionVolumeThresholdUsd > 0 &&
    config.collectionVolumeBonusUsd != null &&
    config.collectionVolumeBonusUsd > 0 &&
    totalCollectedUsd >= config.collectionVolumeThresholdUsd
  ) {
    const amount = roundCurrency(config.collectionVolumeBonusUsd);
    collectionsTotal = roundCurrency(collectionsTotal + amount);
    lines.push({
      key: "collection_volume",
      label: `Bono volumen cobranza (≥$${config.collectionVolumeThresholdUsd})`,
      amount_usd: amount,
    });
  }

  // 4e. BPP bonus
  if (
    config.bppBonusThreshold != null &&
    config.bppBonusThreshold > 0 &&
    config.bppBonusUsd != null &&
    config.bppBonusUsd > 0 &&
    periodBpp >= config.bppBonusThreshold
  ) {
    const amount = roundCurrency(config.bppBonusUsd);
    collectionsTotal = roundCurrency(collectionsTotal + amount);
    lines.push({
      key: "bpp_bonus",
      label: `Bono cobro puntual BPP (≥${config.bppBonusThreshold}%)`,
      amount_usd: amount,
    });
  }

  return {
    salesCommissionUsd: salesTotal,
    collectionsCommissionUsd: collectionsTotal,
    lines,
  };
}

/**
 * Derives worked days from unique activity dates (orders or payments) in the date range.
 */
export function countWorkedDaysInRange(
  orders: Order[],
  payments: Payment[],
  profileId: string,
  startDate?: string,
  endDate?: string,
): number {
  const uniqueDays = new Set<string>();

  for (const o of orders) {
    if (o.deleted_at) continue;
    if (o.promotor_id !== profileId && o.supervisor_id !== profileId) {
      continue;
    }
    const day = getEffectiveOrderDate(o);
    if (!day) continue;
    if (startDate && day < startDate) continue;
    if (endDate && day > endDate) continue;
    uniqueDays.add(day);
  }

  for (const p of payments) {
    if (p.deleted_at) continue;
    if (resolvePaymentCollectorId(p) !== profileId) continue;
    const rawDate = p.fecha_cobro || p.created_at || "";
    const day = rawDate.slice(0, 10);
    if (!day) continue;
    if (startDate && day < startDate) continue;
    if (endDate && day > endDate) continue;
    uniqueDays.add(day);
  }

  return uniqueDays.size;
}

/**
 * Computes the cohort BPP index (verified collected / delivered invoiced * 100) for a date range.
 */
export function calculatePeriodBppRate(
  orders: Order[],
  payments: Payment[],
  startDate?: string,
  endDate?: string,
): number {
  let invoicedUsd = 0;
  for (const o of orders) {
    if (o.deleted_at) continue;
    if (o.estado !== "entregado" && o.estado !== "cerrado") continue;
    const day = getEffectiveOrderDate(o);
    if (startDate && day < startDate) continue;
    if (endDate && day > endDate) continue;
    invoicedUsd += o.monto_total_usd || 0;
  }

  if (invoicedUsd <= 0) return 0;

  let collectedUsd = 0;
  for (const p of payments) {
    if (p.deleted_at || !p.verificado) continue;
    const day = (p.fecha_cobro || p.created_at || "").slice(0, 10);
    if (startDate && day < startDate) continue;
    if (endDate && day > endDate) continue;
    collectedUsd += p.monto_usd || 0;
  }

  return Math.min(100, roundCurrency((collectedUsd / invoicedUsd) * 100));
}

/**
 * Calculates staff settlement handling CB-08.1 (advance deduction cap at $0.00 and leftover rollover).
 */
export function calculateStaffSettlement({
  profile,
  config,
  salesCommissionUsd,
  collectionsCommissionUsd,
  bonosUsd = 0,
  deduccionesUsd = 0,
  pendingAdvancesUsd = 0,
  exchangeRate,
  targetCurrency = "USD",
}: SettlementCalculationParams): SettlementCalculationResult {
  const profileConfig = config || profile.compensation;
  const baseSalaryUsd = profileConfig?.baseSalaryUsd || 0;

  const grossEarnings = roundCurrency(
    baseSalaryUsd + salesCommissionUsd + collectionsCommissionUsd + bonosUsd,
  );

  const availableForDeductions = Math.max(0, roundCurrency(grossEarnings - deduccionesUsd));

  let appliedAdvancesUsd = 0;
  let rolledOverAdvanceUsd = 0;
  let netPayUsd = 0;

  // CB-08.1: Advance cap rule
  if (pendingAdvancesUsd > availableForDeductions) {
    appliedAdvancesUsd = availableForDeductions;
    rolledOverAdvanceUsd = roundCurrency(pendingAdvancesUsd - availableForDeductions);
    netPayUsd = 0;
  } else {
    appliedAdvancesUsd = roundCurrency(pendingAdvancesUsd);
    rolledOverAdvanceUsd = 0;
    netPayUsd = roundCurrency(availableForDeductions - appliedAdvancesUsd);
  }

  const netPayVes =
    targetCurrency === "VES" && exchangeRate > 0
      ? roundCurrency(netPayUsd * exchangeRate)
      : undefined;

  return {
    baseSalaryUsd,
    salesCommissionUsd: roundCurrency(salesCommissionUsd),
    collectionsCommissionUsd: roundCurrency(collectionsCommissionUsd),
    bonosUsd: roundCurrency(bonosUsd),
    appliedAdvancesUsd,
    rolledOverAdvanceUsd,
    deduccionesUsd: roundCurrency(deduccionesUsd),
    netPayUsd,
    netPayVes,
  };
}

/**
 * Sums all payroll period totals.
 */
export function calculatePayrollPeriodTotals(details: PayrollDetail[]): {
  total_base_usd: number;
  total_comisiones_usd: number;
  total_adelantos_usd: number;
  total_pagar_usd: number;
} {
  return details.reduce(
    (acc, d) => {
      acc.total_base_usd = roundCurrency(acc.total_base_usd + d.salario_base_usd);
      acc.total_comisiones_usd = roundCurrency(
        acc.total_comisiones_usd + d.comisiones_ventas_usd + d.comisiones_cobranza_usd,
      );
      acc.total_adelantos_usd = roundCurrency(acc.total_adelantos_usd + d.adelantos_usd);
      acc.total_pagar_usd = roundCurrency(acc.total_pagar_usd + d.neto_pagar_usd);
      return acc;
    },
    {
      total_base_usd: 0,
      total_comisiones_usd: 0,
      total_adelantos_usd: 0,
      total_pagar_usd: 0,
    },
  );
}

/**
 * Generates semantic payroll period code (e.g. NOM-2026-W45, NOM-2026-Q22, NOM-2026-M11).
 */
export function generatePayrollPeriodCode(type: PayrollPeriodType, endDateStr: string): string {
  const date = new Date(endDateStr);
  const isValid = !isNaN(date.getTime());
  const now = new Date();
  const year = isValid ? date.getUTCFullYear() : now.getUTCFullYear();
  const month = isValid ? date.getUTCMonth() : now.getUTCMonth();
  const day = isValid ? date.getUTCDate() : now.getUTCDate();

  if (type === "semanal") {
    const d = new Date(Date.UTC(year, month, day));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `NOM-${year}-W${String(weekNo).padStart(2, "0")}`;
  }

  if (type === "quincenal") {
    const half = day <= 15 ? 1 : 2;
    const fortNo = month * 2 + half;
    return `NOM-${year}-Q${String(fortNo).padStart(2, "0")}`;
  }

  const monthNo = month + 1;
  return `NOM-${year}-M${String(monthNo).padStart(2, "0")}`;
}

/**
 * Generates a clean text digital pay stub string for WhatsApp sharing or quick reading.
 */
export function generateDigitalPayStubText(
  period: PayrollPeriod,
  detail: PayrollDetail,
  collaboratorName: string,
): string {
  const lines: string[] = [
    `🧾 *COMPROBANTE DE PAGO DE NÓMINA*`,
    `🏢 *Briannoel ERP — Distribuidora*`,
    `--------------------------------------`,
    `👤 *Colaborador:* ${collaboratorName}`,
    `💼 *Rol:* ${detail.rol.toUpperCase()}`,
    `📅 *Período:* ${period.codigo} (${period.fecha_inicio} al ${period.fecha_fin})`,
    `--------------------------------------`,
    `➕ *PERCEPCIONES / INGRESOS:*`,
    `  • Salario Base: $${detail.salario_base_usd.toFixed(2)}`,
  ];

  if (detail.desglose_incentivos && detail.desglose_incentivos.length > 0) {
    for (const item of detail.desglose_incentivos) {
      const countTag = item.count != null ? ` (${item.count})` : "";
      lines.push(`  • ${item.label}${countTag}: $${item.amount_usd.toFixed(2)}`);
    }
  } else {
    if (detail.comisiones_ventas_usd > 0) {
      lines.push(`  • Comisiones de Venta: $${detail.comisiones_ventas_usd.toFixed(2)}`);
    }
    if (detail.comisiones_cobranza_usd > 0) {
      lines.push(`  • Comisiones de Cobranza: $${detail.comisiones_cobranza_usd.toFixed(2)}`);
    }
  }

  if (detail.bonos_usd > 0) {
    lines.push(`  • Bonos de Desempeño: $${detail.bonos_usd.toFixed(2)}`);
  }

  const totalIngresos =
    detail.salario_base_usd +
    detail.comisiones_ventas_usd +
    detail.comisiones_cobranza_usd +
    detail.bonos_usd;

  lines.push(`  *Subtotal Devengado:* $${totalIngresos.toFixed(2)}`);

  if (detail.adelantos_usd > 0 || detail.deducciones_usd > 0) {
    lines.push(`--------------------------------------`);
    lines.push(`➖ *DEDUCCIONES / RETENCIONES:*`);
    if (detail.adelantos_usd > 0) {
      lines.push(`  • Adelantos / Anticipos: -$${detail.adelantos_usd.toFixed(2)}`);
    }
    if (detail.deducciones_usd > 0) {
      lines.push(`  • Otras Retenciones: -$${detail.deducciones_usd.toFixed(2)}`);
    }
  }

  lines.push(`--------------------------------------`);
  lines.push(`💰 *NETO A COBRAR:* $${detail.neto_pagar_usd.toFixed(2)} USD`);

  if (detail.moneda_pago === "VES" && detail.neto_pagar_ves != null) {
    lines.push(
      `🇻🇪 *Equivalente en Bs:* Bs ${detail.neto_pagar_ves.toLocaleString("es-VE", { minimumFractionDigits: 2 })} (@ Bs ${detail.tasa_pago.toFixed(2)})`,
    );
  }

  lines.push(`📌 *Estado:* ${detail.estado === "pagado" ? "PAGADO ✅" : "PENDIENTE DE PAGO ⏳"}`);
  lines.push(`--------------------------------------`);
  lines.push(`_Comprobante digital generado por Briannoel ERP_`);

  return lines.join("\n");
}

export interface CompensationBreakdownRow {
  key: string;
  category: "ventas" | "cobranza" | "bono";
  label: string;
  value: string;
  tableText: string;
  tone: "primary" | "info" | "success";
}

function formatThresholdMoney(
  value: number,
  formatMoney: (amountUsd: number, maxFractionDigits?: number) => string,
): string {
  const formatted = formatMoney(value, 2);
  return formatted.endsWith(".00") ? formatted.slice(0, -3) : formatted;
}

/**
 * Builds plain-language compensation breakdown rows ordered by role priority.
 * Shared by StaffCompensationCard and the Sueldos desktop table.
 */
export function buildCompensationBreakdownRows(
  role: Role,
  config?: ProfileCompensationConfig,
  formatMoney: (amountUsd: number, maxFractionDigits?: number) => string = formatUsd,
): CompensationBreakdownRow[] {
  if (!config) return [];

  const byKey = new Map<string, CompensationBreakdownRow>();

  // 1. Sales commissions
  if (config.salesCommissionType === "fixed_per_package" && config.salesCommissionValue > 0) {
    const formatted = `${formatMoney(config.salesCommissionValue, 4)} / unidad`;
    byKey.set("sales", {
      key: "sales",
      category: "ventas",
      label: "Comisión de ventas",
      value: formatted,
      tableText: formatted,
      tone: "primary",
    });
  } else if (config.salesCommissionType === "percentage" && config.salesCommissionValue > 0) {
    const formatted = `${config.salesCommissionValue}%`;
    byKey.set("sales", {
      key: "sales",
      category: "ventas",
      label: "Comisión de ventas",
      value: formatted,
      tableText: formatted,
      tone: "primary",
    });
  }

  // 2. Collections commissions
  if (
    (config.collectionsCommissionType === "percentage" ||
      config.collectionsCommissionType === "hybrid") &&
    config.collectionsCommissionValue > 0
  ) {
    const formatted = `${config.collectionsCommissionValue}%`;
    byKey.set("collections_pct", {
      key: "collections_pct",
      category: "cobranza",
      label: "Comisión de cobranza",
      value: formatted,
      tableText: formatted,
      tone: "info",
    });
  }

  // 3. Bonuses
  if (config.newClientBonusUsd && config.newClientBonusUsd > 0) {
    const amt = formatMoney(config.newClientBonusUsd);
    byKey.set("new_client", {
      key: "new_client",
      category: "bono",
      label: "Cliente nuevo",
      value: `+${amt} / cliente`,
      tableText: `+${amt} por cliente nuevo`,
      tone: "success",
    });
  }

  if (config.reactivatedClientBonusUsd && config.reactivatedClientBonusUsd > 0) {
    const amt = formatMoney(config.reactivatedClientBonusUsd);
    byKey.set("reactivated_client", {
      key: "reactivated_client",
      category: "bono",
      label: "Cliente reactivado",
      value: `+${amt} / cliente`,
      tableText: `+${amt} por cliente reactivado`,
      tone: "success",
    });
  }

  if (config.closedOrderBonusUsd && config.closedOrderBonusUsd > 0) {
    const amt = formatMoney(config.closedOrderBonusUsd);
    const isCollector = role === "cobrador";
    byKey.set("closed_order", {
      key: "closed_order",
      category: "bono",
      label: isCollector ? "Pedido cobrado" : "Pedido cerrado",
      value: `+${amt} / pedido`,
      tableText: isCollector ? `+${amt} por pedido cobrado` : `+${amt} por pedido cerrado`,
      tone: "success",
    });
  }

  if (
    config.collectionVolumeThresholdUsd &&
    config.collectionVolumeThresholdUsd > 0 &&
    config.collectionVolumeBonusUsd &&
    config.collectionVolumeBonusUsd > 0
  ) {
    const amt = formatMoney(config.collectionVolumeBonusUsd);
    const thresholdText = formatThresholdMoney(config.collectionVolumeThresholdUsd, formatMoney);
    byKey.set("collection_volume", {
      key: "collection_volume",
      category: "bono",
      label: `Meta de cobro (${thresholdText} o más)`,
      value: `+${amt}`,
      tableText: `+${amt} por meta de cobro (${thresholdText} o más)`,
      tone: "success",
    });
  }

  if (
    config.bppBonusThreshold &&
    config.bppBonusThreshold > 0 &&
    config.bppBonusUsd &&
    config.bppBonusUsd > 0
  ) {
    const amt = formatMoney(config.bppBonusUsd);
    byKey.set("bpp", {
      key: "bpp",
      category: "bono",
      label: `Cobro puntual (${config.bppBonusThreshold}% o más)`,
      value: `+${amt}`,
      tableText: `+${amt} por cobro puntual (${config.bppBonusThreshold}% o más)`,
      tone: "success",
    });
  }

  const orderByRole: Record<Role, string[]> = {
    promotor: [
      "sales",
      "new_client",
      "collections_pct",
      "collections_daily",
      "reactivated_client",
      "closed_order",
      "collection_volume",
      "bpp",
    ],
    cobrador: [
      "collections_pct",
      "collections_daily",
      "closed_order",
      "collection_volume",
      "bpp",
      "sales",
      "new_client",
      "reactivated_client",
    ],
    supervisor: [
      "collections_pct",
      "collections_daily",
      "reactivated_client",
      "closed_order",
      "collection_volume",
      "bpp",
      "sales",
      "new_client",
    ],
    admin: [
      "sales",
      "collections_pct",
      "collections_daily",
      "new_client",
      "reactivated_client",
      "closed_order",
      "collection_volume",
      "bpp",
    ],
    owner: [
      "sales",
      "collections_pct",
      "collections_daily",
      "new_client",
      "reactivated_client",
      "closed_order",
      "collection_volume",
      "bpp",
    ],
    almacen: [
      "sales",
      "collections_pct",
      "collections_daily",
      "new_client",
      "reactivated_client",
      "closed_order",
      "collection_volume",
      "bpp",
    ],
  };

  const priority = orderByRole[role] ?? orderByRole.admin;
  const ordered: CompensationBreakdownRow[] = [];
  for (const key of priority) {
    const row = byKey.get(key);
    if (row) ordered.push(row);
  }
  return ordered;
}

/**
 * Derives a human-readable category summary subtitle without double-counting hybrid schemes.
 */
export function getCompensationSummarySubtitle(
  config: ProfileCompensationConfig | undefined,
  rows: CompensationBreakdownRow[],
  isInteractive: boolean,
): string {
  if (!config) {
    return isInteractive ? "Sin configurar · toca para definir" : "Sin configurar";
  }

  const hasBase = config.baseSalaryUsd > 0;
  const hasCommission = rows.some((r) => r.category === "ventas" || r.category === "cobranza");
  const hasBonus = rows.some((r) => r.category === "bono");

  if (hasBase) {
    if (hasCommission && hasBonus) return "Base + comisiones y bonos";
    if (hasCommission) return "Base + comisiones";
    if (hasBonus) return "Base + bonos";
    return "Solo sueldo fijo · sin comisiones ni bonos";
  }

  if (hasCommission && hasBonus) return "Solo comisiones y bonos";
  if (hasCommission) return "Solo comisiones";
  if (hasBonus) return "Solo bonos";
  return "Sin pagos configurados";
}
