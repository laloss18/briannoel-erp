"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatCashCategoryLabel } from "@/lib/domain/cashflow";
import { formatDate, formatTime, formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount, CashFlowMovement, Profile } from "@/types";

export interface MovementReviewModalProps {
  open: boolean;
  onClose: () => void;
  movement: CashFlowMovement | null;
  accounts: CashAccount[];
  profiles: Profile[];
  currentUserId: string;
  onApprove: (movementId: string, userId: string) => Promise<void>;
  onReject: (movementId: string, userId: string) => Promise<void>;
}

export function MovementReviewModal({
  open,
  onClose,
  movement,
  accounts,
  profiles,
  currentUserId,
  onApprove,
  onReject,
}: MovementReviewModalProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!movement) return null;

  const account = accounts.find((a) => a.id === movement.caja_cuenta_id);
  const operator = profiles.find((p) => p.id === movement.registrado_por);

  async function handleAction(action: "approve" | "reject") {
    try {
      setIsProcessing(true);
      setError(null);
      if (action === "approve") {
        await onApprove(movement!.id, currentUserId);
      } else {
        await onReject(movement!.id, currentUserId);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al procesar movimiento");
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      titulo="Revisión de Gasto de Ruta"
      className="max-w-md"
    >
      <div className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-surface-muted/30 p-3.5 text-xs">
          <div className="flex justify-between items-center border-b border-border/50 pb-2">
            <span className="text-muted">Categoría:</span>
            <span className="font-bold text-foreground">
              {formatCashCategoryLabel(movement.categoria)}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-border/50 pb-2">
            <span className="text-muted">Monto del egreso:</span>
            <div className="text-right">
              <span className="font-extrabold text-danger text-sm block">
                {formatUsd(movement.monto_usd)}
              </span>
              {movement.moneda === "VES" && (
                <span className="text-[11px] text-muted block">
                  {formatVes(movement.monto)} · Tasa: {formatVes(movement.tasa_aplicada)}
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-between items-center border-b border-border/50 pb-2">
            <span className="text-muted">Cuenta a debitar:</span>
            <span className="font-semibold text-foreground">
              {account?.nombre ?? "Cuenta de origen"}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-border/50 pb-2">
            <span className="text-muted">Registrado por:</span>
            <span className="font-semibold text-foreground">
              {operator?.name ?? movement.registrado_por} ({operator?.role ?? "supervisor"})
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-border/50 pb-2">
            <span className="text-muted">Fecha:</span>
            <span className="text-foreground">
              {formatDate(movement.fecha)} {formatTime(movement.fecha)}
            </span>
          </div>

          {movement.referencia && (
            <div className="flex justify-between items-center border-b border-border/50 pb-2">
              <span className="text-muted">Nro de Comprobante / Factura:</span>
              <span className="font-mono font-bold text-foreground">
                {movement.referencia}
              </span>
            </div>
          )}

          {movement.notas && (
            <div className="flex flex-col gap-1 pt-1">
              <span className="text-muted">Justificación del operador:</span>
              <p className="text-foreground italic bg-surface p-2 rounded border border-border/60">
                &ldquo;{movement.notas}&rdquo;
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-border/70 pb-1">
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => handleAction("reject")}
            disabled={isProcessing}
            className="w-full sm:w-auto h-10 sm:h-9 justify-center gap-1.5 text-xs font-bold order-2 sm:order-1"
          >
            <XCircle className="h-4 w-4" aria-hidden />
            Rechazar Gasto
          </Button>

          <div className="grid grid-cols-2 sm:flex gap-2 order-1 sm:order-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={isProcessing}
              className="w-full sm:w-auto h-10 sm:h-9 justify-center text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleAction("approve")}
              disabled={isProcessing}
              className="w-full sm:w-auto h-10 sm:h-9 justify-center gap-1.5 text-xs font-bold"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Aprobar Gasto
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
