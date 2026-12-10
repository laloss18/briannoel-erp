"use client";

import { useState } from "react";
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
  required?: boolean;
  minLength?: number;
  maxLength?: number;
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
  required = false,
  minLength,
  maxLength = 300,
}: ReasonConfirmModalProps) {
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleConfirmClick() {
    const trimmed = reason.trim();
    if (required && trimmed.length === 0) {
      setValidationError("Este campo es obligatorio.");
      return;
    }
    if (minLength !== undefined && trimmed.length < minLength) {
      setValidationError(`Ingresa al menos ${minLength} caracteres.`);
      return;
    }
    if (trimmed.length > maxLength) {
      setValidationError(`No puede exceder ${maxLength} caracteres.`);
      return;
    }
    setValidationError(null);
    onConfirm();
  }

  function handleClose() {
    setValidationError(null);
    onClose();
  }

  return (
    <Modal open={open} title={title} onClose={handleClose}>
      <div className="flex flex-col gap-4">
        <Field
          label={fieldLabel}
          htmlFor={fieldId}
          hint={hint}
          required={required}
          error={validationError ?? undefined}
        >
          <Textarea
            id={fieldId}
            rows={3}
            value={reason}
            maxLength={maxLength}
            error={Boolean(validationError)}
            onChange={(e) => {
              onReasonChange(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={placeholder}
          />
        </Field>
        <FormActionBar
          submitType="button"
          submitVariant={confirmVariant}
          cancelLabel={cancelText}
          submitLabel={confirmText}
          loading={processing}
          onCancel={handleClose}
          onSubmit={handleConfirmClick}
        />
      </div>
    </Modal>
  );
}
