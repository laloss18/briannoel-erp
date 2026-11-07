import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label
        htmlFor={htmlFor}
        className="text-sm font-medium text-foreground"
      >
        {label}
        {required ? <span className="text-danger ml-1">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-danger mt-0.5">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted mt-0.5">{hint}</p>
      ) : null}
    </div>
  );
}
