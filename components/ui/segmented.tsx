"use client";

import { cn } from "@/lib/utils/cn";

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
  size?: "sm" | "md";
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  size = "md",
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex w-fit max-w-full items-center gap-1 rounded-full bg-surface-muted/90 p-1 border border-border/50 select-none shadow-2xs",
        size === "sm" ? "h-9 text-xs" : "h-11 text-sm",
        className,
      )}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center rounded-full px-3.5 font-bold transition-all duration-150 active:scale-95 select-none",
              size === "sm" ? "min-h-[28px] text-xs" : "min-h-[36px] text-xs sm:text-sm",
              isActive
                ? "bg-surface text-foreground shadow-xs font-extrabold ring-1 ring-border/40"
                : "text-muted hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
