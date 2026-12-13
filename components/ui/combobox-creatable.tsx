"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface ComboboxOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface ComboboxCreatableProps {
  id?: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  onCreate?: (name: string) => Promise<string | void> | string | void;
  placeholder?: string;
  createLabel?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  emptyText?: string;
}

export function ComboboxCreatable({
  id: propId,
  options,
  value,
  onChange,
  onCreate,
  placeholder = "Buscar o seleccionar...",
  createLabel = "Crear nuevo",
  disabled = false,
  required = false,
  className,
  emptyText = "Sin coincidencias",
}: ComboboxCreatableProps) {
  const autoId = useId();
  const inputId = propId ?? autoId;
  const listboxId = `${inputId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [isCreating, setIsCreating] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  // Filter options based on typed text
  const filteredOptions = query.trim()
    ? options.filter((opt) => {
        const text = `${opt.label} ${opt.sublabel ?? ""}`.toLowerCase();
        return text.includes(query.toLowerCase());
      })
    : options;

  const exactMatch = options.some(
    (opt) => opt.label.trim().toLowerCase() === query.trim().toLowerCase(),
  );
  const canCreate = Boolean(onCreate && query.trim() && !exactMatch);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        // Reset query text to current selection label
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (val: string) => {
    onChange(val);
    setQuery("");
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleCreate = async () => {
    if (!onCreate || !query.trim() || isCreating) return;
    try {
      setIsCreating(true);
      const newId = await onCreate(query.trim());
      if (newId) {
        onChange(newId);
      }
      setQuery("");
      setIsOpen(false);
    } finally {
      setIsCreating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (!isOpen && (e.key === "ArrowDown" || e.key === "Enter")) {
      e.preventDefault();
      setIsOpen(true);
      return;
    }

    if (e.key === "Escape") {
      setIsOpen(false);
      setQuery("");
      return;
    }

    const totalItems = filteredOptions.length + (canCreate ? 1 : 0);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % (totalItems || 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + totalItems) % (totalItems || 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (canCreate && highlightedIndex === filteredOptions.length) {
        handleCreate();
      } else if (filteredOptions[highlightedIndex]) {
        handleSelect(filteredOptions[highlightedIndex].value);
      }
    }
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Hidden input for HTML5 required form validation */}
      {required && (
        <input
          type="text"
          value={value}
          readOnly
          tabIndex={-1}
          required={required}
          className="sr-only"
        />
      )}

      {/* Main input / selected display */}
      <div className="relative flex items-center">
        {(isOpen || !selectedOption) && (
          <Search
            className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted shrink-0"
            aria-hidden
          />
        )}

        {!isOpen && selectedOption && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!disabled) {
                setIsOpen(true);
                setQuery("");
                setTimeout(() => inputRef.current?.focus(), 0);
              }
            }}
            aria-hidden
            tabIndex={-1}
            className={cn(
              "flex h-10 w-full items-center rounded-xl border border-border/70 bg-surface pl-3 pr-10 text-left text-xs font-medium text-foreground hover:border-border-strong transition-colors cursor-pointer",
              disabled && "cursor-not-allowed opacity-60 bg-surface-muted/50",
            )}
          >
            <span className="truncate">{selectedOption.label}</span>
          </button>
        )}

        <input
          id={inputId}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          disabled={disabled}
          value={isOpen ? query : selectedOption?.label ?? ""}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onFocus={() => {
            setIsOpen(true);
            setQuery("");
          }}
          onKeyDown={handleKeyDown}
          placeholder={selectedOption?.label || placeholder}
          className={cn(
            !isOpen && selectedOption
              ? "sr-only"
              : "h-10 w-full rounded-xl border border-border/70 bg-surface pl-8.5 pr-10 text-xs font-medium text-foreground placeholder:text-muted/70 hover:border-border-strong focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors",
            disabled && "cursor-not-allowed opacity-60 bg-surface-muted/50",
          )}
        />

        <div className="absolute right-1.5 flex items-center">
          {value && !disabled ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setQuery("");
                setIsOpen(false);
              }}
              className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted/70 cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
              aria-label="Limpiar selección"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                if (!disabled) {
                  setIsOpen((prev) => !prev);
                  inputRef.current?.focus();
                }
              }}
              className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted/70 cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
              aria-label="Desplegar opciones"
              tabIndex={-1}
            >
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  isOpen && "rotate-180",
                )}
              />
            </button>
          )}
        </div>
      </div>

      {/* Floating Dropdown List */}
      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-xl border border-border/90 bg-surface shadow-lg animate-in fade-in-0 zoom-in-95 duration-100 p-1 space-y-0.5"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;

              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelect(opt.value)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                    isSelected
                      ? "bg-primary/10 text-primary font-bold"
                      : isHighlighted
                        ? "bg-surface-muted text-foreground"
                        : "text-foreground/80 hover:bg-surface-muted hover:text-foreground",
                  )}
                >
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="truncate font-semibold">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="text-[10px] text-muted truncate">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })
          ) : !canCreate ? (
            <div className="p-3 text-center text-xs text-muted">
              {emptyText}
            </div>
          ) : null}

          {/* Quick Create Action */}
          {canCreate && (
            <button
              type="button"
              onClick={handleCreate}
              disabled={isCreating}
              onMouseEnter={() => setHighlightedIndex(filteredOptions.length)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-primary transition-colors cursor-pointer border-t border-border/50",
                highlightedIndex === filteredOptions.length
                  ? "bg-primary/10"
                  : "hover:bg-primary/5",
              )}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {isCreating ? "Creando..." : `${createLabel} "${query.trim()}"`}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
