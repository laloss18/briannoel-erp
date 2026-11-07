"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
}: FilterSearchBarProps) {
  const hasActiveFilters = activeFilterCount > 0;
  const computedFilterAriaLabel =
    filterAriaLabel ||
    (hasActiveFilters ? `Filtros (${activeFilterCount} activos)` : "Filtros");

  return (
    <div className={cn("flex items-center gap-2 w-full", className)}>
      {onOpenFilters && (
        <Button
          type="button"
          variant={hasActiveFilters ? "primary" : "secondary"}
          size="md"
          onClick={onOpenFilters}
          disabled={filterDisabled}
          aria-label={computedFilterAriaLabel}
          title="Filtros avanzados"
          className="relative shrink-0 h-12 w-12 min-h-[48px] p-0 flex items-center justify-center rounded-2xl shadow-2xs transition-all active:scale-95"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          {hasActiveFilters && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary text-xs font-black text-white px-1 shadow-2xs border-2 border-surface">
              {activeFilterCount}
            </span>
          )}
        </Button>
      )}

      <div className="relative flex-1 min-w-0">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={searchAriaLabel}
          className={cn(
            "h-12 min-h-[48px] pl-10 pr-9 rounded-2xl border-border/70 bg-surface shadow-2xs text-sm font-medium transition-all focus:border-primary/50 focus:ring-2 focus:ring-primary/20",
            inputClassName,
          )}
        />
        {value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Limpiar búsqueda"
            className="absolute right-3 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
