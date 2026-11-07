"use client";

import { useId, useMemo, useState } from "react";
import { Plus } from "lucide-react";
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
}: ComboboxProps<T>) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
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

  return (
    <div className={cn("relative", className)}>
      <Input
        id={id}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={texto}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          onTextoChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setIsOpen(false);
        }}
      />
      {isOpen ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-60 w-full overflow-auto rounded-2xl bg-surface p-1.5 shadow-float"
        >
          {filtered.map((option) => (
            <li key={option.value} role="option" aria-selected={valorSeleccion === option.value}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectOption(option)}
                className="flex min-h-11 w-full flex-col justify-center rounded-xl px-3 py-2 text-left hover:bg-surface-muted focus:bg-surface-muted focus:outline-none"
              >
                <span className="text-sm font-medium text-foreground">{option.label}</span>
                {option.hint ? <span className="text-xs text-muted">{option.hint}</span> : null}
              </button>
            </li>
          ))}
          {canCreate ? (
            <li role="option" aria-selected={false}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={createNew}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-primary hover:bg-primary-soft focus:bg-primary-soft focus:outline-none"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
                {etiquetaCrear ? etiquetaCrear(texto.trim()) : `Agregar «${texto.trim()}»`}
              </button>
            </li>
          ) : null}
          {isEmpty ? <li className="px-3 py-2 text-sm text-muted">Sin coincidencias</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
