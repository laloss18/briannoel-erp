import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface ResponsiveContainerProps extends ComponentProps<"div"> {
  children: ReactNode;
  className?: string;
  size?: "default" | "narrow" | "wide" | "full";
}

const MAX_WIDTHS = {
  narrow: "max-w-4xl",
  default: "max-w-7xl",
  wide: "max-w-[1400px]",
  full: "max-w-none",
};

export function ResponsiveContainer({
  children,
  className,
  size = "default",
  ...props
}: ResponsiveContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 px-3.5 sm:px-6 lg:px-8",
        MAX_WIDTHS[size],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
