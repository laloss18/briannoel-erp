"use client";

import { Check, Delete } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface NumericKeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit?: () => void;
  submitDisabled?: boolean;
  submitLabel?: string;
  layout?: "standard" | "fintech";
  allowDecimal?: boolean;
  compact?: boolean;
  className?: string;
}

export function NumericKeypad({
  onDigit,
  onBackspace,
  onClear,
  onSubmit,
  submitDisabled = false,
  submitLabel = "Confirmar",
  layout = "standard",
  allowDecimal = true,
  compact = true,
  className,
}: NumericKeypadProps) {
  const triggerHaptic = () => {
    try {
      if (typeof window !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(8);
      }
    } catch {
      // Ignore vibration unsupported error
    }
  };

  const handlePress = (digit: string) => {
    triggerHaptic();
    onDigit(digit);
  };

  const handleBackspace = () => {
    triggerHaptic();
    onBackspace();
  };

  const handleClear = () => {
    triggerHaptic();
    onClear();
  };

  const handleSubmit = () => {
    if (submitDisabled) return;
    triggerHaptic();
    onSubmit?.();
  };

  const keyBaseClass = compact
    ? "flex h-11 items-center justify-center rounded-xl bg-surface border border-border/55 text-base font-semibold text-foreground hover:bg-surface-muted/80 active:scale-95 transition-all cursor-pointer select-none touch-manipulation"
    : "flex h-12 sm:h-13 items-center justify-center rounded-2xl bg-surface border border-border/60 text-lg sm:text-xl font-bold text-foreground shadow-2xs hover:bg-surface-muted active:scale-95 transition-all cursor-pointer select-none touch-manipulation";

  if (layout === "fintech") {
    const fintechPillClass =
      "flex h-11 items-center justify-center rounded-xl bg-surface border border-border/55 text-base font-semibold text-foreground hover:bg-surface-muted/80 active:scale-95 transition-all cursor-pointer select-none touch-manipulation";

    return (
      <div className={cn("grid grid-cols-4 gap-1.5 pt-1 select-none", className)} role="group" aria-label="Teclado numérico">
        {/* Row 1 */}
        <button type="button" onClick={() => handlePress("1")} className={fintechPillClass} aria-label="1">
          1
        </button>
        <button type="button" onClick={() => handlePress("2")} className={fintechPillClass} aria-label="2">
          2
        </button>
        <button type="button" onClick={() => handlePress("3")} className={fintechPillClass} aria-label="3">
          3
        </button>
        <button
          type="button"
          onClick={handleClear}
          className={cn(fintechPillClass, "text-warning font-bold text-base")}
          aria-label="Limpiar monto"
        >
          C
        </button>

        {/* Row 2 */}
        <button type="button" onClick={() => handlePress("4")} className={fintechPillClass} aria-label="4">
          4
        </button>
        <button type="button" onClick={() => handlePress("5")} className={fintechPillClass} aria-label="5">
          5
        </button>
        <button type="button" onClick={() => handlePress("6")} className={fintechPillClass} aria-label="6">
          6
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitDisabled}
          className={cn(
            fintechPillClass,
            "bg-confirm hover:bg-confirm-dark text-white border-confirm-dark/30 font-bold shadow-xs",
            submitDisabled && "opacity-40 cursor-not-allowed hover:bg-confirm",
          )}
          aria-label={submitLabel}
        >
          <Check className="h-6 w-6 stroke-[3]" aria-hidden />
        </button>

        {/* Row 3 */}
        <button type="button" onClick={() => handlePress("7")} className={fintechPillClass} aria-label="7">
          7
        </button>
        <button type="button" onClick={() => handlePress("8")} className={fintechPillClass} aria-label="8">
          8
        </button>
        <button type="button" onClick={() => handlePress("9")} className={fintechPillClass} aria-label="9">
          9
        </button>
        <button
          type="button"
          disabled={!allowDecimal}
          onClick={() => {
            if (allowDecimal) handlePress(",");
          }}
          className={cn(
            fintechPillClass,
            "font-semibold text-lg text-foreground/80",
            !allowDecimal && "opacity-30 cursor-not-allowed hover:bg-surface active:scale-100",
          )}
          aria-label="Coma decimal"
        >
          ,
        </button>

        {/* Row 4 */}
        <button type="button" onClick={() => handlePress("00")} className={cn(fintechPillClass, "text-base")} aria-label="Doble cero">
          00
        </button>
        <button type="button" onClick={() => handlePress("0")} className={fintechPillClass} aria-label="0">
          0
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          className={cn(fintechPillClass, "col-span-2 text-muted hover:text-foreground")}
          aria-label="Borrar dígito"
        >
          <Delete className="h-5 w-5" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-4 select-none",
        compact ? "gap-1.5 pt-1" : "gap-2 p-2",
        className,
      )}
      role="group"
      aria-label="Teclado numérico"
    >
      {/* Row 1 */}
      <button type="button" onClick={() => handlePress("1")} className={keyBaseClass} aria-label="1">
        1
      </button>
      <button type="button" onClick={() => handlePress("2")} className={keyBaseClass} aria-label="2">
        2
      </button>
      <button type="button" onClick={() => handlePress("3")} className={keyBaseClass} aria-label="3">
        3
      </button>
      <button
        type="button"
        onClick={handleClear}
        className={cn(keyBaseClass, "text-warning font-semibold text-sm")}
        aria-label="Limpiar monto"
      >
        C
      </button>

      {/* Row 2 */}
      <button type="button" onClick={() => handlePress("4")} className={keyBaseClass} aria-label="4">
        4
      </button>
      <button type="button" onClick={() => handlePress("5")} className={keyBaseClass} aria-label="5">
        5
      </button>
      <button type="button" onClick={() => handlePress("6")} className={keyBaseClass} aria-label="6">
        6
      </button>
      <button
        type="button"
        onClick={handleBackspace}
        className={cn(keyBaseClass, "text-muted hover:text-foreground")}
        aria-label="Borrar dígito"
      >
        <Delete className="h-4.5 w-4.5" aria-hidden />
      </button>

      {/* Row 3 */}
      <button type="button" onClick={() => handlePress("7")} className={keyBaseClass} aria-label="7">
        7
      </button>
      <button type="button" onClick={() => handlePress("8")} className={keyBaseClass} aria-label="8">
        8
      </button>
      <button type="button" onClick={() => handlePress("9")} className={keyBaseClass} aria-label="9">
        9
      </button>
      <button
        type="button"
        disabled={!allowDecimal}
        onClick={() => {
          if (allowDecimal) handlePress(",");
        }}
        className={cn(
          keyBaseClass,
          "font-semibold text-lg text-foreground/80",
          !allowDecimal && "opacity-30 cursor-not-allowed hover:bg-surface active:scale-100",
        )}
        aria-label="Coma decimal"
      >
        ,
      </button>

      {/* Row 4 */}
      <button type="button" onClick={() => handlePress("00")} className={cn(keyBaseClass, "text-sm")} aria-label="Doble cero">
        00
      </button>
      <button type="button" onClick={() => handlePress("0")} className={keyBaseClass} aria-label="0">
        0
      </button>
      <button
        type="button"
        onClick={handleSubmit}
        disabled={submitDisabled}
        className={cn(
          "col-span-2 flex items-center justify-center gap-1.5 bg-confirm hover:bg-confirm-dark text-white font-semibold text-sm shadow-2xs active:scale-98 transition-all cursor-pointer",
          compact ? "h-11 rounded-xl" : "h-12 sm:h-13 rounded-2xl font-bold sm:text-base shadow-soft",
          submitDisabled && "opacity-50 cursor-not-allowed",
        )}
        aria-label={submitLabel}
      >
        <Check className="h-4.5 w-4.5 stroke-[2.5]" aria-hidden />
        <span className="truncate">{submitLabel}</span>
      </button>
    </div>
  );
}
