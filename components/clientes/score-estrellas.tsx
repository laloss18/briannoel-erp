import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ScoreEstrellasProps {
  score: number | null;
  className?: string;
}

/** Score crediticio (0-100) representado en 5 estrellas. */
export function ScoreEstrellas({ score, className }: ScoreEstrellasProps) {
  if (score === null || Number.isNaN(score)) {
    return <span className={cn("text-sm text-muted", className)}>Score sin evaluar</span>;
  }

  const valor = Math.max(0, Math.min(100, score));
  const estrellas = Math.round(valor / 20);

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`Score crediticio ${valor} de 100`}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <Star
          key={i}
          className={cn(
            "h-4 w-4",
            i < estrellas ? "fill-warning text-warning" : "text-border-strong",
          )}
          aria-hidden
        />
      ))}
      <span className="ml-1 text-xs font-medium text-muted">{valor}</span>
    </span>
  );
}
