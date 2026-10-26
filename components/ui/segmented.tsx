"use client";

import { cn } from "@/lib/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/** Control segmentado compacto: agrupa opciones excluyentes en una sola píldora. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-2xl bg-surface-muted/90 p-1",
        className,
      )}
    >
      {options.map((opcion) => {
        const activo = opcion.value === value;
        return (
          <button
            key={opcion.value}
            type="button"
            aria-pressed={activo}
            onClick={() => onChange(opcion.value)}
            className={cn(
              "inline-flex min-h-9 cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-medium transition-[background-color,color,box-shadow] duration-200",
              activo
                ? "bg-surface font-semibold text-primary shadow-soft"
                : "text-muted hover:text-foreground",
            )}
          >
            {opcion.label}
          </button>
        );
      })}
    </div>
  );
}
