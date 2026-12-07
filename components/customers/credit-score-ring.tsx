"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";

export interface CreditScoreRingProps {
  score: number | null;
  ordersCount?: number;
  daysSinceLastOrder?: number | null;
  className?: string;
}

interface ScoreTier {
  label: "Excelente" | "Regular" | "Riesgo";
  strokeClass: string;
  textClass: string;
  ringBgClass: string;
  pillClass: string;
}

function getScoreTier(score: number): ScoreTier {
  if (score >= 80) {
    return {
      label: "Excelente",
      strokeClass: "stroke-success",
      textClass: "text-success",
      ringBgClass: "bg-success/10 hover:bg-success/15",
      pillClass: "bg-success-soft text-success",
    };
  }
  if (score >= 50) {
    return {
      label: "Regular",
      strokeClass: "stroke-warning",
      textClass: "text-warning",
      ringBgClass: "bg-warning/10 hover:bg-warning/15",
      pillClass: "bg-warning-soft text-warning",
    };
  }
  return {
    label: "Riesgo",
    strokeClass: "stroke-danger",
    textClass: "text-danger",
    ringBgClass: "bg-danger/10 hover:bg-danger/15",
    pillClass: "bg-danger-soft text-danger",
  };
}

/**
 * Compact circular credit score indicator (0-100) with traffic-light border
 * and a tap-triggered tooltip explaining the rating and order history.
 */
export function CreditScoreRing({
  score,
  ordersCount = 0,
  daysSinceLastOrder = null,
  className,
}: CreditScoreRingProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (score === null || Number.isNaN(score)) {
    return <span className={cn("text-xs text-muted", className)}>Sin score</span>;
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier = getScoreTier(clamped);
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const historyText =
    ordersCount === 0
      ? "Sin pedidos registrados"
      : `${formatNumber(ordersCount)} ${ordersCount === 1 ? "pedido" : "pedidos"}`;

  const recencyText =
    daysSinceLastOrder === null || daysSinceLastOrder === undefined
      ? null
      : daysSinceLastOrder === 0
        ? "Última compra hoy"
        : `Última compra hace ${formatNumber(daysSinceLastOrder)} ${daysSinceLastOrder === 1 ? "día" : "días"}`;

  return (
    <div ref={containerRef} className={cn("relative inline-flex items-center shrink-0", className)}>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Score crediticio ${clamped} de 100 (${tier.label})`}
        aria-expanded={open}
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span
          className={cn(
            "relative inline-flex h-9 w-9 items-center justify-center rounded-full",
            tier.ringBgClass,
          )}
        >
          <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden>
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              strokeWidth="3"
              className="stroke-border/70"
            />
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={cn("transition-[stroke-dashoffset] duration-300 ease-out", tier.strokeClass)}
            />
          </svg>
          <span
            className={cn(
              "absolute inset-0 flex items-center justify-center text-xs font-extrabold tabular-nums leading-none",
              tier.textClass,
            )}
          >
            {clamped}
          </span>
        </span>
      </button>

      {open ? (
        <div
          role="tooltip"
          onClick={(event) => event.stopPropagation()}
          className="
            absolute left-0 bottom-full mb-2 z-30 w-60 rounded-xl
            border border-border bg-surface p-3 shadow-float
            text-xs text-foreground
          "
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/60">
            <span className="font-bold text-foreground">Score {clamped}/100</span>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold",
                tier.pillClass,
              )}
            >
              {tier.label}
            </span>
          </div>
          <p className="mt-1.5 font-semibold text-foreground/90">
            {historyText}
            {recencyText ? ` · ${recencyText}` : ""}
          </p>
          <p className="mt-1 text-xs leading-snug text-muted">
            Evalúa pagos puntuales frente a moras, frecuencia de compra y pedidos cancelados.
          </p>
        </div>
      ) : null}
    </div>
  );
}
