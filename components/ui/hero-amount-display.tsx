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
        "flex flex-col items-center justify-center py-2 text-center select-none",
        className,
      )}
    >
      {badge && <div className="mb-2">{badge}</div>}

      <div className="flex items-baseline justify-center gap-1.5">
        <span
          className={cn(
            "font-extrabold text-muted transition-colors",
            size === "hero" ? "text-xl sm:text-2xl" : "text-lg sm:text-xl",
          )}
        >
          {currencySymbol}
        </span>
        <span
          className={cn(
            "font-extrabold tracking-tight text-foreground font-mono transition-all",
            size === "hero" ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl",
          )}
        >
          {displayAmount}
        </span>
      </div>

      {subtitle && (
        <div className="mt-1 text-xs font-semibold text-muted tracking-tight">
          {subtitle}
        </div>
      )}
    </div>
  );
}
