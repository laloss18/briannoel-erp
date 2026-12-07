"use client";

import { useState } from "react";
import {
  ArrowRight,
  Banknote,
  Building2,
  ChevronDown,
  Coins,
  Plus,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount } from "@/types";

export interface AccountBalancesCardsProps {
  accounts: CashAccount[];
  consolidatedTotalUsd: number;
  consolidatedTotalVes: number;
  pendingExpensesCount: number;
  pendingExpensesTotalUsd: number;
  onSelectAccount?: (account: CashAccount) => void;
  onSelectPendingTab?: () => void;
  onOpenNewAccount?: () => void;
  onEditAccount?: (account: CashAccount) => void;
}

const ACCOUNT_ICONS: Record<CashAccount["tipo"], typeof Banknote> = {
  efectivo_usd: Banknote,
  efectivo_ves: Coins,
  banco_ves: Building2,
  cuenta_usd: Wallet,
};

const ACCOUNT_TYPE_LABELS: Record<CashAccount["tipo"], string> = {
  efectivo_usd: "Efectivo",
  efectivo_ves: "Efectivo",
  banco_ves: "Banco",
  cuenta_usd: "Billetera",
};

export function AccountBalancesCards({
  accounts,
  consolidatedTotalUsd,
  consolidatedTotalVes,
  pendingExpensesCount,
  pendingExpensesTotalUsd,
  onSelectAccount,
  onSelectPendingTab,
  onOpenNewAccount,
}: AccountBalancesCardsProps) {
  const { currencyRef, formatRef } = useCurrencyRef();
  const [isAccountsOpen, setIsAccountsOpen] = useState(false);
  const activeAccountsCount = accounts.filter((a) => a.activo).length;

  return (
    <div className="flex flex-col gap-3.5 sm:gap-4">
      {/* Editorial Bento Treasury Banner */}
      <Card className="p-4 sm:p-5 border-border/90 bg-surface shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft border border-primary-border/70 text-primary">
              <Wallet className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-subtle block">
                Tesorería Consolidada
              </span>
              <span className="text-xs font-medium text-muted block">
                Resumen multi-caja en tiempo real
              </span>
            </div>
          </div>

          {pendingExpensesCount > 0 && (
            <button
              type="button"
              onClick={onSelectPendingTab}
              className="group flex min-h-[44px] items-center justify-between gap-2.5 rounded-xl border border-warning-border bg-warning-soft hover:bg-warning-border/40 active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out px-3.5 py-2 text-xs font-semibold text-warning cursor-pointer text-left w-full sm:w-auto"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="h-4 w-4 shrink-0 text-warning" aria-hidden />
                <span className="text-xs font-semibold">
                  {pendingExpensesCount} gasto{pendingExpensesCount > 1 ? "s" : ""} de ruta pendiente{pendingExpensesCount > 1 ? "s" : ""} ({formatRef(pendingExpensesTotalUsd)})
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-bold text-xs shrink-0 ml-1 text-warning">
                <span>Revisar</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </button>
          )}
        </div>

        {/* Balanced Bento Split */}
        <div className="mt-3.5 pt-3.5 border-t border-border/60 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle block">
              Saldo Total {currencyRef}
            </span>
            <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold font-mono tabular-nums tracking-tight text-foreground mt-0.5 block">
              {formatRef(consolidatedTotalUsd)}
            </span>
          </div>

          <div className="min-w-0 sm:pl-4 sm:border-l sm:border-border/60">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle block">
              Equivalente VES
            </span>
            <span className="text-lg sm:text-2xl lg:text-3xl font-bold font-mono tabular-nums tracking-tight text-foreground/90 mt-0.5 block">
              {formatVes(consolidatedTotalVes)}
            </span>
          </div>

          <div className="col-span-2 sm:col-span-1 pt-2.5 border-t border-border/50 sm:pt-0 sm:border-t-0 sm:pl-4 sm:border-l sm:border-border/60 flex items-center justify-between sm:block min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle block">
              Cuentas Activas
            </span>
            <span className="text-lg sm:text-2xl lg:text-3xl font-extrabold font-mono tabular-nums tracking-tight text-foreground sm:mt-0.5 block">
              {activeAccountsCount}
            </span>
          </div>
        </div>
        {/* Dropdown Toggle Bar for Accounts */}
        <div className="mt-3 pt-3 border-t border-border/60 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsAccountsOpen((prev) => !prev)}
            aria-expanded={isAccountsOpen}
            className="min-h-[44px] sm:min-h-[36px] -ml-2 px-2.5 text-xs font-semibold text-primary hover:bg-primary-soft/60 gap-1.5"
          >
            <span>{isAccountsOpen ? "Ocultar cuentas" : `Ver cuentas (${accounts.length})`}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${isAccountsOpen ? "rotate-180" : ""}`}
              aria-hidden
            />
          </Button>

          {onOpenNewAccount && (
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={onOpenNewAccount}
              className="rounded-full px-3.5 min-h-[44px] sm:min-h-[36px]"
            >
              <Plus className="h-3.5 w-3.5 text-primary" aria-hidden />
              <span>Crear Cuenta</span>
            </Button>
          )}
        </div>

        {/* Collapsible Account Cards Dropdown */}
        {isAccountsOpen && (
          <div className="mt-3 pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
            {accounts.map((acc) => {
              const Icon = ACCOUNT_ICONS[acc.tipo] ?? Wallet;
              const typeLabel = ACCOUNT_TYPE_LABELS[acc.tipo] ?? acc.moneda;

              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onSelectAccount?.(acc)}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface-muted/35 hover:bg-surface-muted/70 hover:border-border-strong p-3 text-left transition-[border-color,background-color,transform] duration-150 ease-out active:scale-[0.985] cursor-pointer min-h-[56px]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-primary border border-border/70 shadow-2xs">
                      <Icon className="h-4 w-4" aria-hidden />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-foreground leading-snug break-words">
                        {acc.nombre}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-xs font-medium text-muted">
                          {typeLabel}
                        </span>
                        {acc.es_predeterminada && (
                          <Badge tone="primary" size="micro" className="shrink-0">
                            Principal
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-sm sm:text-base font-extrabold font-mono tabular-nums tracking-tight text-foreground block">
                      {acc.moneda === "USD"
                        ? currencyRef === "EUR"
                          ? formatRef(acc.saldo_actual_usd)
                          : formatUsd(acc.saldo_actual_usd)
                        : formatVes(acc.saldo_actual_ves)}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-muted block mt-0.5">
                      {acc.moneda === "USD"
                        ? `≈ ${formatVes(acc.saldo_actual_ves)}`
                        : `≈ ${formatRef(acc.saldo_actual_usd)}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
