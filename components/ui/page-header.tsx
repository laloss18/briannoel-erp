import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, action, actions, className }: PageHeaderProps) {
  const trailing = action ?? actions;
  return (
    <header className={cn("flex items-start justify-between gap-3", className)}>
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <h1 className="text-[var(--text-lg)] sm:text-2xl font-bold tracking-[-0.03em] text-foreground">
          {title}
        </h1>
        {subtitle ? <div className="text-sm text-muted">{subtitle}</div> : null}
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </header>
  );
}
