import { roundCurrency } from "@/types";
import { formatDateYmd, subtractDays, toDateOnly } from "@/lib/utils/date";
import type {
  AccountPayable,
  AccountPayableStatus,
  CashAccount,
  CashCategory,
  CashFlowCategory,
  CashFlowMovement,
  CashFlowStatus,
  CashFlowType,
  SupplierPayment,
} from "@/types";

export interface CashFlowSummary {
  accounts: CashAccount[];
  consolidatedTotalUsd: number;
  consolidatedTotalVes: number;
  pendingExpensesCount: number;
  pendingExpensesTotalUsd: number;
}

export interface CashFlowFilterParams {
  accountId?: string | null;
  tipo?: CashFlowType | null;
  categoria?: CashFlowCategory | null;
  estado?: CashFlowStatus | null;
  dateFrom?: string | null;
  dateTo?: string | null;
}

export const CASH_CATEGORY_LABELS: Record<string, string> = {
  cobro_pedido: "Cobro de Pedido",
  venta_contado: "Venta de Contado",
  combustible: "Combustible",
  viaticos: "Viáticos / Alimentación",
  mantenimiento: "Mantenimiento Vehicular",
  nomina: "Pago de Nómina",
  flete: "Flete / Transporte",
  pago_proveedor: "Pago de Deuda",
  pago_deuda: "Pago de Deuda",
  reembolso: "Reembolsos",
  reembolso_cliente: "Reembolso a Cliente",
  reembolso_proveedor: "Reembolso de Proveedor",
  reembolso_gasto: "Reintegro de Dueño / Gasto",
  saldo_inicial: "Saldo Inicial de Cuenta",
  ajuste: "Ajuste / Transferencia",
  otro: "Otro Egreso",
};

export const DEFAULT_CASH_CATEGORIES: CashCategory[] = [
  {
    id: "cobro_pedido",
    nombre: "Cobro de Pedido",
    tipo: "ingreso",
    es_sistema: true,
    activo: true,
    icono: "receipt",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "venta_contado",
    nombre: "Venta de Contado",
    tipo: "ingreso",
    es_sistema: true,
    activo: true,
    icono: "wallet",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "reembolso",
    nombre: "Reembolsos",
    tipo: "ingreso",
    es_sistema: true,
    activo: true,
    icono: "rotate-ccw",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "reembolso_gasto",
    nombre: "Reintegro de Egreso",
    tipo: "ingreso",
    es_sistema: true,
    activo: true,
    icono: "arrow-down-left",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "saldo_inicial",
    nombre: "Saldo Inicial de Cuenta",
    tipo: "ingreso",
    es_sistema: true,
    activo: true,
    icono: "coins",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "combustible",
    nombre: "Combustible",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "fuel",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "viaticos",
    nombre: "Viáticos / Alimentación",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "utensils",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "mantenimiento",
    nombre: "Mantenimiento Vehicular",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "wrench",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "nomina",
    nombre: "Pago de Nómina",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "users",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "flete",
    nombre: "Flete / Transporte",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "truck",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "pago_proveedor",
    nombre: "Pago de Deuda",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "building",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "reembolso_cliente",
    nombre: "Reembolso a Cliente",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "undo",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "ajuste",
    nombre: "Ajuste / Transferencia",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "sliders",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "otro",
    nombre: "Otro Movimiento",
    tipo: "egreso",
    es_sistema: true,
    activo: true,
    icono: "more-horizontal",
    created_at: "2026-01-01T00:00:00Z",
  },
];

export function formatCashCategoryLabel(
  category: string,
  customCategories?: CashCategory[],
): string {
  if (customCategories) {
    const found = customCategories.find((c) => c.id === category);
    if (found) return found.nombre;
  }
  return CASH_CATEGORY_LABELS[category] ?? category;
}

/**
 * Calculates current status and balances for an account payable based on payments made.
 */
export function calculatePayableBalance(
  payable: AccountPayable,
  payments: SupplierPayment[],
): {
  monto_pagado_usd: number;
  saldo_pendiente_usd: number;
  estado: AccountPayableStatus;
} {
  const relatedPayments = payments.filter((p) => p.cuenta_por_pagar_id === payable.id);
  const totalPaidUsd = roundCurrency(
    relatedPayments.reduce((acc, p) => acc + p.monto_usd, 0),
  );
  const pendingUsd = roundCurrency(Math.max(0, payable.monto_total_usd - totalPaidUsd));

  let estado: AccountPayableStatus = "pendiente";
  if (pendingUsd <= 0.01) {
    estado = "pagado";
  } else if (totalPaidUsd > 0) {
    estado = "pagando";
  } else {
    const now = new Date().toISOString().slice(0, 10);
    if (payable.fecha_vencimiento && payable.fecha_vencimiento < now) {
      estado = "vencido";
    }
  }

  return {
    monto_pagado_usd: totalPaidUsd,
    saldo_pendiente_usd: pendingUsd,
    estado,
  };
}

/**
 * Validates a disbursement or installment payment to a supplier.
 */
export function validateSupplierPayment(
  payable: AccountPayable,
  montoPagarUsd: number,
): { isValid: boolean; error: string | null } {
  if (montoPagarUsd <= 0) {
    return { isValid: false, error: "El monto a abonar debe ser mayor a cero." };
  }
  if (montoPagarUsd > payable.saldo_pendiente_usd + 0.01) {
    return {
      isValid: false,
      error: `El monto ($${montoPagarUsd}) supera el saldo pendiente ($${payable.saldo_pendiente_usd}).`,
    };
  }
  return { isValid: true, error: null };
}

/**
 * Safely parses localized numbers with Venezuelan or international separators.
 * Handles comma decimals ("987456,10", "987.456,10") and dot decimals ("1,250.50", "1250.50").
 */
export function parseVenezuelanNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return isNaN(value) ? 0 : value;
  if (!value || typeof value !== "string") return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;

  const hasComma = trimmed.includes(",");
  const hasDot = trimmed.includes(".");

  if (hasComma && hasDot) {
    const lastComma = trimmed.lastIndexOf(",");
    const lastDot = trimmed.lastIndexOf(".");
    if (lastComma > lastDot) {
      // 1.200,50 -> dot is thousand, comma is decimal
      const clean = trimmed.replace(/\./g, "").replace(/,/g, ".");
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? 0 : parsed;
    } else {
      // 1,200.50 -> comma is thousand, dot is decimal
      const clean = trimmed.replace(/,/g, "");
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? 0 : parsed;
    }
  }

  if (hasComma) {
    // Only comma: treat as decimal separator (e.g. "987456,10" or "50,5")
    const clean = trimmed.replace(/,/g, ".");
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  }

  // Only dot or plain digits
  const parsed = parseFloat(trimmed);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Computes live balances for all cash accounts based on base balance + approved movements.
 * Pending approval and rejected movements do NOT affect liquid balances (ADR-42).
 */
export function calculateAccountBalances(
  accounts: CashAccount[],
  movements: CashFlowMovement[],
  currentExchangeRate: number,
): CashFlowSummary {
  const safeRate = currentExchangeRate > 0 ? currentExchangeRate : 1;

  // Clone initial accounts into a map for fast accumulation
  const accountBalances = new Map<
    string,
    { usd: number; ves: number; account: CashAccount }
  >();

  for (const acc of accounts) {
    accountBalances.set(acc.id, {
      usd: acc.saldo_actual_usd,
      ves: acc.saldo_actual_ves,
      account: { ...acc },
    });
  }

  let pendingCount = 0;
  let pendingTotalUsd = 0;

  for (const mov of movements) {
    if (mov.estado === "pendiente_aprobacion") {
      if (mov.tipo === "egreso") {
        pendingCount++;
        pendingTotalUsd += mov.monto_usd;
      }
      continue;
    }

    if (mov.estado !== "aprobado") {
      continue;
    }

    // Opening balances and direct balance adjustments are already reflected in account.saldo_actual
    if (mov.categoria === "saldo_inicial" || mov.categoria === "ajuste_saldo") {
      continue;
    }

    const applyAccountDelta = (
      entry: { usd: number; ves: number; account: CashAccount },
      sign: 1 | -1,
    ) => {
      const effectiveRate = mov.tasa_aplicada > 0 ? mov.tasa_aplicada : safeRate;
      if (entry.account.moneda === "USD") {
        entry.usd = roundCurrency(entry.usd + sign * mov.monto_usd);
        entry.ves = roundCurrency(entry.usd * safeRate);
      } else {
        const deltaVes =
          mov.moneda === "VES" ? mov.monto : roundCurrency(mov.monto_usd * effectiveRate);
        entry.ves = roundCurrency(entry.ves + sign * deltaVes);
        entry.usd = roundCurrency(entry.ves / safeRate);
      }
    };

    const origin = accountBalances.get(mov.caja_cuenta_id);

    if (mov.tipo === "ingreso") {
      if (origin) applyAccountDelta(origin, 1);
    } else if (mov.tipo === "egreso") {
      if (origin) applyAccountDelta(origin, -1);
    } else if (mov.tipo === "transferencia") {
      const dest = mov.caja_destino_id
        ? accountBalances.get(mov.caja_destino_id)
        : null;

      if (origin) applyAccountDelta(origin, -1);
      if (dest) applyAccountDelta(dest, 1);
    }
  }

  const updatedAccounts: CashAccount[] = [];
  let consolidatedTotalUsd = 0;

  for (const item of accountBalances.values()) {
    const updated: CashAccount = {
      ...item.account,
      saldo_actual_usd: item.usd,
      saldo_actual_ves: item.ves,
    };
    updatedAccounts.push(updated);
    consolidatedTotalUsd += item.usd;
  }

  const consolidatedTotalVes = roundCurrency(consolidatedTotalUsd * safeRate);

  return {
    accounts: updatedAccounts,
    consolidatedTotalUsd: roundCurrency(consolidatedTotalUsd),
    consolidatedTotalVes,
    pendingExpensesCount: pendingCount,
    pendingExpensesTotalUsd: roundCurrency(pendingTotalUsd),
  };
}

/**
 * Filters movements list by account, movement type, category, or status.
 */
export function filterCashMovements(
  movements: CashFlowMovement[],
  filters: CashFlowFilterParams,
): CashFlowMovement[] {
  return movements.filter((mov) => {
    if (filters.accountId) {
      const matchesOrigin = mov.caja_cuenta_id === filters.accountId;
      const matchesDest = mov.caja_destino_id === filters.accountId;
      if (!matchesOrigin && !matchesDest) return false;
    }

    if (filters.tipo && mov.tipo !== filters.tipo) {
      return false;
    }

    if (filters.categoria && mov.categoria !== filters.categoria) {
      return false;
    }

    if (filters.estado && mov.estado !== filters.estado) {
      return false;
    }

    if (filters.dateFrom && mov.fecha < filters.dateFrom) {
      return false;
    }

    if (filters.dateTo && mov.fecha > filters.dateTo) {
      return false;
    }

    return true;
  });
}

/**
 * Validates a movement before creation or transfer.
 */
export function validateCashMovement(movement: Partial<CashFlowMovement>): {
  isValid: boolean;
  error: string | null;
} {
  if (!movement.caja_cuenta_id) {
    return { isValid: false, error: "Debe seleccionar una cuenta o caja de origen." };
  }

  if (!movement.monto || movement.monto <= 0) {
    return { isValid: false, error: "El monto debe ser mayor a cero." };
  }

  if (movement.tipo === "transferencia") {
    if (!movement.caja_destino_id) {
      return { isValid: false, error: "Debe seleccionar una caja o cuenta de destino." };
    }
    if (movement.caja_cuenta_id === movement.caja_destino_id) {
      return {
        isValid: false,
        error: "La caja de destino debe ser diferente a la de origen.",
      };
    }
  }

  return { isValid: true, error: null };
}

export interface CashMovementDateGroup {
  dateKey: string;
  label: string;
  totalIngresosUsd: number;
  totalEgresosUsd: number;
  totalIngresosCuenta: number;
  totalEgresosCuenta: number;
  movements: CashFlowMovement[];
}

const SPANISH_MONTHS_SHORT = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

function formatCashDateGroupLabel(
  dateKey: string,
  todayKey: string,
  yesterdayKey: string,
): string {
  if (dateKey === todayKey) return "Hoy";
  if (dateKey === yesterdayKey) return "Ayer";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey || "Sin fecha";
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = SPANISH_MONTHS_SHORT[monthIdx] ?? match[2];
  return `${day} ${monthLabel} ${year}`;
}

/**
 * Groups cash movements by calendar date (YYYY-MM-DD), ordered newest first.
 */
export function groupMovementsByDate(
  movements: CashFlowMovement[],
  referenceDate: Date = new Date(),
  accountId?: string,
): CashMovementDateGroup[] {
  if (movements.length === 0) return [];

  const todayKey = formatDateYmd(referenceDate);
  const yesterdayKey = subtractDays(todayKey, 1);

  const grouped = new Map<string, CashFlowMovement[]>();

  for (const mov of movements) {
    const key = toDateOnly(mov.fecha || mov.created_at) || "sin-fecha";
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(mov);
    } else {
      grouped.set(key, [mov]);
    }
  }

  const sortedKeys = Array.from(grouped.keys()).sort((a, b) => b.localeCompare(a));

  return sortedKeys.map((dateKey) => {
    const items = grouped.get(dateKey) ?? [];
    items.sort((a, b) => {
      const timeA = a.created_at || a.fecha;
      const timeB = b.created_at || b.fecha;
      return timeB.localeCompare(timeA);
    });

    let totalIngresosUsd = 0;
    let totalEgresosUsd = 0;
    let totalIngresosCuenta = 0;
    let totalEgresosCuenta = 0;

    for (const mov of items) {
      if (mov.estado === "rechazado") continue;
      if (mov.tipo === "ingreso") {
        totalIngresosUsd = roundCurrency(totalIngresosUsd + mov.monto_usd);
      } else if (mov.tipo === "egreso") {
        totalEgresosUsd = roundCurrency(totalEgresosUsd + mov.monto_usd);
      }

      if (accountId) {
        const isIncoming =
          mov.tipo === "ingreso" ||
          (mov.tipo === "transferencia" && mov.caja_destino_id === accountId);
        if (isIncoming) {
          totalIngresosCuenta = roundCurrency(totalIngresosCuenta + mov.monto);
        } else {
          totalEgresosCuenta = roundCurrency(totalEgresosCuenta + mov.monto);
        }
      }
    }

    return {
      dateKey,
      label: formatCashDateGroupLabel(dateKey, todayKey, yesterdayKey),
      totalIngresosUsd,
      totalEgresosUsd,
      totalIngresosCuenta,
      totalEgresosCuenta,
      movements: items,
    };
  });
}

export interface InstallmentProgress {
  totalCuotas: number;
  cuotasPagadas: number;
  proximaCuotaNumero: number;
  montoPorCuotaUsd: number;
  progresoPct: number;
}

export function calculateInstallmentProgress(
  payable: AccountPayable,
  paymentsCount = 0,
): InstallmentProgress {
  const totalCuotas = Math.max(1, payable.numero_cuotas ?? 1);
  const isPaid = payable.estado === "pagado" || payable.saldo_pendiente_usd <= 0.01;
  const cuotasPagadas = isPaid
    ? totalCuotas
    : paymentsCount > 0
      ? Math.min(totalCuotas, paymentsCount)
      : Math.min(
          totalCuotas - 1,
          Math.floor(
            (payable.monto_pagado_usd / Math.max(0.01, payable.monto_total_usd)) *
              totalCuotas,
          ),
        );
  const proximaCuotaNumero = Math.min(totalCuotas, cuotasPagadas + 1);
  const montoPorCuotaUsd = roundCurrency(payable.monto_total_usd / totalCuotas);
  const progresoPct =
    payable.monto_total_usd > 0
      ? Math.min(
          100,
          Math.round((payable.monto_pagado_usd / payable.monto_total_usd) * 100),
        )
      : 0;

  return {
    totalCuotas,
    cuotasPagadas,
    proximaCuotaNumero,
    montoPorCuotaUsd,
    progresoPct,
  };
}

export interface PendingCommitmentsSummary {
  items: AccountPayable[];
  totalPorPagarUsd: number;
  totalPorCobrarUsd: number;
  overdueCount: number;
}

export function summarizePendingCommitments(
  payables: AccountPayable[],
): PendingCommitmentsSummary {
  const pending = payables.filter(
    (p) =>
      p.estado !== "pagado" &&
      p.estado !== "anulado" &&
      p.saldo_pendiente_usd > 0.01,
  );

  const items = [...pending].sort((a, b) => {
    const aOverdue = a.estado === "vencido" ? 0 : 1;
    const bOverdue = b.estado === "vencido" ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    return (a.fecha_vencimiento || "").localeCompare(b.fecha_vencimiento || "");
  });

  let totalPorPagarUsd = 0;
  let totalPorCobrarUsd = 0;
  let overdueCount = 0;

  for (const item of items) {
    if (item.tipo === "ingreso") {
      totalPorCobrarUsd = roundCurrency(totalPorCobrarUsd + item.saldo_pendiente_usd);
    } else {
      totalPorPagarUsd = roundCurrency(totalPorPagarUsd + item.saldo_pendiente_usd);
    }
    if (item.estado === "vencido") {
      overdueCount += 1;
    }
  }

  return {
    items,
    totalPorPagarUsd,
    totalPorCobrarUsd,
    overdueCount,
  };
}
