"use client";

import type { ReactNode } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface FilterSearchBarProps {
  /** Current text query */
  value: string;
  /** Change callback */
  onChange: (value: string) => void;
  /** Input placeholder */
  placeholder?: string;
  /** Callback when pressing the filter button. If omitted, button is not rendered */
  onOpenFilters?: () => void;
  /** Active filter count to display in badge */
  activeFilterCount?: number;
  /** Accessible label for search input */
  searchAriaLabel?: string;
  /** Accessible label for filter button */
  filterAriaLabel?: string;
  /** Optional container class */
  className?: string;
  /** Optional input class */
  inputClassName?: string;
  /** Whether the filter button is disabled */
  filterDisabled?: boolean;
  /** Optional custom action rendered inside the right end of the search bar */
  rightAction?: ReactNode;
}

/**
 * Reusable Apple-Fintech Filter and Search Bar component.
 * Combines an ergonomic 48px tactile filter button with a clean search input and quick-clear action.
 */
export function FilterSearchBar({
  value,
  onChange,
  placeholder = "Buscar...",
  onOpenFilters,
  activeFilterCount = 0,
  searchAriaLabel = "Buscar",
  filterAriaLabel,
  className,
  inputClassName,
  filterDisabled = false,
  rightAction,
}: FilterSearchBarProps) {
  const hasActiveFilters = activeFilterCount > 0;
  const computedFilterAriaLabel =
    filterAriaLabel ||
    (hasActiveFilters ? `Filtros (${activeFilterCount} activos)` : "Filtros");

  return (
    <div
      className={cn(
        "group relative flex items-center w-full min-h-[48px] h-12 rounded-full border border-border/80 bg-surface shadow-2xs hover:border-border-strong focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 transition-all pl-3.5 pr-2 gap-2",
        className,
      )}
    >
      <Search
        className="pointer-events-none h-4 w-4 shrink-0 text-muted transition-colors group-focus-within:text-primary"
        aria-hidden="true"
      />

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={searchAriaLabel}
        className={cn(
          "flex-1 min-w-0 bg-transparent border-0 outline-none text-sm font-medium text-foreground placeholder:text-muted focus:outline-none focus:ring-0 px-1",
          inputClassName,
        )}
      />

      {value.trim().length > 0 && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Limpiar búsqueda"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {onOpenFilters && (
        <>
          <div className="h-5 w-[1px] bg-border/60 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={onOpenFilters}
            disabled={filterDisabled}
            aria-label={computedFilterAriaLabel}
            title={computedFilterAriaLabel}
            className={cn(
              "relative flex items-center justify-center h-8 min-h-[32px] px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0",
              hasActiveFilters
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "bg-surface-muted hover:bg-border/60 text-muted hover:text-foreground",
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {hasActiveFilters && (
              <span className="ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-surface text-primary text-xs font-bold px-1 leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>
        </>
      )}

      {rightAction && (
        <>
          <div className="h-5 w-[1px] bg-border/60 shrink-0" aria-hidden="true" />
          {rightAction}
        </>
      )}
    </div>
  );
}
