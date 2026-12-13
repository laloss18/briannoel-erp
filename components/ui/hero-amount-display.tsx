import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface HeroAmountDisplayProps {
  currencySymbol?: string;
  amount: string | number;
  subtitle?: ReactNode;
  badge?: ReactNode;
  size?: "hero" | "compact";
  className?: string;
}

export function HeroAmountDisplay({
  currencySymbol = "$",
  amount,
  subtitle,
  badge,
  size = "hero",
  className,
}: HeroAmountDisplayProps) {
  const displayAmount =
    typeof amount === "number"
      ? amount.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : amount || "0,00";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-border/50 bg-surface-muted/45 px-3 py-3 text-center select-none",
        className,
      )}
    >
      {badge && <div className="mb-1.5">{badge}</div>}

      <div className="flex items-baseline justify-center gap-1.5">
        <span
          className={cn(
            "font-bold text-muted transition-colors",
            size === "hero" ? "text-lg sm:text-xl" : "text-base sm:text-lg",
          )}
        >
          {currencySymbol}
        </span>
        <span
          className={cn(
            "font-bold tracking-tight text-foreground font-mono tabular-nums leading-none transition-all",
            size === "hero" ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl",
          )}
        >
          {displayAmount}
        </span>
      </div>

      {subtitle && (
        <div className="mt-1.5 text-xs font-medium text-muted tracking-tight">
          {subtitle}
        </div>
      )}
    </div>
  );
}
