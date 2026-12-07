import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { Tone } from "@/lib/utils/labels";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-surface-muted text-muted",
  primary: "bg-primary-soft text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  offline: "bg-offline-soft text-offline",
};

export interface BadgeProps extends ComponentProps<"span"> {
  tone?: Tone;
  size?: "md" | "sm" | "micro";
  icon?: ReactNode;
}

export function Badge({
  tone = "neutral",
  size = "md",
  icon,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-bold tracking-[0.01em] border border-current/15",
        {
          md: "px-2.5 py-0.5 text-xs",
          sm: "px-2 py-0.5 text-xs",
          micro: "px-1.5 py-0.5 text-xs",
        }[size],
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </span>
  );
}
