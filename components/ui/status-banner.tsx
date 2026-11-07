import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { Tone } from "@/lib/utils/labels";

const BANNER_TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-surface-muted text-muted border-border/60",
  primary: "bg-primary-soft text-primary border-primary-soft",
  success: "bg-success-soft text-success border-success-soft",
  warning: "bg-warning-soft text-warning border-warning-soft",
  danger: "bg-danger-soft text-danger border-danger-soft",
  info: "bg-info-soft text-info border-info-soft",
  offline: "bg-offline-soft text-offline border-offline-soft",
};

export interface StatusBannerProps extends ComponentProps<"div"> {
  tone?: Tone;
  icon?: LucideIcon;
  children: ReactNode;
}

export function StatusBanner({
  tone = "neutral",
  icon: Icon,
  className,
  children,
  ...props
}: StatusBannerProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium border",
        BANNER_TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span className="flex-1 min-w-0">{children}</span>
    </div>
  );
}
