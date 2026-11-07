"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface CapsuleToggleOption<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface CapsuleToggleProps<T extends string = string> {
  value: T;
  options: CapsuleToggleOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}

export function CapsuleToggle<T extends string = string>({
  value,
  options,
  onChange,
  className,
  size = "md",
}: CapsuleToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label="Selector de opciones"
      className={cn(
        "inline-flex items-center rounded-full bg-surface-muted/90 p-1 border border-border/40 select-none",
        size === "sm" ? "h-9 text-xs" : "h-11 text-sm",
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-full px-4 py-1 font-semibold transition-all duration-150 cursor-pointer",
              size === "sm" ? "min-h-[28px]" : "min-h-[36px]",
              isSelected
                ? "bg-surface text-foreground shadow-xs font-bold"
                : "text-muted hover:text-foreground active:scale-95"
            )}
          >
            {opt.icon ? <span className="shrink-0">{opt.icon}</span> : null}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
