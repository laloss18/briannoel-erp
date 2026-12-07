"use client";

import { useState } from "react";
import { Trash2, UserCheck, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { PayrollStaffList } from "@/components/payroll/payroll-staff-list";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatVes } from "@/lib/utils/format";
import type { PayrollDetail, PayrollPeriod, Profile } from "@/types";

interface PeriodDetailModalProps {
  open: boolean;
  onClose: () => void;
  period: PayrollPeriod;
  details: PayrollDetail[];
  profileMap: Map<string, Profile>;
  exchangeRate: number;
  isOwnerOrAdmin: boolean;
  onUpdateDetail: (id: string, patch: Partial<PayrollDetail>) => Promise<void>;
  onRecalculatePeriod?: (id: string) => Promise<void>;
  onApprovePeriod: (id: string) => Promise<void>;
  onDeletePeriod?: (id: string) => Promise<void>;
  onRequestPay?: (period: PayrollPeriod) => void;
  onSelectPaystub: (detail: PayrollDetail, collaboratorName: string) => void;
}

export function PeriodDetailModal({
  open,
  onClose,
  period,
  details,
  profileMap,
  exchangeRate,
  isOwnerOrAdmin,
  onUpdateDetail,
  onApprovePeriod,
  onDeletePeriod,
  onRequestPay,
  onSelectPaystub,
}: PeriodDetailModalProps) {
  const { formatRef } = useCurrencyRef();
  const [approving, setApproving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleApprove() {
    try {
      setApproving(true);
      await onApprovePeriod(period.id);
    } finally {
      setApproving(false);
    }
  }

  async function handleDelete() {
    if (!onDeletePeriod) return;
    try {
      setDeleting(true);
      await onDeletePeriod(period.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={`Liquidación ${period.codigo}`}
      className="max-w-2xl"
      headerExtra={
        isOwnerOrAdmin && onDeletePeriod ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirmDelete((prev) => !prev)}
            disabled={deleting}
            aria-label={`Eliminar pago ${period.codigo}`}
            title="Eliminar pago de nómina"
            className="h-11 w-11 min-w-[44px] px-0 rounded-full text-muted hover:text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3.5 p-4 sm:p-5 max-h-[82vh] overflow-y-auto">
        {confirmDelete && (
          <div className="p-3.5 bg-danger-soft border border-danger-border rounded-2xl flex flex-col gap-2.5 text-xs">
            <p className="font-semibold text-danger">
              {period.estado === "pagada" || (period.monto_pagado_usd ?? 0) > 0
                ? `¿Eliminar el pago ${period.codigo}? Se revertirá el egreso en Flujo de Efectivo y se restaurarán los anticipos descontados.`
                : `¿Eliminar el pago ${period.codigo}? Esta acción no se puede deshacer.`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Eliminando..." : "Eliminar pago"}
              </Button>
            </div>
          </div>
        )}
        {/* Header Summary */}
        <div className="p-3.5 bg-surface-muted/40 border border-border/80 rounded-2xl flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">
              Total a Pagar · <span className="capitalize">{period.tipo_periodo}</span>
            </p>
            <h3 className="text-2xl font-extrabold font-mono tabular-nums text-foreground">
              {formatRef(period.total_pagar_usd)}
            </h3>
            <p className="text-xs text-muted font-medium font-mono tabular-nums">
              ≈ {formatVes(period.total_pagar_usd * (exchangeRate > 0 ? exchangeRate : 40))}
            </p>
          </div>
          <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
            <Badge
              tone={
                period.estado === "pagada"
                  ? "success"
                  : period.estado === "aprobada"
                    ? "primary"
                    : "warning"
              }
              size="sm"
            >
              {period.estado === "pagada"
                ? "Pagada"
                : period.estado === "aprobada"
                  ? "Aprobada"
                  : period.estado === "anulada"
                    ? "Anulada"
                    : "Borrador"}
            </Badge>
            <p className="text-xs font-mono tabular-nums text-muted">
              {period.fecha_inicio} al {period.fecha_fin}
            </p>
          </div>
        </div>

        {/* Reusable Collaborators List (zero nested modals) */}
        <PayrollStaffList
          period={period}
          details={details}
          profileMap={profileMap}
          canEdit={isOwnerOrAdmin && period.estado === "borrador"}
          collapsibleOnMobile={false}
          onSelectPaystub={onSelectPaystub}
          onUpdateDetail={onUpdateDetail}
        />

        {/* Bottom Actions Bar */}
        <div className="pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="secondary" size="md" onClick={onClose}>
            Cerrar
          </Button>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {isOwnerOrAdmin && period.estado === "borrador" && (
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={approving}
                onClick={handleApprove}
                className="flex items-center gap-1.5"
              >
                <UserCheck className="w-4 h-4" aria-hidden />
                <span>{approving ? "Aprobando..." : "Aprobar"}</span>
              </Button>
            )}

            {isOwnerOrAdmin && period.estado === "aprobada" && onRequestPay && (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => onRequestPay(period)}
                className="flex items-center gap-1.5"
              >
                <Wallet className="w-4 h-4" aria-hidden />
                <span>
                  {(period.monto_pagado_usd ?? 0) > 0
                    ? `Abonar saldo (${formatRef(Math.max(0, period.total_pagar_usd - (period.monto_pagado_usd ?? 0)))})`
                    : "Pagar nómina"}
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </SheetDrawer>
  );
}
