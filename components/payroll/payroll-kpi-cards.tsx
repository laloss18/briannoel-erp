"use client";

import { useState } from "react";
import { Calendar, Check, FileText, Plus, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatVes } from "@/lib/utils/format";
import type { PayrollDetail, PayrollPeriod, PayrollPeriodStatus } from "@/types";

interface PayrollKpiCardsProps {
  currentPeriod: PayrollPeriod | null;
  activeDetails?: PayrollDetail[];
  totalStaffCount: number;
  exchangeRate: number;
  pendingAdvancesCount: number;
  isOwnerOrAdmin?: boolean;
  isBusy?: boolean;
  onNewPeriod?: () => void;
  onApprove?: (periodId: string) => void;
  onRecalculate?: (periodId: string) => void;
  onDelete?: (periodId: string) => Promise<void> | void;
  onPay?: (period: PayrollPeriod) => void;
  onViewReceipts?: (period: PayrollPeriod) => void;
}

const STEPS: { key: PayrollPeriodStatus; label: string }[] = [
  { key: "borrador", label: "Borrador" },
  { key: "aprobada", label: "Aprobada" },
  { key: "pagada", label: "Pagada" },
];

function getStepIndex(estado: PayrollPeriodStatus): number {
  if (estado === "pagada") return 2;
  if (estado === "aprobada") return 1;
  return 0;
}

export function PayrollKpiCards({
  currentPeriod,
  activeDetails = [],
  totalStaffCount,
  exchangeRate,
  pendingAdvancesCount,
  isOwnerOrAdmin = false,
  isBusy = false,
  onNewPeriod,
  onApprove,
  onDelete,
  onPay,
  onViewReceipts,
}: PayrollKpiCardsProps) {
  const { currencyRef, formatRef } = useCurrencyRef();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!currentPeriod) {
    return (
      <Card className="p-5 bg-surface border border-border/80 shadow-card rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">Sin nómina en curso</p>
            <p className="text-xs text-muted mt-0.5">
              {totalStaffCount} colaboradores en equipo
              {pendingAdvancesCount > 0 ? ` · ${pendingAdvancesCount} anticipos por aprobar` : ""}
            </p>
          </div>
        </div>
        {isOwnerOrAdmin && onNewPeriod && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onNewPeriod}
            className="min-h-[44px] sm:min-h-[38px] px-4 gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden />
            <span>Nuevo Pago</span>
          </Button>
        )}
      </Card>
    );
  }

  const totalPagarUsd = currentPeriod.total_pagar_usd ?? 0;
  const alreadyPaidUsd = currentPeriod.monto_pagado_usd ?? 0;
  const remainingUsd = Math.max(0, totalPagarUsd - alreadyPaidUsd);
  const hasPartialPayments = currentPeriod.estado === "aprobada" && alreadyPaidUsd > 0;
  const totalPagarVes = totalPagarUsd * (exchangeRate > 0 ? exchangeRate : 40);
  const totalComisionesUsd = currentPeriod.total_comisiones_usd ?? 0;
  const totalBaseUsd = currentPeriod.total_base_usd ?? 0;
  const totalAdelantosUsd = currentPeriod.total_adelantos_usd ?? 0;
  const hasCashReversalRisk =
    currentPeriod.estado === "pagada" || alreadyPaidUsd > 0;

  const netAdjustmentsUsd = activeDetails.reduce(
    (sum, d) => sum + (d.bonos_usd || 0) - (d.deducciones_usd || 0),
    0,
  );
  const hasAdjustments = Math.abs(netAdjustmentsUsd) >= 0.01;
  const currentStepIdx = getStepIndex(currentPeriod.estado);

  return (
    <Card className="p-4 sm:p-5 bg-surface border border-border/80 shadow-card rounded-2xl flex flex-col gap-3.5">
      {/* Header row with top-right relocated delete button + clean progress row */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-muted truncate">
                Nómina {currentPeriod.codigo}
              </p>
              <p className="text-xs text-muted font-medium flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                <Calendar className="w-3 h-3 shrink-0" aria-hidden />
                <span className="font-mono tabular-nums">
                  {currentPeriod.fecha_inicio} al {currentPeriod.fecha_fin}
                </span>
                <span>·</span>
                <span className="capitalize">{currentPeriod.tipo_periodo}</span>
              </p>
            </div>
          </div>

          {isOwnerOrAdmin && onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => setConfirmDelete((prev) => !prev)}
              aria-label={`Eliminar pago ${currentPeriod.codigo}`}
              title="Eliminar pago de nómina"
              className="min-h-[44px] min-w-[44px] px-0 rounded-full text-muted hover:text-danger hover:bg-danger-soft shrink-0"
            >
              <Trash2 className="w-4 h-4" aria-hidden />
            </Button>
          )}
        </div>

        {/* 3-step compact progress in its own clean row */}
        <ol
          aria-label="Progreso de nómina"
          className="inline-flex items-center gap-1 self-start rounded-full bg-surface-muted/70 border border-border/70 px-2 py-1 text-xs"
        >
          {STEPS.map((step, idx) => {
            const isCurrent = idx === currentStepIdx;
            const isDone = idx < currentStepIdx;
            return (
              <li key={step.key} className="inline-flex items-center gap-1">
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full font-semibold transition-colors",
                    isCurrent && currentPeriod.estado === "pagada"
                      ? "bg-success-soft text-success"
                      : isCurrent && currentPeriod.estado === "aprobada"
                        ? "bg-primary-soft text-primary"
                        : isCurrent
                          ? "bg-warning-soft text-warning"
                          : isDone
                            ? "text-foreground"
                            : "text-subtle",
                  )}
                >
                  {step.label}
                </span>
                {idx < STEPS.length - 1 && (
                  <span className="text-subtle" aria-hidden>
                    →
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {confirmDelete && isOwnerOrAdmin && onDelete && (
        <div className="p-3.5 bg-danger-soft border border-danger-border rounded-2xl flex flex-col gap-2.5 text-xs">
          <p className="font-semibold text-danger">
            {hasCashReversalRisk
              ? `¿Eliminar el pago ${currentPeriod.codigo}? Se revertirá el egreso en Flujo de Efectivo y se restaurarán los anticipos descontados.`
              : `¿Eliminar el pago ${currentPeriod.codigo}? Esta acción no se puede deshacer.`}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isBusy}
              onClick={() => setConfirmDelete(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isBusy}
              onClick={async () => {
                await onDelete(currentPeriod.id);
                setConfirmDelete(false);
              }}
            >
              Eliminar pago
            </Button>
          </div>
        </div>
      )}

      {/* Main Hero Total (Reference currency prominent, VES subtle secondary reference) */}
      <div className="pt-3 border-t border-border/50 flex flex-col gap-0.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          Total a pagar {currencyRef}
        </p>
        <p className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground font-mono tabular-nums">
          {formatRef(totalPagarUsd)}
        </p>
        <p className="text-xs font-medium text-subtle font-mono tabular-nums">
          Equivalente VES · ≈ {formatVes(totalPagarVes)}
        </p>
      </div>

      {/* Transparent financial equation: Base + Comisiones - Anticipos (± Ajustes) */}
      <div
        className={cn(
          "grid gap-2 pt-3 border-t border-border/50 text-xs",
          hasAdjustments ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3",
        )}
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted truncate">Salarios Base</p>
          <p className="mt-0.5 font-bold text-foreground font-mono tabular-nums">
            {formatRef(totalBaseUsd)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted truncate">Comisiones</p>
          <p className="mt-0.5 font-bold text-success font-mono tabular-nums">
            +{formatRef(totalComisionesUsd)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted truncate">Anticipos</p>
          <p className="mt-0.5 font-bold text-danger font-mono tabular-nums">
            {totalAdelantosUsd > 0 ? `-${formatRef(totalAdelantosUsd)}` : formatRef(0)}
          </p>
        </div>
        {hasAdjustments && (
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted truncate">Ajustes</p>
            <p
              className={cn(
                "mt-0.5 font-bold font-mono tabular-nums",
                netAdjustmentsUsd >= 0 ? "text-primary" : "text-danger",
              )}
            >
              {netAdjustmentsUsd >= 0
                ? `+${formatRef(netAdjustmentsUsd)}`
                : `-${formatRef(Math.abs(netAdjustmentsUsd))}`}
            </p>
          </div>
        )}
      </div>

      {/* Contextual 1-tap primary action (real-time draft calculation, no manual Recalcular) */}
      <div className="pt-3 border-t border-border/50 flex items-center gap-2">
        {isOwnerOrAdmin && currentPeriod.estado === "borrador" && onApprove && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isBusy}
            onClick={() => onApprove(currentPeriod.id)}
            className="min-h-[44px] sm:min-h-[38px] w-full gap-1.5"
          >
            <Check className="h-3.5 w-3.5" aria-hidden />
            <span>Aprobar</span>
          </Button>
        )}

        {isOwnerOrAdmin && currentPeriod.estado === "aprobada" && onPay && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isBusy}
            onClick={() => onPay(currentPeriod)}
            className="min-h-[44px] sm:min-h-[38px] w-full gap-1.5"
          >
            <Wallet className="h-3.5 w-3.5" aria-hidden />
            <span>
              {hasPartialPayments
                ? `Abonar pago (${formatRef(remainingUsd)} rest.)`
                : "Pagar nómina"}
            </span>
          </Button>
        )}

        {(currentPeriod.estado === "pagada" || !isOwnerOrAdmin) && onViewReceipts && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onViewReceipts(currentPeriod)}
            className="min-h-[44px] sm:min-h-[38px] w-full gap-1.5"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden />
            <span>Ver recibos</span>
          </Button>
        )}
      </div>
    </Card>
  );
}
