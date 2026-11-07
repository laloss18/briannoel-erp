import { ReasonConfirmModal } from "@/components/ui/reason-confirm-modal";

export interface CancelOrderModalProps {
  open: boolean;
  motivo?: string;
  reason?: string;
  onMotivoChange?: (value: string) => void;
  onReasonChange?: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando?: boolean;
  processing?: boolean;
}

export function CancelOrderModal({
  open,
  motivo: motivoProp = "",
  reason: reasonProp = "",
  onMotivoChange,
  onReasonChange,
  onConfirm,
  onClose,
  procesando: procesandoProp = false,
  processing: processingProp = false,
}: CancelOrderModalProps) {
  const reason = reasonProp || motivoProp;
  const handleReasonChange = onReasonChange ?? onMotivoChange ?? (() => {});
  const processing = processingProp || procesandoProp;

  return (
    <ReasonConfirmModal
      open={open}
      title="Cancelar pedido"
      fieldLabel="Motivo de la cancelación"
      fieldId="motivo-cancelar"
      hint="Decisión administrativa o empresarial."
      placeholder="Ej: Pedido duplicado"
      reason={reason}
      onReasonChange={handleReasonChange}
      onConfirm={onConfirm}
      onClose={onClose}
      processing={processing}
      confirmText="Cancelar pedido"
      cancelText="Volver"
      confirmVariant="danger"
    />
  );
}
