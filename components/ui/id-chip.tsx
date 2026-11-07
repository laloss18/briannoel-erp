import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

export type IdChipTone = "neutral" | "primary" | "success" | "warning" | "danger";

export interface IdChipProps extends ComponentProps<"span"> {
  tone?: IdChipTone;
}

const TONE_CLASSES: Record<IdChipTone, string> = {
  neutral: "bg-surface-muted text-foreground/90 border-border/60",
  primary: "bg-primary-soft text-primary border-primary/30",
  success: "bg-success-soft text-success border-success/30",
  warning: "bg-warning-soft text-warning border-warning/30",
  danger: "bg-danger-soft text-danger border-danger/30",
};

export function IdChip({ className, tone = "neutral", children, ...props }: IdChipProps) {
  return (
    <span
      className={cn(
        "font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center leading-normal",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
