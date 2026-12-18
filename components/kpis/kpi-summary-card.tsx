import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils/cn";

export type KpiTone = "neutral" | "success" | "warning" | "danger";

const TONE_CLASSES: Record<KpiTone, string> = {
  neutral: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export interface KpiSummaryCardProps {
  label: string;
  value?: string;
  valor?: string;
  secondary?: ReactNode;
  hint?: string;
  trend?: { texto: string; tone: "success" | "danger" | "neutral" };
  delta?: { texto: string; tone: "success" | "danger" | "neutral" };
  info?: string;
  tone?: KpiTone;
  peligro?: boolean;
  size?: "md" | "lg";
  grande?: boolean;
  className?: string;
}

export function KpiSummaryCard({
  label,
  value,
  valor,
  secondary,
  hint,
  trend,
  delta,
  info,
  tone: toneProp = "neutral",
  peligro = false,
  size = "md",
  grande = false,
  className,
}: KpiSummaryCardProps) {
  const displayValue = value ?? valor ?? "";
  const displayTrend = trend ?? delta;
  const displaySecondary = secondary ?? (hint ? <span>{hint}</span> : null);
  const effectiveTone = peligro ? "danger" : toneProp;
  const isLarge = grande || size === "lg";

  return (
    <Card className={cn("flex min-w-0 flex-col justify-between gap-1 p-3 sm:p-4", className)}>
      <div className="flex items-start justify-between gap-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted leading-tight">
          {label}
        </p>
        {info ? <InfoHint texto={info} label={`Qué significa ${label}`} /> : null}
      </div>
      <p
        className={cn(
          "font-mono font-bold tabular-nums tracking-tight leading-tight break-words",
          isLarge ? "text-2xl sm:text-3xl" : "text-lg sm:text-2xl",
          TONE_CLASSES[effectiveTone],
        )}
      >
        {displayValue}
      </p>
      {displayTrend ? (
        <p
          className={cn(
            "text-xs font-medium tabular-nums leading-snug",
            displayTrend.tone === "success"
              ? "text-success"
              : displayTrend.tone === "danger"
                ? "text-danger"
                : "text-muted",
          )}
        >
          {displayTrend.texto}
        </p>
      ) : null}
      {displaySecondary ? (
        <div className="text-xs text-muted tabular-nums leading-snug">{displaySecondary}</div>
      ) : null}
    </Card>
  );
}
