"use client";

import { Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/ui/pill";
import { formatUsd, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, InstallmentFrequency } from "@/types";

const FREQUENCY_LABELS: Record<InstallmentFrequency, string> = {
  unica: "Única",
  semanal: "Semanal",
  quincenal: "Quincenal",
  mensual: "Mensual",
};

export interface CreditPaymentPlanCardProps {
  parsedMonto: number;
  financedUsd: number;
  perInstallmentUsd: number;
  currencySymbol: string;
  inicialStr: string;
  onInicialStrChange: (value: string) => void;
  inicialUsd: number;
  accounts: CashAccount[];
  selectedAccount: CashAccount | null | undefined;
  isAccountPopoverOpen: boolean;
  onToggleAccountPopover: () => void;
  onCloseAccountPopover: () => void;
  onSelectAccount: (accountId: string) => void;
  numeroCuotas: number;
  onNumeroCuotasChange: (cuotas: number) => void;
  frecuenciaCuotas: InstallmentFrequency;
  onFrecuenciaCuotasChange: (freq: InstallmentFrequency) => void;
}

/**
 * Structured credit payment plan card (initial down payment, account selector,
 * installment count, frequency, and calculated summary) for ExpenseForm.
 */
export function CreditPaymentPlanCard({
  parsedMonto,
  financedUsd,
  perInstallmentUsd,
  currencySymbol,
  inicialStr,
  onInicialStrChange,
  inicialUsd,
  accounts,
  selectedAccount,
  isAccountPopoverOpen,
  onToggleAccountPopover,
  onCloseAccountPopover,
  onSelectAccount,
  numeroCuotas,
  onNumeroCuotasChange,
  frecuenciaCuotas,
  onFrecuenciaCuotasChange,
}: CreditPaymentPlanCardProps) {
  const handleSelectInstallments = (next: number) => {
    onNumeroCuotasChange(next);
    if (next > 1 && frecuenciaCuotas === "unica") {
      onFrecuenciaCuotasChange("quincenal");
    } else if (next === 1) {
      onFrecuenciaCuotasChange("unica");
    }
  };

  return (
    <div className="rounded-2xl border border-border/80 bg-surface p-3 shadow-2xs flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-foreground">Plan de pagos</span>
        {parsedMonto > 0 && (
          <span className="text-xs font-mono font-semibold text-muted tabular-nums">
            Financiado: <strong className="text-foreground">{formatUsd(financedUsd)}</strong>
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <label htmlFor="expense-inicial" className="text-xs font-semibold text-muted">
          Inicial ({currencySymbol})
        </label>
        <Input
          id="expense-inicial"
          inputMode="decimal"
          value={inicialStr}
          onChange={(e) => onInicialStrChange(e.target.value)}
          placeholder="0,00"
          aria-label="Valor de la inicial"
          className="font-mono tabular-nums min-h-[44px] h-11 sm:h-9 sm:min-h-[36px] text-xs max-w-[140px] text-right"
        />
      </div>

      {inicialUsd > 0.01 && (
        <div className="relative w-full">
          <Pill
            icon={<Wallet className="h-3.5 w-3.5" />}
            label={
              selectedAccount
                ? `Inicial en: ${selectedAccount.nombre}`
                : "Cuenta de la inicial"
            }
            active={isAccountPopoverOpen}
            onClick={onToggleAccountPopover}
            aria-label="Seleccionar cuenta de la inicial"
            className="w-full justify-between"
          />
          {isAccountPopoverOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 right-0 top-full z-40 mt-1 max-h-52 overflow-y-auto rounded-2xl border border-border bg-surface p-1 shadow-popover animate-in fade-in-0 zoom-in-95 duration-100"
            >
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onSelectAccount(acc.id);
                    onCloseAccountPopover();
                  }}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between w-full px-3 py-2 text-xs rounded-xl font-medium transition-colors text-left cursor-pointer",
                    selectedAccount?.id === acc.id
                      ? "bg-primary/10 text-primary font-bold"
                      : "hover:bg-surface-muted text-foreground",
                  )}
                >
                  <span className="break-words">{acc.nombre}</span>
                  <span className="text-xs font-mono tabular-nums text-muted shrink-0 ml-2">
                    {acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="expense-cuotas" className="text-xs font-semibold text-muted">
            Cantidad de cuotas
          </label>
          <Input
            id="expense-cuotas"
            inputMode="numeric"
            value={String(numeroCuotas)}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "");
              const next = digits ? Math.max(1, Math.min(60, Number(digits))) : 1;
              handleSelectInstallments(next);
            }}
            aria-label="Cantidad de cuotas"
            className="font-mono tabular-nums min-h-[44px] h-11 sm:h-8 sm:min-h-[32px] text-xs max-w-[76px] text-center"
          />
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 6].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={numeroCuotas === n}
              onClick={() => handleSelectInstallments(n)}
              className={cn(
                "min-h-[44px] sm:min-h-[36px] rounded-xl text-xs font-bold font-mono tabular-nums border transition-colors cursor-pointer",
                numeroCuotas === n
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-surface-muted text-foreground border-border/60 hover:bg-surface-hover",
              )}
            >
              {n}x
            </button>
          ))}
        </div>
      </div>

      {numeroCuotas > 1 && (
        <div className="grid grid-cols-3 gap-1.5">
          {(["semanal", "quincenal", "mensual"] as const).map((freq) => (
            <button
              key={freq}
              type="button"
              aria-pressed={frecuenciaCuotas === freq}
              onClick={() => onFrecuenciaCuotasChange(freq)}
              className={cn(
                "min-h-[44px] sm:min-h-[34px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer",
                frecuenciaCuotas === freq
                  ? "bg-primary-soft text-primary border-primary-border"
                  : "bg-surface text-muted border-border/60 hover:text-foreground",
              )}
            >
              {FREQUENCY_LABELS[freq]}
            </button>
          ))}
        </div>
      )}

      {parsedMonto > 0 && (
        <p className="text-xs font-mono font-semibold text-muted text-center pt-1 border-t border-border/40 tabular-nums">
          {numeroCuotas > 1
            ? `${numeroCuotas} cuotas (${FREQUENCY_LABELS[frecuenciaCuotas].toLowerCase()}) de ${formatUsd(perInstallmentUsd)}`
            : `1 cuota única de ${formatUsd(financedUsd)}`}
        </p>
      )}
    </div>
  );
}
