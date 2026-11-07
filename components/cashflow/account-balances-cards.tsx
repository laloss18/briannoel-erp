"use client";

import { Building2, Coins, DollarSign, Globe, Pencil, Plus, ShieldAlert, Wallet } from "lucide-react";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount } from "@/types";

export interface AccountBalancesCardsProps {
  accounts: CashAccount[];
  consolidatedTotalUsd: number;
  consolidatedTotalVes: number;
  pendingExpensesCount: number;
  pendingExpensesTotalUsd: number;
  onFilterAccount?: (accountId: string | null) => void;
  selectedAccountId?: string | null;
  onSelectPendingTab?: () => void;
  onOpenNewAccount?: () => void;
  onEditAccount?: (account: CashAccount) => void;
}

const ACCOUNT_ICONS: Record<CashAccount["tipo"], typeof DollarSign> = {
  efectivo_usd: DollarSign,
  efectivo_ves: Coins,
  banco_ves: Building2,
  cuenta_usd: Globe,
};

export function AccountBalancesCards({
  accounts,
  consolidatedTotalUsd,
  consolidatedTotalVes,
  pendingExpensesCount,
  pendingExpensesTotalUsd,
  onFilterAccount,
  selectedAccountId,
  onSelectPendingTab,
  onOpenNewAccount,
  onEditAccount,
}: AccountBalancesCardsProps) {
  const { currencyRef, formatRef } = useCurrencyRef();

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {/* Consolidated Treasury Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-surface to-surface-muted/50 p-4 sm:p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Wallet className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted">
                Tesorería Consolidada
              </span>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                  {formatRef(consolidatedTotalUsd)}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-muted">
                  ≈ {formatVes(consolidatedTotalVes)}
                </span>
              </div>
            </div>
          </div>

          {pendingExpensesCount > 0 && (
            <button
              type="button"
              onClick={onSelectPendingTab}
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 active:scale-[0.98] transition-all px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 cursor-pointer text-left w-full sm:w-auto mt-2 sm:mt-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                <span className="text-xs font-semibold">
                  {pendingExpensesCount} gasto{pendingExpensesCount > 1 ? "s" : ""} de ruta pendiente{pendingExpensesCount > 1 ? "s" : ""} ({formatRef(pendingExpensesTotalUsd)})
                </span>
              </div>
              <span className="underline font-bold text-[11px] shrink-0 ml-1 text-amber-700 dark:text-amber-300">
                Revisar &rarr;
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Account Cards Grid: 2 columns on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {accounts.map((acc) => {
          const Icon = ACCOUNT_ICONS[acc.tipo] ?? Wallet;
          const isSelected = selectedAccountId === acc.id;

          return (
            <div
              key={acc.id}
              className={`group relative flex flex-col justify-between rounded-xl border p-3 sm:p-4 text-left transition-all min-h-[96px] ${
                isSelected
                  ? "border-primary bg-primary/5 shadow-card ring-2 ring-primary/20"
                  : "border-border/80 bg-surface hover:border-border-strong hover:shadow-soft"
              }`}
            >
              <button
                type="button"
                onClick={() => onFilterAccount?.(isSelected ? null : acc.id)}
                className="w-full text-left cursor-pointer flex flex-col justify-between flex-1"
              >
                <div className="flex items-start justify-between gap-1.5 mb-2">
                  <span className="text-xs font-semibold text-foreground/90 line-clamp-2 leading-snug break-words flex-1 min-w-0">
                    {acc.nombre}
                  </span>
                  <div className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted">
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden />
                  </div>
                </div>

                <div>
                  <span className="text-base sm:text-lg font-bold tracking-tight text-foreground block truncate">
                    {acc.moneda === "USD"
                      ? (currencyRef === "EUR" ? formatRef(acc.saldo_actual_usd) : formatUsd(acc.saldo_actual_usd))
                      : formatVes(acc.saldo_actual_ves)}
                  </span>
                  <span className="text-[11px] text-muted block mt-0.5 truncate">
                    {acc.moneda === "USD"
                      ? `≈ ${formatVes(acc.saldo_actual_ves)}`
                      : `≈ ${formatRef(acc.saldo_actual_usd)}`}
                  </span>
                </div>
              </button>

              {/* Edit button in top corner or footer */}
              {onEditAccount && (
                <div className="flex justify-end pt-1.5 mt-1 border-t border-border/40">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditAccount(acc);
                    }}
                    className="flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-primary transition-colors cursor-pointer py-0.5 px-1"
                    title="Editar cuenta y reajustar saldo"
                  >
                    <Pencil className="h-3 w-3" aria-hidden />
                    <span>Editar</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Action card: Create New Account */}
        {onOpenNewAccount && (
          <button
            type="button"
            onClick={onOpenNewAccount}
            className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary p-3 sm:p-4 text-center transition-all cursor-pointer min-h-[96px] ${
              accounts.length % 2 !== 0 ? "col-span-1" : "col-span-2 sm:col-span-1"
            }`}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Plus className="h-4 w-4" aria-hidden />
            </div>
            <span className="text-xs font-bold leading-tight">Crear Cuenta</span>
            <span className="text-[10px] text-muted">Bóveda o Banco</span>
          </button>
        )}
      </div>
    </div>
  );
}
