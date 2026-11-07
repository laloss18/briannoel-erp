"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export interface ReasonConfirmModalProps {
  open: boolean;
  title: string;
  fieldLabel: string;
  fieldId?: string;
  hint?: string;
  placeholder?: string;
  reason: string;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  processing?: boolean;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: "danger" | "primary";
}

export function ReasonConfirmModal({
  open,
  title,
  fieldLabel,
  fieldId = "reason-input",
  hint,
  placeholder,
  reason,
  onReasonChange,
  onConfirm,
  onClose,
  processing = false,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  confirmVariant = "danger",
}: ReasonConfirmModalProps) {
  return (
    <Modal open={open} titulo={title} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label={fieldLabel} htmlFor={fieldId} hint={hint}>
          <Textarea
            id={fieldId}
            rows={3}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder={placeholder}
          />
        </Field>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            {cancelText}
          </Button>
          <Button
            variant={confirmVariant}
            className="flex-1"
            disabled={processing}
            onClick={onConfirm}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
