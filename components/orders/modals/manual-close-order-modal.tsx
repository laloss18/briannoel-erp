"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils/cn";
import { formatUsd } from "@/lib/utils/format";
import { getPendingBalanceUsd, type Order } from "@/types";

export interface ManualCloseOrderModalProps {
  open: boolean;
  pedido?: Order | null;
  order?: Order | null;
  umbralUsd?: number;
  thresholdUsd?: number;
  motivo?: string;
  reason?: string;
  onMotivoChange?: (value: string) => void;
  onReasonChange?: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando?: boolean;
  processing?: boolean;
}

export function ManualCloseOrderModal({
  open,
  pedido: pedidoProp,
  order: orderProp,
  umbralUsd: umbralProp,
  thresholdUsd: thresholdProp,
  motivo: motivoProp = "",
  reason: reasonProp = "",
  onMotivoChange,
  onReasonChange,
  onConfirm,
  onClose,
  procesando: procesandoProp = false,
  processing: processingProp = false,
}: ManualCloseOrderModalProps) {
  const pedido = orderProp ?? pedidoProp ?? null;
  const threshold = thresholdProp ?? umbralProp ?? 1.0;
  const motivo = reasonProp || motivoProp;
  const handleMotivoChange = onReasonChange ?? onMotivoChange ?? (() => {});
  const procesando = processingProp || procesandoProp;
  const [assumeLoss, setAssumeLoss] = useState(false);

  if (!pedido) return null;
  const residualBalance = getPendingBalanceUsd(pedido);
  const exceedsThreshold = residualBalance > threshold;
  const hasReason = motivo.trim().length > 0;
  const canConfirm = !procesando && (!exceedsThreshold || (assumeLoss && hasReason));

  return (
    <Modal
      open={open}
      title={
        exceedsThreshold
          ? "Cerrar cuenta asumiendo pérdida"
          : "Cerrar cuenta con saldo residual"
      }
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border p-3 text-xs text-foreground",
            exceedsThreshold
              ? "border-danger/40 bg-danger/10"
              : "border-warning/30 bg-warning/10",
          )}
        >
          <AlertTriangle
            className={cn(
              "h-5 w-5 shrink-0 mt-0.5",
              exceedsThreshold ? "text-danger" : "text-warning",
            )}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <span className="font-bold text-sm font-mono tabular-nums">
              Monto a condonar: {formatUsd(residualBalance)}
            </span>
            {exceedsThreshold ? (
              <p className="text-muted leading-relaxed">
                Excede el umbral estándar ({formatUsd(threshold)}). Al cerrar este pedido de forma
                manual, la empresa asume una pérdida de <strong>{formatUsd(residualBalance)}</strong>,
                el pedido pasará a <strong>cerrado</strong> y la deuda quedará en $0.00.
              </p>
            ) : (
              <p className="text-muted leading-relaxed">
                El pedido pasará a estado <strong>cerrado</strong> y el saldo residual de{" "}
                {formatUsd(residualBalance)} quedará condonado, dejando la deuda al día ($0.00). Esta
                acción queda registrada para auditoría.
              </p>
            )}
          </div>
        </div>

        <Field
          label={
            exceedsThreshold
              ? "Motivo o justificación (obligatorio)"
              : "Motivo o justificación (opcional)"
          }
          htmlFor="motivo-cierre-manual"
          required={exceedsThreshold}
          hint={
            exceedsThreshold
              ? "Explica por qué se asume esta pérdida por encima del umbral permitido."
              : "Ej: Redondeo de cambio, ajuste por centavos o acuerdo comercial."
          }
        >
          <Textarea
            id="motivo-cierre-manual"
            rows={3}
            value={motivo}
            onChange={(e) => handleMotivoChange(e.target.value)}
            placeholder={
              exceedsThreshold
                ? "Ej: Diferencia incobrable autorizada por gerencia"
                : "Ej: Saldo residual por diferencia de cambio"
            }
            disabled={procesando}
          />
        </Field>

        {exceedsThreshold ? (
          <label
            htmlFor="asumir-perdida-cierre"
            className="flex min-h-[44px] items-start gap-2.5 rounded-xl border border-border bg-surface-muted/60 p-3 text-xs font-semibold text-foreground cursor-pointer select-none"
          >
            <input
              id="asumir-perdida-cierre"
              type="checkbox"
              checked={assumeLoss}
              onChange={(e) => setAssumeLoss(e.target.checked)}
              disabled={procesando}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
            />
            <span>
              Asumir pérdida y condonar saldo de {formatUsd(residualBalance)}
            </span>
          </label>
        ) : null}

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={procesando}>
            Volver
          </Button>
          <Button
            variant="primary"
            className="flex-1 font-bold bg-warning hover:bg-warning/90 text-warning-foreground border-transparent disabled:opacity-50"
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            {procesando ? "Cerrando…" : "Confirmar cierre"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export type ModalCierreManualProps = ManualCloseOrderModalProps;
export const ModalCierreManual = ManualCloseOrderModal;
