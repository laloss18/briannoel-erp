"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface AttributeChip {
  id: string;
  label: string;
  value?: string;
  icon?: ReactNode;
  active?: boolean;
  onClick: () => void;
}

export interface AttributeChipRowProps {
  chips: AttributeChip[];
  className?: string;
}

export function AttributeChipRow({ chips, className }: AttributeChipRowProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 overflow-x-auto py-1 no-scrollbar select-none",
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
            onClick={chip.onClick}
            className={cn(
              "inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer border",
              chip.active
                ? "bg-primary-soft text-primary border-primary/30 shadow-2xs font-bold"
                : "bg-surface text-foreground/80 border-border/60 shadow-2xs hover:bg-surface-muted active:scale-95"
            )}
          >
            {chip.icon ? <span className="text-muted shrink-0">{chip.icon}</span> : null}
            <span className="truncate max-w-[130px]">{chip.label}</span>
            {chip.value ? (
              <span className="ml-1 rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-bold text-foreground">
                {chip.value}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
