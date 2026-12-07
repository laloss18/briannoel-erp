import type { ComponentProps } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/cn";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg" | "compact";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-soft hover:bg-primary-hover active:bg-primary-active",
  secondary:
    "bg-surface text-foreground border border-border/90 shadow-soft hover:bg-surface-muted active:bg-surface-muted",
  outline:
    "bg-primary-soft text-primary border border-primary-border/80 hover:bg-primary-border/50 active:bg-primary-border/50",
  ghost:
    "bg-transparent text-muted hover:bg-surface-muted hover:text-foreground active:bg-surface-muted",
  danger:
    "bg-danger text-danger-foreground shadow-soft hover:brightness-110 active:brightness-95",
  success:
    "bg-success text-success-foreground shadow-soft hover:brightness-110 active:brightness-95",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "min-h-[44px] px-3.5 text-xs font-bold gap-1.5",
  md: "min-h-[48px] px-4 text-sm font-bold gap-2",
  lg: "min-h-[56px] px-6 text-base font-bold gap-2.5",
  compact: "min-h-[36px] px-2.5 text-xs font-semibold gap-1",
};

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  isLoading?: boolean;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  isLoading = false,
  loading = false,
  disabled,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const busy = isLoading || loading;
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(
        "inline-flex cursor-pointer select-none items-center justify-center rounded-[var(--radius-control)] font-bold tracking-[-0.01em]",
        "transition-[background-color,border-color,color,box-shadow,transform,filter] duration-160 ease-out",
        "active:scale-[0.98] motion-reduce:transform-none",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {busy ? <Spinner className="h-4 w-4 shrink-0" /> : null}
      {children}
    </button>
  );
}
