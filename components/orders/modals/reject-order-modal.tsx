import { ReasonConfirmModal } from "@/components/ui/reason-confirm-modal";

export interface RejectOrderModalProps {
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

export function RejectOrderModal({
  open,
  motivo: motivoProp = "",
  reason: reasonProp = "",
  onMotivoChange,
  onReasonChange,
  onConfirm,
  onClose,
  procesando: procesandoProp = false,
  processing: processingProp = false,
}: RejectOrderModalProps) {
  const reason = reasonProp || motivoProp;
  const handleReasonChange = onReasonChange ?? onMotivoChange ?? (() => {});
  const processing = processingProp || procesandoProp;

  return (
    <ReasonConfirmModal
      open={open}
      title="Rechazar pedido"
      fieldLabel="Motivo del rechazo"
      fieldId="motivo-rechazo"
      hint="Opcional. No se exige foto."
      placeholder="Ej: El cliente no estaba interesado"
      reason={reason}
      onReasonChange={handleReasonChange}
      onConfirm={onConfirm}
      onClose={onClose}
      processing={processing}
      confirmText="Rechazar"
      cancelText="Cancelar"
      confirmVariant="danger"
    />
  );
}
