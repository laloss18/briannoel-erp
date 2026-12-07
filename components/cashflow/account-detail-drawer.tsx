"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Coins,
  Pencil,
  Receipt,
  Trash2,
  Wallet,
} from "lucide-react";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { formatCashCategoryLabel, groupMovementsByDate } from "@/lib/domain/cashflow";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatUsd, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, CashFlowMovement } from "@/types";

export interface AccountDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  account: CashAccount | null;
  movements?: CashFlowMovement[];
  onSelectMovement?: (movement: CashFlowMovement) => void;
  onEditAccount?: (account: CashAccount) => void;
  onDeleteAccount?: (account: CashAccount) => void;
}

const ACCOUNT_TYPE_LABELS: Record<CashAccount["tipo"], string> = {
  efectivo_usd: "Efectivo",
  efectivo_ves: "Efectivo",
  banco_ves: "Banco",
  cuenta_usd: "Billetera",
};

const ACCOUNT_ICONS: Record<CashAccount["tipo"], typeof Banknote> = {
  efectivo_usd: Banknote,
  efectivo_ves: Coins,
  banco_ves: Building2,
  cuenta_usd: Wallet,
};

type AccountMovementFilter = "todos" | "ingresos" | "egresos";

function formatAccountCurrency(amount: number, moneda: CashAccount["moneda"]): string {
  if (moneda === "USD") return formatUsd(amount);
  if (moneda === "VES") return formatVes(amount);
  return `€${amount.toFixed(2)}`;
}

export function AccountDetailDrawer({
  open,
  onClose,
  account,
  movements = [],
  onSelectMovement,
  onEditAccount,
  onDeleteAccount,
}: AccountDetailDrawerProps) {
  const { currencyRef, formatRef } = useCurrencyRef();
  const [movementFilter, setMovementFilter] = useState<AccountMovementFilter>("todos");

  const accountMovements = useMemo(() => {
    if (!account) return [];
    return movements.filter(
      (m) => m.caja_cuenta_id === account.id || m.caja_destino_id === account.id,
    );
  }, [account, movements]);

  const filteredAccountMovements = useMemo(() => {
    if (!account) return [];
    return accountMovements.filter((m) => {
      const isIncoming =
        m.tipo === "ingreso" || (m.tipo === "transferencia" && m.caja_destino_id === account.id);
      if (movementFilter === "ingresos") return isIncoming;
      if (movementFilter === "egresos") return !isIncoming;
      return true;
    });
  }, [account, accountMovements, movementFilter]);

  const groupedMovements = useMemo(
    () => (account ? groupMovementsByDate(filteredAccountMovements, new Date(), account.id) : []),
    [account, filteredAccountMovements],
  );

  if (!account) return null;

  const Icon = ACCOUNT_ICONS[account.tipo] ?? Wallet;

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Icon className="h-4 w-4" aria-hidden />
          </div>
          <span className="font-bold leading-snug break-words">{account.nombre}</span>
        </div>
      }
      headerExtra={
        onDeleteAccount ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onDeleteAccount(account);
            }}
            aria-label="Eliminar cuenta"
            title="Eliminar cuenta"
            className="flex min-h-[44px] min-w-[44px] h-11 w-11 -mr-1.5 items-center justify-center rounded-full text-danger/80 hover:text-danger hover:bg-danger-soft active:scale-95 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        ) : undefined
      }
      className="max-w-md"
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5 text-xs">
        {/* Saldo actual sin cajas anidadas */}
        <div className="flex flex-col items-center justify-center py-1.5 text-center">
          <span className="text-xs font-semibold text-muted">
            Saldo actual
          </span>
          <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-foreground mt-1">
            {account.moneda === "USD"
              ? currencyRef === "EUR"
                ? formatRef(account.saldo_actual_usd)
                : formatUsd(account.saldo_actual_usd)
              : formatVes(account.saldo_actual_ves)}
          </span>
          <span className="text-xs font-medium font-mono tabular-nums text-muted mt-0.5">
            {account.moneda === "USD"
              ? `≈ ${formatVes(account.saldo_actual_ves)}`
              : `≈ ${formatRef(account.saldo_actual_usd)}`}
          </span>
        </div>

        {/* Metadatos limpios */}
        <div className="flex flex-col gap-2.5 py-3 border-y border-border/60">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted font-medium">Tipo de cuenta</span>
            <span className="font-bold text-foreground">
              {ACCOUNT_TYPE_LABELS[account.tipo] ?? account.tipo}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-muted font-medium">Moneda principal</span>
            <span className="font-bold text-foreground">{account.moneda}</span>
          </div>
        </div>

        {/* Sección: Movimientos vinculados a esta cuenta */}
        <div className="flex flex-col gap-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">
            Movimientos de esta cuenta
          </span>

          {accountMovements.length > 0 && (
            <CapsuleToggle<"todos" | "ingresos" | "egresos">
              size="sm"
              fullWidth
              ariaLabel="Filtrar movimientos por tipo"
              value={movementFilter}
              onChange={setMovementFilter}
              options={[
                { value: "todos", label: "Todos" },
                {
                  value: "ingresos",
                  label: "Ingresos",
                  icon: <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden />,
                },
                {
                  value: "egresos",
                  label: "Egresos",
                  icon: <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />,
                },
              ]}
            />
          )}

          {groupedMovements.length === 0 ? (
            <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-surface-muted/30 py-6 px-4 text-center text-muted">
              <Receipt className="h-6 w-6 stroke-1 text-muted/60 mb-1.5" aria-hidden />
              <p className="text-xs font-semibold text-foreground/80">
                Sin movimientos vinculados
              </p>
              <p className="text-xs text-subtle mt-0.5">
                Los ingresos, egresos y transferencias de esta cuenta aparecerán aquí.
              </p>
            </div>
          ) : (
            <div className="flex h-60 flex-col gap-3.5 overflow-y-auto pr-0.5">
              {groupedMovements.map((group) => (
                <div
                  key={group.dateKey}
                  className="flex flex-col gap-1.5 pt-3 border-t border-border/40 first:pt-0 first:border-t-0"
                >
                  <div className="flex items-center justify-between gap-2 px-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted">
                      {group.label}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums">
                      {group.totalIngresosCuenta > 0 && (
                        <span className="text-success">
                          +{formatAccountCurrency(group.totalIngresosCuenta, account.moneda)}
                        </span>
                      )}
                      {group.totalEgresosCuenta > 0 && (
                        <span className="text-danger">
                          -{formatAccountCurrency(group.totalEgresosCuenta, account.moneda)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {group.movements.map((mov) => {
                      const isTransfer = mov.tipo === "transferencia";
                      const isIncoming =
                        mov.tipo === "ingreso" ||
                        (isTransfer && mov.caja_destino_id === account.id);
                      const MovementIcon = isTransfer
                        ? ArrowLeftRight
                        : isIncoming
                          ? ArrowDownLeft
                          : ArrowUpRight;

                      const categoryLabel = formatCashCategoryLabel(mov.categoria);
                      const amountStr = formatAccountCurrency(mov.monto, mov.moneda);

                      return (
                        <button
                          key={mov.id}
                          type="button"
                          onClick={() => onSelectMovement?.(mov)}
                          className="flex min-h-[48px] w-full items-center justify-between gap-2.5 rounded-xl border border-border/70 bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-muted/70 active:scale-[0.99] cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                                isTransfer
                                  ? "bg-primary/10 text-primary"
                                  : isIncoming
                                    ? "bg-success-soft text-success"
                                    : "bg-danger-soft text-danger",
                              )}
                            >
                              <MovementIcon className="h-4 w-4" aria-hidden />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="block text-xs font-bold text-foreground break-words">
                                {categoryLabel}
                              </span>
                              {mov.notas || mov.referencia ? (
                                <span className="block text-xs text-muted break-words">
                                  {mov.notas || `Ref: ${mov.referencia}`}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={cn(
                                "block font-mono text-xs font-extrabold tabular-nums",
                                isTransfer
                                  ? isIncoming
                                    ? "text-success"
                                    : "text-primary"
                                  : isIncoming
                                    ? "text-success"
                                    : "text-foreground",
                              )}
                            >
                              {isIncoming ? "+" : "-"}
                              {amountStr}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Acciones inferiores unificadas */}
        <div className={cn("grid gap-3 pt-2 border-t border-border/60", onEditAccount ? "grid-cols-2" : "grid-cols-1")}>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onClose}
          >
            Cerrar
          </Button>

          {onEditAccount && (
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => {
                onClose();
                onEditAccount(account);
              }}
            >
              <Pencil className="h-4 w-4 mr-1.5" aria-hidden />
              <span>Editar</span>
            </Button>
          )}
        </div>
      </div>
    </SheetDrawer>
  );
}
