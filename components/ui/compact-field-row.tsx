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
        "flex min-h-[52px] items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-2 border border-border/50 shadow-2xs transition-all focus-within:border-primary/50",
        isClickable && "cursor-pointer hover:bg-surface-muted/50 active:scale-[0.99]",
        className
      )}
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80 shrink-0">
        {icon ? <span className="text-muted shrink-0">{icon}</span> : null}
        <span>{label}</span>
      </div>
      <div className="flex-1 min-w-0 flex items-center justify-end text-sm text-foreground">
        {children}
      </div>
    </div>
  );
}
