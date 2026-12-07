"use client";

import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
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
    <Modal open={open} title={title} onClose={onClose}>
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
        <FormActionBar
          submitType="button"
          submitVariant={confirmVariant}
          cancelLabel={cancelText}
          submitLabel={confirmText}
          loading={processing}
          onCancel={onClose}
          onSubmit={onConfirm}
        />
      </div>
    </Modal>
  );
}
