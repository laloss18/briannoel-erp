"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatUsd } from "@/lib/utils/format";
import { getPendingBalanceUsd, type Order } from "@/types";

export interface ManualCloseOrderModalProps {
  open: boolean;
  pedido?: Order | null;
  order?: Order | null;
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
  const motivo = reasonProp || motivoProp;
  const handleMotivoChange = onReasonChange ?? onMotivoChange ?? (() => {});
  const procesando = processingProp || procesandoProp;

  if (!pedido) return null;
  const residualBalance = getPendingBalanceUsd(pedido);

  return (
    <Modal open={open} titulo="Cerrar cuenta con saldo residual" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span className="font-bold text-sm">
              Monto a condonar: {formatUsd(residualBalance)}
            </span>
            <p className="text-muted leading-relaxed">
              El pedido pasará a estado <strong>cerrado</strong> y el saldo residual de{" "}
              {formatUsd(residualBalance)} quedará condonado, dejando la deuda al día ($0.00). Esta
              acción queda registrada para auditoría.
            </p>
          </div>
        </div>

        <Field
          label="Motivo o justificación (opcional)"
          htmlFor="motivo-cierre-manual"
          hint="Ej: Redondeo de cambio, ajuste por centavos o acuerdo comercial."
        >
          <Textarea
            id="motivo-cierre-manual"
            rows={3}
            value={motivo}
            onChange={(e) => handleMotivoChange(e.target.value)}
            placeholder="Ej: Saldo residual por diferencia de cambio"
            disabled={procesando}
          />
        </Field>

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={procesando}>
            Volver
          </Button>
          <Button
            variant="primary"
            className="flex-1 font-bold bg-amber-600 hover:bg-amber-700 text-white border-transparent"
            disabled={procesando}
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
