"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface CompactFieldRowProps {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

export function CompactFieldRow({
  label,
  icon,
  children,
  className,
  onClick,
}: CompactFieldRowProps) {
  const isClickable = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      className={cn(
        "flex min-h-[44px] items-center justify-between gap-2.5 rounded-xl bg-surface px-3 py-2 border border-border/70 transition-colors focus-within:border-primary/50",
        isClickable && "cursor-pointer hover:border-border-strong hover:bg-surface-muted/40 active:scale-[0.99]",
        className
      )}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-muted shrink-0">
        {icon ? <span className="text-muted shrink-0">{icon}</span> : null}
        <span>{label}</span>
      </div>
      <div className="flex-1 min-w-0 flex items-center justify-end text-xs sm:text-sm font-semibold text-foreground">
        {children}
      </div>
    </div>
  );
}
