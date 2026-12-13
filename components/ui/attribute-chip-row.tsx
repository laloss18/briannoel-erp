"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface AttributeChip {
  id: string;
  label: string;
  value?: string;
  icon?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  labelClassName?: string;
  onClick: () => void;
}

export interface AttributeChipRowProps {
  chips: AttributeChip[];
  className?: string;
  compact?: boolean;
}

export function AttributeChipRow({ chips, className, compact = false }: AttributeChipRowProps) {
  return (
    <div
      className={cn(
        "flex items-center py-1 select-none",
        compact ? "gap-1.5 sm:gap-2 overflow-x-auto" : "gap-2 scroll-fade-x",
        className
      )}
      role="toolbar"
      aria-label="Atributos rápidos"
    >
      {chips.map((chip) => {
        return (
          <button
            key={chip.id}
            type="button"
            disabled={chip.disabled}
            aria-label={chip.ariaLabel}
            onClick={chip.onClick}
            className={cn(
              "relative inline-flex h-8.5 sm:h-9 items-center rounded-full text-xs font-semibold transition-[transform,background-color,border-color,color] duration-150 ease-out shrink-0 border after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']",
              compact ? "gap-1 px-2.5 sm:gap-1.5 sm:px-3" : "gap-1.5 px-3",
              chip.disabled ? "cursor-default" : "cursor-pointer active:scale-[0.97]",
              chip.active
                ? "bg-primary-soft text-primary border-primary/40"
                : "bg-surface text-foreground/85 border-border/70 hover:bg-surface-muted/70"
            )}
          >
            {chip.icon ? <span className="text-muted shrink-0">{chip.icon}</span> : null}
            <span className={cn("whitespace-nowrap", chip.labelClassName)}>{chip.label}</span>
            {chip.value ? (
              <span className="ml-0.5 rounded-full bg-surface-muted px-1.5 py-0.5 text-xs font-semibold text-foreground font-mono tabular-nums">
                {chip.value}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
