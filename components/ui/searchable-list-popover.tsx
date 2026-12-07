"use client";

import { useMemo } from "react";
import { Check, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

export interface SearchableOption {
  id: string;
  label: string;
}

export interface SearchableListPopoverProps {
  title: string;
  closeAriaLabel: string;
  listboxAriaLabel: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  searchValue: string;
  onSearchChange: (val: string) => void;
  options: SearchableOption[];
  selectedId: string;
  emptyLabel: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  className?: string;
  headerAction?: React.ReactNode;
  footerAction?: React.ReactNode;
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Reusable searchable dropdown popover for collectors, banks, and products. */
export function SearchableListPopover({
  title,
  closeAriaLabel,
  listboxAriaLabel,
  searchPlaceholder,
  searchAriaLabel,
  searchValue,
  onSearchChange,
  options,
  selectedId,
  emptyLabel,
  onSelect,
  onClose,
  className,
  headerAction,
  footerAction,
}: SearchableListPopoverProps) {
  const normalizedQuery = normalizeSearchText(searchValue.trim());
  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) return options;
    return options.filter((opt) => normalizeSearchText(opt.label).includes(normalizedQuery));
  }, [options, normalizedQuery]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      role="listbox"
      aria-label={listboxAriaLabel}
      className={cn(
        "absolute left-0 right-0 sm:right-auto sm:w-72 top-full mt-1.5 z-40 p-2.5 rounded-2xl bg-surface border border-border shadow-xl text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150",
        className,
      )}
    >
      <div className="flex items-center justify-between pb-2 px-1 border-b border-border/50">
        <span className="font-bold text-xs text-foreground">{title}</span>
        <div className="flex items-center gap-1.5">
          {headerAction}
          <button
            type="button"
            onClick={onClose}
            className="h-6 w-6 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
            aria-label={closeAriaLabel}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative mt-2">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted"
          aria-hidden="true"
        />
        <Input
          autoFocus
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchAriaLabel}
          className="h-9 min-h-[36px] pl-8 pr-3 text-xs"
        />
      </div>

      <div className="flex flex-col gap-1 pt-2 max-h-52 overflow-y-auto">
        {filteredOptions.length === 0 ? (
          <p className="px-2 py-3 text-muted text-center">{emptyLabel}</p>
        ) : (
          filteredOptions.map((option) => {
            const isActive = selectedId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => onSelect(option.id)}
                className={cn(
                  "flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                  isActive
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-surface-muted",
                )}
              >
                <span className="truncate">{option.label}</span>
                {isActive ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
              </button>
            );
          })
        )}
      </div>

      {footerAction && (
        <div className="pt-2 border-t border-border/50 mt-1">
          {footerAction}
        </div>
      )}
    </div>
  );
}
