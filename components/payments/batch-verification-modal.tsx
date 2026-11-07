"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";

export interface BatchVerificationModalProps {
  open: boolean;
  cantidad?: number;
  count?: number;
  totalUsd: number;
  procesando?: boolean;
  processing?: boolean;
  isProcessing?: boolean;
  onConfirmar?: () => void;
  onConfirm?: () => void;
  onClose: () => void;
}

export type ModalVerificacionLoteProps = BatchVerificationModalProps;

export function BatchVerificationModal({
  open,
  cantidad,
  count: countProp,
  totalUsd,
  procesando,
  processing,
  isProcessing: isProcessingProp,
  onConfirmar,
  onConfirm: onConfirmProp,
  onClose,
}: BatchVerificationModalProps) {
  const count = countProp ?? cantidad ?? 0;
  const isProcessing = Boolean(isProcessingProp || processing || procesando);
  const onConfirm = onConfirmProp ?? onConfirmar ?? (() => {});
  const { formatRef } = useCurrencyRef();
  return (
    <Modal open={open} titulo="Confirmar verificación masiva" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl bg-primary-soft/30 p-3.5 border border-primary/20">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <CheckCircle2 className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              Vas a verificar {count} cobro{count !== 1 ? "s" : ""}
            </p>
            <p className="text-xs text-muted mt-0.5">
              Esta acción marcará los cobros seleccionados como conciliados y auditados en el cierre de caja.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-surface-muted/60 p-3 flex items-center justify-between">
          <span className="text-xs font-medium text-muted">Monto total a conciliar:</span>
          <span className="text-base font-extrabold text-foreground">{formatRef(totalUsd)}</span>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            disabled={isProcessing}
            onClick={onClose}
            className="min-h-[44px] text-xs font-semibold"
          >
            Cancelar
          </Button>

          <Button
            type="button"
            variant="primary"
            disabled={isProcessing}
            onClick={onConfirm}
            className="min-h-[44px] text-xs font-bold gap-2 bg-success hover:bg-success/90 text-white shadow-sm"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                <span>Confirmando...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                <span>Confirmar verificación ({count})</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export const ModalVerificacionLote = BatchVerificationModal;
