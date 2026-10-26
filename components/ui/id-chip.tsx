import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export interface IdChipProps extends ComponentProps<"span"> {}

export function IdChip({ className, children, ...props }: IdChipProps) {
  return (
    <span
      className={cn(
        "font-mono text-xs font-semibold bg-surface-muted px-2 py-0.5 rounded border border-border/60 text-foreground/90",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
