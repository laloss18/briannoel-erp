"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

export interface ComboboxOption<T = unknown> {
  value: string;
  label: string;
  hint?: string;
  data?: T;
}

export interface ComboboxProps<T = unknown> {
  id?: string;
  texto: string;
  onTextoChange: (texto: string) => void;
  opciones: ComboboxOption<T>[];
  valorSeleccion?: string;
  onSelect?: (opcion: ComboboxOption<T>) => void;
  onCrear?: (texto: string) => void;
  etiquetaCrear?: (texto: string) => string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  emptyText?: string;
}

export function Combobox<T = unknown>({
  id,
  texto,
  onTextoChange,
  opciones,
  valorSeleccion,
  onSelect,
  onCrear,
  etiquetaCrear,
  placeholder,
  disabled = false,
  className,
  inputClassName,
  emptyText = "Sin coincidencias",
}: ComboboxProps<T>) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const query = texto.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!query) return opciones;
    return opciones.filter(
      (o) =>
        o.label.toLowerCase().includes(query) || (o.hint ?? "").toLowerCase().includes(query),
    );
  }, [opciones, query]);

  const hasExactMatch = Boolean(query) && opciones.some((o) => o.label.toLowerCase() === query);
  const canCreate = Boolean(onCrear) && Boolean(query) && !hasExactMatch;
  const isEmpty = filtered.length === 0 && !canCreate;

  // Manejar clic / touch fuera para cerrar el menú
  useEffect(() => {
    function handlePointerOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerOutside);
    document.addEventListener("touchstart", handlePointerOutside);
    return () => {
      document.removeEventListener("mousedown", handlePointerOutside);
      document.removeEventListener("touchstart", handlePointerOutside);
    };
  }, []);

  function selectOption(option: ComboboxOption<T>) {
    setIsOpen(false);
    onSelect?.(option);
  }

  function createNew() {
    const trimmed = texto.trim();
    if (!trimmed || !onCrear) return;
    setIsOpen(false);
    onCrear(trimmed);
  }

  function toggleDropdown() {
    if (disabled) return;
    if (isOpen) {
      setIsOpen(false);
    } else {
      setIsOpen(true);
      inputRef.current?.focus();
    }
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative flex items-center">
        <Input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          value={texto}
          disabled={disabled}
          placeholder={placeholder}
          className={cn("pr-11", inputClassName)}
          onChange={(e) => {
            onTextoChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (!disabled) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsOpen(false);
            } else if (e.key === "ArrowDown" && !isOpen) {
              setIsOpen(true);
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleDropdown}
          aria-label={isOpen ? "Ocultar opciones sugeridas" : "Ver opciones sugeridas"}
          className={cn(
            "absolute right-1 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:text-foreground active:scale-95 disabled:pointer-events-none disabled:opacity-40",
            isOpen && "text-foreground",
          )}
        >
          <ChevronDown
            className={cn("h-4 w-4 transition-transform duration-200", isOpen && "rotate-180")}
            aria-hidden
          />
        </button>
      </div>

      {isOpen ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1.5 max-h-60 w-full overflow-auto rounded-2xl border border-border bg-surface p-1.5 shadow-xl animate-in fade-in slide-in-from-top-1 duration-150"
        >
          {filtered.map((option) => {
            const isSelected = valorSeleccion === option.value;
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectOption(option)}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "bg-primary/10 font-bold text-primary"
                      : "hover:bg-surface-muted text-foreground",
                  )}
                >
                  <div className="flex flex-col justify-center">
                    <span className="text-sm">{option.label}</span>
                    {option.hint ? <span className="text-xs text-muted">{option.hint}</span> : null}
                  </div>
                  {isSelected ? (
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  ) : null}
                </button>
              </li>
            );
          })}
          {canCreate ? (
            <li role="option" aria-selected={false}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={createNew}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-primary hover:bg-primary-soft focus:bg-primary-soft focus:outline-none cursor-pointer"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
                {etiquetaCrear ? etiquetaCrear(texto.trim()) : `Agregar «${texto.trim()}»`}
              </button>
            </li>
          ) : null}
          {isEmpty ? (
            <li className="px-3 py-3 text-center text-xs text-muted font-medium">
              {emptyText}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
