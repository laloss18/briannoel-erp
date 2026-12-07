"use client";

import { useState, useSyncExternalStore } from "react";
import { LayoutGrid, Table2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ViewMode = "cards" | "table";

export interface ViewModeToggleProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
  className?: string;
}

function subscribeMedia(callback: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mql = window.matchMedia("(min-width: 768px)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getDesktopSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(min-width: 768px)").matches;
}

function getServerDesktopSnapshot(): boolean {
  return true;
}

export function useResponsiveViewMode(defaultMode: ViewMode = "cards") {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode);
  const isDesktop = useSyncExternalStore(
    subscribeMedia,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  return {
    viewMode,
    effectiveMode: (isDesktop ? viewMode : "cards") as ViewMode,
    setViewMode,
  };
}

export function ViewModeToggle({ value, onChange, className }: ViewModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Modo de visualización"
      className={cn(
        "hidden md:inline-flex items-center gap-0.5 rounded-full border border-border/90 bg-surface-muted/80 p-1",
        className,
      )}
    >
      <button
        type="button"
        aria-pressed={value === "cards"}
        aria-label="Vista en tarjetas"
        onClick={() => onChange("cards")}
        className={cn(
          "inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all cursor-pointer active:scale-95",
          value === "cards"
            ? "bg-surface text-foreground shadow-soft ring-1 ring-border/70"
            : "text-muted hover:text-foreground",
        )}
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Tarjetas</span>
      </button>

      <button
        type="button"
        aria-pressed={value === "table"}
        aria-label="Vista en tabla"
        onClick={() => onChange("table")}
        className={cn(
          "inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all cursor-pointer active:scale-95",
          value === "table"
            ? "bg-surface text-foreground shadow-soft ring-1 ring-border/70"
            : "text-muted hover:text-foreground",
        )}
      >
        <Table2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Tabla</span>
      </button>
    </div>
  );
}
