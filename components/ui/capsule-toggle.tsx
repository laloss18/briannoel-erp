"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface CapsuleToggleOption<T extends string = string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

export interface CapsuleToggleProps<T extends string = string> {
  value: T;
  options: CapsuleToggleOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  size?: "xs" | "sm" | "md";
  fullWidth?: boolean;
}

export function CapsuleToggle<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  size = "md",
  fullWidth,
}: CapsuleToggleProps<T>) {
  const isFull = fullWidth || className?.includes("w-full");

  return (
    <div
      role="group"
      aria-label={ariaLabel ?? "Selector de opciones"}
      className={cn(
        "inline-flex max-w-full overflow-x-auto items-center gap-1 rounded-full border border-border/60 select-none scroll-fade-x",
        size === "xs"
          ? "bg-surface-muted/70 p-0.5 min-h-8 text-xs"
          : size === "sm"
            ? "bg-surface-muted/90 p-1 min-h-9 text-xs"
            : "bg-surface-muted/90 p-1 min-h-10 text-sm",
        isFull && "flex w-full",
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
              "flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold cursor-pointer text-center active:scale-[0.97] transition-[transform,background-color,color] duration-150 ease-out",
              isFull && "flex-1",
              size === "xs"
                ? "min-h-[30px] px-3 py-0.5 text-xs"
                : size === "sm"
                  ? "min-h-[32px] px-3.5 py-1"
                  : "min-h-[36px] px-4 py-1.5",
              isSelected
                ? "bg-surface text-foreground shadow-xs font-bold"
                : "text-muted hover:text-foreground"
            )}
          >
            {opt.icon ? <span className="shrink-0">{opt.icon}</span> : null}
            <span className="whitespace-nowrap">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
