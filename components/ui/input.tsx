import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

const BASE_FIELD_CLASS =
  "w-full rounded-[var(--radius-input)] border-0 bg-surface-muted/80 px-3.5 text-base text-foreground " +
  "placeholder:text-subtle transition-[background-color,box-shadow] duration-200 ease-out " +
  "hover:bg-surface-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/25 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(BASE_FIELD_CLASS, "min-h-[48px] h-12", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(BASE_FIELD_CLASS, "min-h-[48px] h-12 cursor-pointer", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(BASE_FIELD_CLASS, "min-h-24 py-3", className)} {...props} />;
}
