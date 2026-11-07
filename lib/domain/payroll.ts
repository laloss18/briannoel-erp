import { roundCurrency } from "@/types";
import type {
  Order,
  Payment,
  Profile,
  ProfileCompensationConfig,
  PayrollDetail,
  PayrollPeriod,
  PayrollPeriodType,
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
    if (o.promotor_id !== profileId && o.supervisor_id !== profileId) return false;
    if (o.estado !== "entregado") return false;

    const orderDate = o.fecha_entrega || o.fecha_pedido || (o.created_at ? o.created_at.slice(0, 10) : "");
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
 * Calculates collection commission, daily allowances and BPP bonus for collectors.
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
  if (!config || config.collectionsCommissionType === "none") {
    return 0;
  }

  const eligiblePayments = payments.filter((p) => {
    // Verified collections assigned or registered by this collector
    const isAssigned = p.cobrador_id === profileId || (!p.cobrador_id && p.registrado_por === profileId);
    if (!isAssigned) return false;
    if (!p.verificado) return false;

    const payDate = p.fecha_cobro ? p.fecha_cobro.slice(0, 10) : p.created_at.slice(0, 10);
    if (params?.startDate && payDate < params.startDate) return false;
    if (params?.endDate && payDate > params.endDate) return false;

    return true;
  });

  const totalCollectedUsd = eligiblePayments.reduce((sum, p) => sum + (p.monto_usd || 0), 0);
  let commission = 0;

  if (config.collectionsCommissionType === "percentage" || config.collectionsCommissionType === "hybrid") {
    commission += totalCollectedUsd * ((config.collectionsCommissionValue || 0) / 100);
  }

  if (config.collectionsCommissionType === "daily_rate" || config.collectionsCommissionType === "hybrid") {
    const dailyRate = config.collectionsDailyRateUsd || 0;
    const days = params?.workedDays || 0;
    commission += dailyRate * days;
  }

  // BPP (Punctual collections index) threshold bonus
  if (
    config.bppBonusThreshold != null &&
    config.bppBonusUsd != null &&
    params?.periodBpp != null &&
    params.periodBpp >= config.bppBonusThreshold
  ) {
    commission += config.bppBonusUsd;
  }

  return roundCurrency(commission);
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
    baseSalaryUsd + salesCommissionUsd + collectionsCommissionUsd + bonosUsd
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
        acc.total_comisiones_usd + d.comisiones_ventas_usd + d.comisiones_cobranza_usd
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
    }
  );
}

/**
 * Generates semantic payroll period code (e.g. NOM-2026-W45, NOM-2026-Q22, NOM-2026-M11).
 */
export function generatePayrollPeriodCode(type: PayrollPeriodType, endDateStr: string): string {
  const date = new Date(endDateStr);
  const year = isNaN(date.getFullYear()) ? new Date().getFullYear() : date.getFullYear();

  if (type === "semanal") {
    // Approximate week number of the year
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `NOM-${year}-W${String(weekNo).padStart(2, "0")}`;
  }

  if (type === "quincenal") {
    const month = date.getMonth(); // 0-11
    const day = date.getDate();
    const half = day <= 15 ? 1 : 2;
    const fortNo = month * 2 + half;
    return `NOM-${year}-Q${String(fortNo).padStart(2, "0")}`;
  }

  const monthNo = date.getMonth() + 1;
  return `NOM-${year}-M${String(monthNo).padStart(2, "0")}`;
}

/**
 * Generates a clean text digital pay stub string for WhatsApp sharing or quick reading.
 */
export function generateDigitalPayStubText(
  period: PayrollPeriod,
  detail: PayrollDetail,
  collaboratorName: string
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

  if (detail.comisiones_ventas_usd > 0) {
    lines.push(`  • Comisiones de Venta: $${detail.comisiones_ventas_usd.toFixed(2)}`);
  }
  if (detail.comisiones_cobranza_usd > 0) {
    lines.push(`  • Comisiones de Cobranza: $${detail.comisiones_cobranza_usd.toFixed(2)}`);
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
    lines.push(`🇻🇪 *Equivalente en Bs:* Bs ${detail.neto_pagar_ves.toLocaleString("es-VE", { minimumFractionDigits: 2 })} (@ Bs ${detail.tasa_pago.toFixed(2)})`);
  }

  lines.push(`📌 *Estado:* ${detail.estado === "pagado" ? "PAGADO ✅" : "PENDIENTE DE PAGO ⏳"}`);
  lines.push(`--------------------------------------`);
  lines.push(`_Comprobante digital generado por Briannoel ERP_`);

  return lines.join("\n");
}
