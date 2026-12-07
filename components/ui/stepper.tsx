import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
  ariaLabel?: string;
  editableInput?: {
    id?: string;
    rawValue: string;
    onRawChange: (rawValue: string) => void;
    unitLabel?: string;
  };
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  disabled = false,
  className,
  size = "md",
  ariaLabel = "Cantidad",
  editableInput,
}: StepperProps) {
  const isMin = typeof min === "number" && value <= min;
  const isMax = typeof max === "number" && value >= max;

  const handleDecrement = () => {
    if (disabled || isMin) return;
    onChange(Math.max(min, value - step));
  };

  const handleIncrement = () => {
    if (disabled || isMax) return;
    const next = value + step;
    onChange(typeof max === "number" ? Math.min(max, next) : next);
  };

  const isLg = size === "lg";
  const isSm = size === "sm";

  return (
    <div
      className={cn(
        "inline-flex items-center select-none",
        isSm ? "gap-1" : "gap-2",
        className,
      )}
      role="group"
      aria-label={ariaLabel}
    >
      <button
        type="button"
        disabled={disabled || isMin}
        onClick={handleDecrement}
        aria-label={`Disminuir ${ariaLabel}`}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border border-border/80 bg-surface text-foreground transition-all duration-150 cursor-pointer shadow-2xs",
          "hover:bg-surface-muted active:scale-90 motion-reduce:transform-none",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25",
          "disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100",
          isLg ? "h-12 w-12 text-base" : isSm ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm",
        )}
      >
        <Minus className={cn("stroke-[2.5]", isLg ? "h-5 w-5" : isSm ? "h-3.5 w-3.5" : "h-4 w-4")} aria-hidden="true" />
      </button>

      {editableInput ? (
        <input
          id={editableInput.id}
          inputMode="numeric"
          pattern="[0-9]*"
          value={editableInput.rawValue}
          onChange={(e) => editableInput.onRawChange(e.target.value.replace(/\D/g, ""))}
          placeholder={String(min || 1)}
          aria-label={ariaLabel}
          className={cn(
            "text-center font-mono font-bold text-foreground text-sm p-0 border-0 bg-transparent focus-visible:ring-0 focus-visible:outline-none",
            isSm ? "w-9 h-8" : "w-12 h-9",
          )}
        />
      ) : (
        <span
          className={cn(
            "flex items-center justify-center font-mono font-bold text-foreground tracking-tight",
            isSm ? "min-w-[2.25rem] text-sm" : "min-w-[3rem]",
            isLg ? "text-xl" : !isSm && "text-base",
          )}
          aria-live="polite"
        >
          {value}
        </span>
      )}

      <button
        type="button"
        disabled={disabled || isMax}
        onClick={handleIncrement}
        aria-label={`Aumentar ${ariaLabel}`}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border border-border/80 bg-surface text-foreground transition-all duration-150 cursor-pointer shadow-2xs",
          "hover:bg-surface-muted active:scale-90 motion-reduce:transform-none",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25",
          "disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100",
          isLg ? "h-12 w-12 text-base" : isSm ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm",
        )}
      >
        <Plus className={cn("stroke-[2.5]", isLg ? "h-5 w-5" : isSm ? "h-3.5 w-3.5" : "h-4 w-4")} aria-hidden="true" />
      </button>
      {editableInput?.unitLabel ? (
        <span className="text-xs font-semibold text-muted pr-1">{editableInput.unitLabel}</span>
      ) : null}
    </div>
  );
}
