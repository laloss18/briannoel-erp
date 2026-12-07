import { Star } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface CreditScoreStarsProps {
  score: number | null;
  className?: string;
  size?: "sm" | "md";
}

/** Renders a 0-100 behavioral credit score as a 5-star rating. */
export function CreditScoreStars({ score, className, size = "md" }: CreditScoreStarsProps) {
  if (score === null || Number.isNaN(score)) {
    return <span className={cn("text-xs text-muted", className)}>Score sin evaluar</span>;
  }

  const clampedValue = Math.max(0, Math.min(100, score));
  const filledStars = Math.round(clampedValue / 20);
  const starSize = size === "sm" ? "h-3.5 w-3.5" : "h-3.5 w-3.5 sm:h-4 sm:w-4";

  return (
    <span
      className={cn("inline-flex items-center gap-0.5 shrink-0", className)}
      aria-label={`Score crediticio ${clampedValue} de 100`}
    >
      {[0, 1, 2, 3, 4].map((index) => (
        <Star
          key={index}
          className={cn(
            starSize,
            "shrink-0",
            index < filledStars ? "fill-warning text-warning" : "text-border-strong",
          )}
          aria-hidden
        />
      ))}
      <span className="ml-1 text-xs font-bold font-mono tabular-nums text-muted">
        {clampedValue}
      </span>
    </span>
  );
}

export type ScoreEstrellasProps = CreditScoreStarsProps;
export const ScoreEstrellas = CreditScoreStars;
