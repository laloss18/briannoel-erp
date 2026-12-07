"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { IdChip } from "@/components/ui/id-chip";
import { formatCashCategoryLabel } from "@/lib/domain/cashflow";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatDate, formatTime, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, CashFlowMovement, Profile } from "@/types";

export interface CashMovementCardProps {
  movement: CashFlowMovement;
  originAccount?: CashAccount;
  destAccount?: CashAccount | null;
  operator?: Profile;
  canApprove?: boolean;
  currentExchangeRate?: number;
  onSelectMovement?: (movement: CashFlowMovement) => void;
}

export function CashMovementCard({
  movement,
  originAccount,
  destAccount,
  currentExchangeRate = 40,
  onSelectMovement,
}: CashMovementCardProps) {
  const { formatRef } = useCurrencyRef();
  const isIncome = movement.tipo === "ingreso";
  const isExpense = movement.tipo === "egreso";

  const rate = movement.tasa_aplicada > 0 ? movement.tasa_aplicada : currentExchangeRate;
  const montoVes =
    movement.moneda === "VES"
      ? movement.monto
      : movement.monto_usd * (rate > 0 ? rate : 1);

  return (
    <Card
      onClick={() => onSelectMovement?.(movement)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectMovement?.(movement);
        }
      }}
      className={cn(
        "p-3.5 rounded-2xl border border-border/80 bg-surface hover:border-border-strong hover:shadow-xs transition-[border-color,box-shadow] duration-150 ease-out cursor-pointer flex flex-col gap-2.5 overflow-hidden min-w-0",
      )}
    >
      {/* Fila 1: Icono + Título + Cuenta (izq) y Montos (der) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              isIncome
                ? "bg-success-soft text-success"
                : isExpense
                  ? "bg-danger-soft text-danger"
                  : "bg-primary-soft text-primary",
            )}
          >
            {isIncome ? (
              <ArrowDownLeft className="h-4 w-4" aria-hidden />
            ) : isExpense ? (
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            ) : (
              <ArrowLeftRight className="h-4 w-4" aria-hidden />
            )}
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <h4
              className="text-sm font-bold text-foreground leading-snug break-words"
              title={formatCashCategoryLabel(movement.categoria)}
            >
              {formatCashCategoryLabel(movement.categoria)}
            </h4>
            <p className="text-xs font-medium text-muted leading-snug break-words mt-0.5">
              {originAccount?.nombre ?? "Cuenta origen"}
              {destAccount ? (
                <span className="text-primary font-semibold"> &rarr; {destAccount.nombre}</span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0 pt-0.5">
          <span
            className={cn(
              "text-sm sm:text-base font-bold font-mono tabular-nums tracking-tight block",
              isIncome ? "text-success" : isExpense ? "text-danger" : "text-primary",
            )}
          >
            {isIncome ? "+" : isExpense ? "-" : ""}
            {formatRef(movement.monto_usd)}
          </span>
          <span className="text-xs font-medium font-mono tabular-nums text-subtle block leading-none mt-1 whitespace-nowrap">
            ≈ {formatVes(montoVes)}
          </span>
        </div>
      </div>

      {/* Fila 2: Fecha/Hora y Referencia */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs text-muted">
        <span className="font-mono tabular-nums text-subtle font-medium">
          {formatDate(movement.fecha)} {formatTime(movement.fecha)}
        </span>
        {movement.referencia && (
          <IdChip tone="neutral" className="shrink-0">
            Ref: {movement.referencia}
          </IdChip>
        )}
      </div>

      {/* Fila 3 opcional: Descripción a lo ancho completo */}
      {movement.notas && (
        <div className="text-xs text-muted bg-surface-muted/60 rounded-xl px-2.5 py-1.5 w-full">
          <p className="leading-relaxed break-words">{movement.notas}</p>
        </div>
      )}
    </Card>
  );
}
