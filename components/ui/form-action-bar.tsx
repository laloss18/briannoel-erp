"use client";

import type { ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/cn";

export interface FormActionBarProps {
  cancelLabel?: string;
  submitLabel?: string;
  onCancel?: () => void;
  onSubmit?: () => void;
  submitType?: "submit" | "button";
  submitVariant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  loading?: boolean;
  disabled?: boolean;
  cancelDisabled?: boolean;
  sticky?: boolean;
  submitIcon?: ReactNode;
  className?: string;
}

/**
 * Standardized 35% / 65% two-button action bar across forms, drawers, and modals.
 * Left (35%): secondary action (default "Cancelar").
 * Right (65%): primary or destructive action (default "Guardar").
 */
export function FormActionBar({
  cancelLabel = "Cancelar",
  submitLabel = "Guardar",
  onCancel,
  onSubmit,
  submitType = "submit",
  submitVariant = "primary",
  size = "lg",
  loading = false,
  disabled = false,
  cancelDisabled = false,
  sticky = false,
  submitIcon,
  className,
}: FormActionBarProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-[35fr_65fr] gap-3 w-full",
        sticky &&
          "sticky bottom-4 z-20 rounded-2xl border border-border/80 bg-surface/95 p-3 shadow-float backdrop-blur-md",
        className,
      )}
    >
      <Button
        type="button"
        variant="secondary"
        size={size}
        onClick={onCancel}
        disabled={loading || cancelDisabled}
        className="w-full min-w-0 px-3"
      >
        <span className="truncate">{cancelLabel}</span>
      </Button>
      <Button
        type={submitType}
        variant={submitVariant}
        size={size}
        onClick={submitType === "button" ? onSubmit : undefined}
        disabled={loading || disabled}
        className="w-full min-w-0 px-3"
      >
        {loading ? <Spinner className="h-5 w-5 shrink-0" /> : submitIcon}
        <span className="truncate">{submitLabel}</span>
      </Button>
    </div>
  );
}
