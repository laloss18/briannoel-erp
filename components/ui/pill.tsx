import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type PillTone = "default" | "primary" | "success" | "warning" | "muted";

export interface PillProps extends ComponentProps<"button"> {
  icon?: ReactNode;
  label: ReactNode;
  sublabel?: ReactNode;
  chevron?: boolean;
  tone?: PillTone;
  active?: boolean;
}

const TONE_CLASSES: Record<PillTone, { base: string; active: string; iconBg: string }> = {
  default: {
    base: "bg-surface text-foreground border-border/80 hover:bg-surface-muted",
    active: "bg-primary-soft text-primary border-primary/30",
    iconBg: "bg-surface-muted text-muted",
  },
  primary: {
    base: "bg-primary-soft text-primary border-primary/25 hover:bg-primary-border/60",
    active: "bg-primary text-primary-foreground border-primary",
    iconBg: "bg-primary/10 text-primary",
  },
  success: {
    base: "bg-success-soft text-success border-success/25 hover:bg-success-border/60",
    active: "bg-success text-success-foreground border-success",
    iconBg: "bg-success/15 text-success",
  },
  warning: {
    base: "bg-warning-soft text-warning border-warning/25 hover:bg-warning-border/60",
    active: "bg-warning text-warning-foreground border-warning",
    iconBg: "bg-warning/15 text-warning",
  },
  muted: {
    base: "bg-surface-muted/90 text-muted border-border/60 hover:bg-surface-muted",
    active: "bg-surface text-foreground border-border",
    iconBg: "bg-surface text-subtle",
  },
};

export function Pill({
  icon,
  label,
  sublabel,
  chevron = true,
  tone = "default",
  active = false,
  className,
  disabled,
  type = "button",
  ...props
}: PillProps) {
  const currentTone = TONE_CLASSES[tone];

  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all duration-150 select-none cursor-pointer",
        "shadow-2xs active:scale-[0.98] motion-reduce:transform-none",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        active ? currentTone.active : currentTone.base,
        className,
      )}
      {...props}
    >
      {icon && (
        <span
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs transition-colors",
            active ? "bg-surface/20 text-current" : currentTone.iconBg,
          )}
        >
          {icon}
        </span>
      )}

      <span className="truncate">{label}</span>

      {sublabel && (
        <span className="rounded-full bg-surface-muted/80 px-1.5 py-0.5 text-xs font-semibold text-muted">
          {sublabel}
        </span>
      )}

      {chevron && (
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-150",
            active && "rotate-180 opacity-100",
          )}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
