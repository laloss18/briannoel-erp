"use client";

import { Calendar, Edit2, Landmark, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatDate } from "@/lib/utils/format";
import type { CashAccount, PayrollAdvance } from "@/types";

export interface AdvanceCardProps {
  advance: PayrollAdvance;
  collaboratorName: string;
  isOwnerOrAdmin: boolean;
  chosenAccount?: CashAccount | null;
  canCycleAccount?: boolean;
  onCycleAccount?: () => void;
  onEdit?: (advance: PayrollAdvance) => void;
  onDelete?: (advance: PayrollAdvance) => void;
  onApprove?: (advanceId: string, accountId?: string) => void;
  onReject?: (advanceId: string) => void;
}

const STATUS_META: Record<
  PayrollAdvance["estado"],
  { label: string; tone: "neutral" | "success" | "warning" | "danger" }
> = {
  pendiente: { label: "Pendiente", tone: "warning" },
  aprobado: { label: "Aprobado", tone: "success" },
  descontado: { label: "Descontado", tone: "neutral" },
  rechazado: { label: "Rechazado", tone: "danger" },
};

/**
 * Ergonomic 2-zone Payroll Advance card safe on 360px+ mobile viewports:
 * - Zone 1: Identity + Status + Amount (row 1), Motive (row 2), Date + compact 44x44px Edit/Delete actions (row 3).
 * - Zone 2 (conditional): Slim partial-discount progress bar OR pending approval controls.
 */
export function AdvanceCard({
  advance,
  collaboratorName,
  isOwnerOrAdmin,
  chosenAccount,
  canCycleAccount = false,
  onCycleAccount,
  onEdit,
  onDelete,
  onApprove,
  onReject,
}: AdvanceCardProps) {
  const { formatRef } = useCurrencyRef();
  const status = STATUS_META[advance.estado] ?? {
    label: advance.estado,
    tone: "neutral" as const,
  };

  const remainingUsd =
    advance.estado === "pendiente" || advance.estado === "rechazado"
      ? advance.monto_usd
      : Math.max(0, advance.saldo_restante_usd ?? advance.monto_usd);
  const discountedUsd = Math.max(0, Math.round((advance.monto_usd - remainingUsd) * 100) / 100);
  const isPartiallyDiscounted =
    advance.estado === "aprobado" && discountedUsd > 0.01 && remainingUsd > 0.01;
  const discountPct =
    advance.monto_usd > 0
      ? Math.min(100, Math.max(0, Math.round((discountedUsd / advance.monto_usd) * 100)))
      : 0;

  const canEdit =
    isOwnerOrAdmin &&
    Boolean(onEdit) &&
    (advance.estado === "aprobado" || advance.estado === "pendiente");
  const canDelete =
    isOwnerOrAdmin &&
    Boolean(onDelete) &&
    (advance.estado === "pendiente" || advance.estado === "rechazado");

  return (
    <Card className="cv-card flex flex-col gap-3 p-4 rounded-2xl border border-border/80 bg-surface shadow-card">
      {/* Zone 1: Header + Motive + Meta/Compact Actions */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
            <h4 className="text-base font-bold tracking-tight text-foreground truncate">
              {collaboratorName}
            </h4>
            <Badge tone={status.tone} size="sm" className="shrink-0">
              {status.label}
            </Badge>
          </div>
          <span className="text-lg font-extrabold tracking-tight text-danger font-mono tabular-nums whitespace-nowrap shrink-0 leading-tight">
            -{formatRef(advance.monto_usd)}
          </span>
        </div>

        <p className="text-sm font-medium text-foreground/90 leading-snug line-clamp-2">
          {advance.motivo}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted font-mono tabular-nums">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{formatDate(advance.fecha_solicitud)}</span>
          </span>

          {(canEdit || canDelete) && (
            <div className="flex items-center gap-1 -my-2 -mr-1.5 shrink-0">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onEdit?.(advance)}
                  aria-label={`Editar anticipo de ${collaboratorName}`}
                  title="Editar anticipo"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-primary-soft/60 transition-colors active:scale-95 cursor-pointer"
                >
                  <Edit2 className="h-4 w-4" aria-hidden />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete?.(advance)}
                  aria-label={`Eliminar anticipo de ${collaboratorName}`}
                  title="Eliminar anticipo"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-danger hover:bg-danger-soft/70 transition-colors active:scale-95 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Zone 2A: Partial Discount Progress Bar */}
      {isPartiallyDiscounted && (
        <div className="flex flex-col gap-1.5 pt-2.5 border-t border-border/50">
          <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <span className="text-muted">
              Descontado{" "}
              <strong className="text-foreground">{formatRef(discountedUsd)}</strong>
            </span>
            <span className="text-muted">
              Restante{" "}
              <strong className="text-primary">{formatRef(remainingUsd)}</strong>
            </span>
          </div>
          <div
            className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden"
            role="progressbar"
            aria-valuenow={discountPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de descuento del anticipo"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{ width: `${discountPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Zone 2B: Pending Approval Controls */}
      {isOwnerOrAdmin && advance.estado === "pendiente" && (
        <div className="flex flex-col gap-2 pt-2.5 border-t border-border/50">
          {chosenAccount && (
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Landmark className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                <span className="truncate">
                  Debita de:{" "}
                  <strong className="text-foreground">{chosenAccount.nombre}</strong>
                </span>
              </span>
              {canCycleAccount && onCycleAccount && (
                <button
                  type="button"
                  onClick={onCycleAccount}
                  className="min-h-[44px] px-3 rounded-full bg-surface-muted text-primary font-semibold hover:bg-primary-soft transition-colors active:scale-95 cursor-pointer shrink-0"
                >
                  Cambiar
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => onReject?.(advance.id)}
              className="min-h-[44px] text-danger"
            >
              Rechazar
            </Button>
            <Button
              type="button"
              variant="success"
              size="md"
              onClick={() => onApprove?.(advance.id, chosenAccount?.id)}
              className="min-h-[44px]"
            >
              Aprobar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
