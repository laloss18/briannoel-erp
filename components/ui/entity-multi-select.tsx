"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Check, CheckSquare, Search, Square, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Input } from "./input";

export interface EntityMultiSelectProps<T> {
  items: T[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  placeholder?: string;
  searchAriaLabel?: string;
  disabled?: boolean;
  layout?: "grid" | "pills";
  groupByLetter?: boolean;
  headerContent?: ReactNode;
  emptyMessage?: (query: string) => string;
}

export function EntityMultiSelect<T>({
  items,
  selectedIds,
  onChange,
  getId,
  getLabel,
  placeholder = "Buscar...",
  searchAriaLabel = "Buscar",
  disabled = false,
  layout = "grid",
  groupByLetter = false,
  headerContent,
  emptyMessage,
}: EntityMultiSelectProps<T>) {
  const searchInputId = useId();
  const [searchQuery, setSearchQuery] = useState("");

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) =>
      getLabel(a).localeCompare(getLabel(b), "es", { sensitivity: "base" }),
    );
  }, [items, getLabel]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedItems;
    return sortedItems.filter((item) => getLabel(item).toLowerCase().includes(q));
  }, [sortedItems, searchQuery, getLabel]);

  const groupedItems = useMemo(() => {
    if (!groupByLetter) return null;
    const map = new Map<string, T[]>();
    for (const item of filteredItems) {
      const label = getLabel(item);
      const initial = (label.charAt(0) || "#").toUpperCase();
      const list = map.get(initial) ?? [];
      list.push(item);
      map.set(initial, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [filteredItems, groupByLetter, getLabel]);

  function toggleItem(id: string) {
    if (disabled) return;
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  const defaultEmptyText = searchQuery
    ? `No se encontraron coincidencias para "${searchQuery}".`
    : "No hay elementos disponibles.";

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-surface-muted/30 p-3">
      {headerContent}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          id={searchInputId}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="h-9 pl-9 pr-8 text-xs bg-surface"
          aria-label={searchAriaLabel}
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-muted hover:text-foreground cursor-pointer"
            aria-label={`Limpiar ${searchAriaLabel.toLowerCase()}`}
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {layout === "pills" ? (
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 rounded-xl">
          {filteredItems.length === 0 ? (
            <p className="p-2 text-xs text-muted italic">
              {emptyMessage ? emptyMessage(searchQuery) : defaultEmptyText}
            </p>
          ) : (
            filteredItems.map((item) => {
              const id = getId(item);
              const label = getLabel(item);
              const isSelected = selectedIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleItem(id)}
                  disabled={disabled}
                  className={cn(
                    "min-h-9 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer inline-flex items-center gap-1.5",
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-surface text-foreground/80 border-border/80 hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {isSelected ? <Check className="h-3 w-3 stroke-[3]" aria-hidden /> : null}
                  <span>{label}</span>
                </button>
              );
            })
          )}
        </div>
      ) : (
        <div className="max-h-52 overflow-y-auto pr-1 flex flex-col gap-2 rounded-xl border border-border/60 bg-surface p-2">
          {filteredItems.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted">
              {emptyMessage ? emptyMessage(searchQuery) : defaultEmptyText}
            </p>
          ) : groupedItems ? (
            groupedItems.map(([letter, list]) => (
              <div key={letter} className="flex flex-col gap-1">
                <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted border-b border-border/40">
                  {letter}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {list.map((item) => {
                    const id = getId(item);
                    const label = getLabel(item);
                    const isSelected = selectedIds.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleItem(id)}
                        className={cn(
                          "group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                          isSelected
                            ? "bg-primary-soft/80 text-primary font-semibold border border-primary/30"
                            : "hover:bg-surface-muted text-foreground border border-transparent",
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                          ) : (
                            <Square
                              className="h-4 w-4 shrink-0 text-muted group-hover:text-foreground"
                              aria-hidden
                            />
                          )}
                          <span className="truncate">{label}</span>
                        </div>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {filteredItems.map((item) => {
                const id = getId(item);
                const label = getLabel(item);
                const isSelected = selectedIds.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleItem(id)}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                      isSelected
                        ? "bg-primary-soft/80 text-primary font-semibold border border-primary/30"
                        : "hover:bg-surface-muted text-foreground border border-transparent",
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                      ) : (
                        <Square
                          className="h-4 w-4 shrink-0 text-muted group-hover:text-foreground"
                          aria-hidden
                        />
                      )}
                      <span className="truncate">{label}</span>
                    </div>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
