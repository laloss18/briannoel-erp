import { roundCurrency } from "@/types";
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
  pago_proveedor: "Pago a Proveedor",
  reembolso_cliente: "Reembolso a Cliente",
  reembolso_gasto: "Devolución / Reintegro de Gasto",
  saldo_inicial: "Saldo Inicial de Cuenta",
  ajuste: "Ajuste / Transferencia",
  otro: "Otro Gasto",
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
    id: "reembolso_gasto",
    nombre: "Devolución / Reintegro de Gasto",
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
    nombre: "Pago a Proveedor",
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

    const origin = accountBalances.get(mov.caja_cuenta_id);

    if (mov.tipo === "ingreso") {
      if (origin) {
        if (origin.account.moneda === "USD") {
          origin.usd = roundCurrency(origin.usd + mov.monto_usd);
          origin.ves = roundCurrency(origin.usd * safeRate);
        } else {
          origin.ves = roundCurrency(origin.ves + mov.monto);
          origin.usd = roundCurrency(origin.ves / safeRate);
        }
      }
    } else if (mov.tipo === "egreso") {
      if (origin) {
        if (origin.account.moneda === "USD") {
          origin.usd = roundCurrency(origin.usd - mov.monto_usd);
          origin.ves = roundCurrency(origin.usd * safeRate);
        } else {
          origin.ves = roundCurrency(origin.ves - mov.monto);
          origin.usd = roundCurrency(origin.ves / safeRate);
        }
      }
    } else if (mov.tipo === "transferencia") {
      const dest = mov.caja_destino_id
        ? accountBalances.get(mov.caja_destino_id)
        : null;

      // Debit origin
      if (origin) {
        if (origin.account.moneda === "USD") {
          origin.usd = roundCurrency(origin.usd - mov.monto_usd);
          origin.ves = roundCurrency(origin.usd * safeRate);
        } else {
          origin.ves = roundCurrency(origin.ves - mov.monto);
          origin.usd = roundCurrency(origin.ves / safeRate);
        }
      }

      // Credit destination
      if (dest) {
        if (dest.account.moneda === "USD") {
          dest.usd = roundCurrency(dest.usd + mov.monto_usd);
          dest.ves = roundCurrency(dest.usd * safeRate);
        } else {
          // If destination is VES, convert USD equivalent to VES
          const creditedVes =
            mov.moneda === "VES" ? mov.monto : roundCurrency(mov.monto_usd * safeRate);
          dest.ves = roundCurrency(dest.ves + creditedVes);
          dest.usd = roundCurrency(dest.ves / safeRate);
        }
      }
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
