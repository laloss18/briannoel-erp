"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Banknote,
  Pencil,
  Trash2,
  Building2,
  Calendar,
  User,
  Hash,
  FileText,
} from "lucide-react";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { Button } from "@/components/ui/button";
import { formatCashCategoryLabel } from "@/lib/domain/cashflow";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatDate, formatTime, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, CashFlowMovement, Profile } from "@/types";

export interface MovementDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  movement: CashFlowMovement | null;
  originAccount?: CashAccount;
  destAccount?: CashAccount | null;
  operator?: Profile;
  canApprove?: boolean;
  currentExchangeRate?: number;
  onEditMovement?: (movement: CashFlowMovement) => void;
  onDeleteMovement?: (id: string) => Promise<void>;
}

export function MovementDetailDrawer({
  open,
  onClose,
  movement,
  originAccount,
  destAccount,
  operator,
  canApprove,
  currentExchangeRate = 40,
  onEditMovement,
  onDeleteMovement,
}: MovementDetailDrawerProps) {
  const { formatRef } = useCurrencyRef();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!movement) return null;

  const isIncome = movement.tipo === "ingreso";
  const isExpense = movement.tipo === "egreso";

  const rate = movement.tasa_aplicada > 0 ? movement.tasa_aplicada : currentExchangeRate;
  const montoVes =
    movement.moneda === "VES"
      ? movement.monto
      : movement.monto_usd * (rate > 0 ? rate : 1);

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title="Detalle de movimiento"
      headerExtra={
        canApprove && onDeleteMovement && !confirmingDelete ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            aria-label="Borrar movimiento"
            title="Borrar movimiento"
            className="flex min-h-[44px] min-w-[44px] h-11 w-11 -mr-1.5 items-center justify-center rounded-full text-danger/80 hover:text-danger hover:bg-danger-soft active:scale-95 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4 py-1">
        {/* Encabezado Hero: Importe y Equivalente */}
        <div className="flex flex-col items-center justify-center text-center py-2">
          <div
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-2xl mb-2",
              isIncome
                ? "bg-success-soft text-success"
                : isExpense
                  ? "bg-danger-soft text-danger"
                  : "bg-primary-soft text-primary"
            )}
          >
            {isIncome ? (
              <ArrowDownLeft className="h-6 w-6" aria-hidden />
            ) : isExpense ? (
              <ArrowUpRight className="h-6 w-6" aria-hidden />
            ) : (
              <ArrowLeftRight className="h-6 w-6" aria-hidden />
            )}
          </div>

          <h3 className="text-base font-bold text-foreground">
            {formatCashCategoryLabel(movement.categoria)}
          </h3>

          <div
            className={cn(
              "text-3xl font-extrabold font-mono tabular-nums tracking-tight mt-1",
              isIncome
                ? "text-success"
                : isExpense
                  ? "text-danger"
                  : "text-primary"
            )}
          >
            {isIncome ? "+" : isExpense ? "-" : ""}
            {formatRef(movement.monto_usd)}
          </div>

          <p className="text-xs font-semibold font-mono tabular-nums text-muted mt-0.5">
            ≈ {formatVes(montoVes)}
          </p>
        </div>

        {/* Lista de Datos Clave */}
        <div className="flex flex-col divide-y divide-border/60 text-xs">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-muted flex items-center gap-1.5 font-medium">
              <Building2 className="h-3.5 w-3.5 text-muted" aria-hidden />
              Cuenta origen
            </span>
            <span className="font-bold text-foreground text-right">
              {originAccount?.nombre ?? "Cuenta origen"}
            </span>
          </div>

          {destAccount && (
            <div className="flex items-center justify-between py-2.5">
              <span className="text-muted flex items-center gap-1.5 font-medium">
                <Building2 className="h-3.5 w-3.5 text-muted" aria-hidden />
                Cuenta destino
              </span>
              <span className="font-bold text-primary text-right">
                {destAccount.nombre}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between py-2.5">
            <span className="text-muted flex items-center gap-1.5 font-medium">
              <Banknote className="h-3.5 w-3.5 text-muted" aria-hidden />
              Tasa aplicada
            </span>
            <span className="font-bold font-mono tabular-nums text-foreground">
              {formatVes(rate)}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="text-muted flex items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 text-muted" aria-hidden />
              Fecha y hora
            </span>
            <span className="font-semibold font-mono tabular-nums text-foreground">
              {formatDate(movement.fecha)} {formatTime(movement.fecha)}
            </span>
          </div>

          {operator && (
            <div className="flex items-center justify-between py-2.5">
              <span className="text-muted flex items-center gap-1.5 font-medium">
                <User className="h-3.5 w-3.5 text-muted" aria-hidden />
                Registrado por
              </span>
              <span className="font-semibold text-foreground">
                {operator.name}
              </span>
            </div>
          )}

          {movement.referencia && (
            <div className="flex items-center justify-between py-2.5">
              <span className="text-muted flex items-center gap-1.5 font-medium">
                <Hash className="h-3.5 w-3.5 text-muted" aria-hidden />
                Referencia
              </span>
              <span className="font-mono font-bold text-foreground">
                {movement.referencia}
              </span>
            </div>
          )}

          {movement.notas && (
            <div className="flex flex-col gap-1 py-2.5">
              <span className="text-muted flex items-center gap-1.5 font-medium">
                <FileText className="h-3.5 w-3.5 text-muted" aria-hidden />
                Notas u observaciones
              </span>
              <p className="text-xs text-foreground bg-surface-muted/50 p-2.5 rounded-xl whitespace-pre-wrap leading-relaxed">
                {movement.notas}
              </p>
            </div>
          )}
        </div>

        {/* Acciones compactas */}
        <div className="pt-3 border-t border-border/60">
          {canApprove && confirmingDelete && onDeleteMovement ? (
            <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 flex flex-col gap-2">
              <p className="text-xs font-semibold text-danger">
                ¿Eliminar este movimiento de tesorería? El saldo de la cuenta se recalculará automáticamente.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isDeleting}
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={isDeleting}
                  onClick={async () => {
                    try {
                      setIsDeleting(true);
                      await onDeleteMovement(movement.id);
                      setConfirmingDelete(false);
                      onClose();
                    } finally {
                      setIsDeleting(false);
                    }
                  }}
                >
                  {isDeleting ? "Borrando..." : "Confirmar"}
                </Button>
              </div>
            </div>
          ) : canApprove && onEditMovement ? (
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="secondary" size="lg" onClick={onClose}>
                Cerrar
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => {
                  onClose();
                  onEditMovement(movement);
                }}
              >
                <Pencil className="h-4 w-4" aria-hidden />
                <span>Editar</span>
              </Button>
            </div>
          ) : (
            <Button type="button" variant="secondary" size="md" fullWidth onClick={onClose}>
              Cerrar
            </Button>
          )}
        </div>
      </div>
    </SheetDrawer>
  );
}
