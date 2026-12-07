import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const BASE_FIELD_CLASS =
  "w-full rounded-[var(--radius-control)] border-0 bg-surface-muted/80 px-3.5 text-base text-foreground " +
  "placeholder:text-subtle transition-[background-color,box-shadow] duration-200 ease-out " +
  "hover:bg-surface-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/25 " +
  "aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger/35 aria-[invalid=true]:bg-danger-soft/30 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const BASE_SELECT_CLASS =
  "w-full appearance-none rounded-2xl border border-border/70 bg-surface pl-3.5 pr-10 text-sm font-semibold text-foreground shadow-2xs " +
  "transition-[background-color,border-color,box-shadow] duration-200 ease-out " +
  "hover:bg-surface-muted/50 hover:border-border focus:bg-surface focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger/25 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

export interface InputProps extends ComponentProps<"input"> {
  error?: boolean | string;
}

export function Input({ className, error, ...props }: InputProps) {
  return (
    <input
      aria-invalid={Boolean(error) || props["aria-invalid"]}
      className={cn(BASE_FIELD_CLASS, "min-h-12 h-12", className)}
      {...props}
    />
  );
}

export interface SelectProps extends ComponentProps<"select"> {
  error?: boolean | string;
}

export function Select({ className, children, error, ...props }: SelectProps) {
  return (
    <div className="relative w-full min-w-0">
      <select
        aria-invalid={Boolean(error) || props["aria-invalid"]}
        className={cn(BASE_SELECT_CLASS, "min-h-12 h-12 cursor-pointer", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
        aria-hidden="true"
      />
    </div>
  );
}

export interface TextareaProps extends ComponentProps<"textarea"> {
  error?: boolean | string;
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={Boolean(error) || props["aria-invalid"]}
      className={cn(BASE_FIELD_CLASS, "min-h-24 py-3", className)}
      {...props}
    />
  );
}
