"use client";

import { useId, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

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
  const listaId = useId();
  const [abierto, setAbierto] = useState(false);
  const q = texto.trim().toLowerCase();

  const filtradas = useMemo(() => {
    if (!q) return opciones;
    return opciones.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.hint ?? "").toLowerCase().includes(q),
    );
  }, [opciones, q]);

  const exacta = Boolean(q) && opciones.some((o) => o.label.toLowerCase() === q);
  const puedeCrear = Boolean(onCrear) && Boolean(q) && !exacta;
  const vacias = filtradas.length === 0 && !puedeCrear;

  function elegir(opcion: ComboboxOption<T>) {
    setAbierto(false);
    onSelect?.(opcion);
  }

  function crear() {
    const limpio = texto.trim();
    if (!limpio || !onCrear) return;
    setAbierto(false);
    onCrear(limpio);
  }

  return (
    <div className={cn("relative", className)}>
      <Input
        id={id}
        role="combobox"
        aria-expanded={abierto}
        aria-controls={listaId}
        aria-autocomplete="list"
        autoComplete="off"
        value={texto}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          onTextoChange(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setAbierto(false);
        }}
      />
      {abierto ? (
        <ul
          id={listaId}
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-60 w-full overflow-auto rounded-2xl bg-surface p-1.5 shadow-float"
        >
          {filtradas.map((opcion) => (
            <li key={opcion.value} role="option" aria-selected={valorSeleccion === opcion.value}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => elegir(opcion)}
                className="flex min-h-11 w-full flex-col justify-center rounded-xl px-3 py-2 text-left hover:bg-surface-muted focus:bg-surface-muted focus:outline-none"
              >
                <span className="text-sm font-medium text-foreground">{opcion.label}</span>
                {opcion.hint ? <span className="text-xs text-muted">{opcion.hint}</span> : null}
              </button>
            </li>
          ))}
          {puedeCrear ? (
            <li role="option" aria-selected={false}>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={crear}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-primary hover:bg-primary-soft focus:bg-primary-soft focus:outline-none"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
                {etiquetaCrear ? etiquetaCrear(texto.trim()) : `Agregar «${texto.trim()}»`}
              </button>
            </li>
          ) : null}
          {vacias ? <li className="px-3 py-2 text-sm text-muted">Sin coincidencias</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
