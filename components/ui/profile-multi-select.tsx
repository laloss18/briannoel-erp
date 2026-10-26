"use client";

import { useId, useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Input } from "./input";
import type { Profile } from "@/types";

export interface ProfileMultiSelectProps {
  label: string;
  profiles: Profile[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Selector múltiple de promotores / supervisores:
 * - Orden alfabético A-Z en español.
 * - Búsqueda interactiva en tiempo real por nombre.
 * - Chips táctiles con feedback visual claro.
 * - Acción rápida para limpiar selección.
 */
export function ProfileMultiSelect({
  label,
  profiles,
  selectedIds,
  onChange,
  placeholder,
  disabled = false,
}: ProfileMultiSelectProps) {
  const searchInputId = useId();
  const [busqueda, setBusqueda] = useState("");

  const placeholderTexto = placeholder ?? `Buscar ${label.toLowerCase()}...`;

  // 1. Perfiles ordenados alfabéticamente A-Z
  const ordenados = useMemo(() => {
    return [...profiles].sort((a, b) =>
      a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
    );
  }, [profiles]);

  // 2. Coincidencias en tiempo real
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return ordenados;
    return ordenados.filter((p) => p.name.toLowerCase().includes(q));
  }, [ordenados, busqueda]);

  function toggleProfile(id: string) {
    if (disabled) return;
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  function limpiarSeleccion() {
    if (disabled) return;
    onChange([]);
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-surface-muted/30 p-3">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={searchInputId} className="font-semibold uppercase tracking-wider text-muted">
          {label}
        </label>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={limpiarSeleccion}
            disabled={disabled}
            aria-label={`Limpiar selección de ${label}`}
            className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
          >
            Limpiar ({selectedIds.length})
          </button>
        )}
      </div>

      {/* Input de búsqueda interactiva */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          id={searchInputId}
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder={placeholderTexto}
          disabled={disabled}
          className="pl-9 pr-8 text-xs h-9 bg-surface"
        />
        {busqueda ? (
          <button
            type="button"
            onClick={() => setBusqueda("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground cursor-pointer"
            aria-label="Limpiar búsqueda"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {/* Lista de perfiles coincidentes */}
      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 rounded-xl">
        {filtrados.length === 0 ? (
          <p className="p-2 text-xs text-muted italic">
            No se encontraron {label.toLowerCase()} que coincidan con &quot;{busqueda}&quot;.
          </p>
        ) : (
          filtrados.map((p) => {
            const activo = selectedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleProfile(p.id)}
                disabled={disabled}
                className={cn(
                  "min-h-9 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer inline-flex items-center gap-1.5",
                  activo
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-surface text-foreground/80 border-border/80 hover:border-primary/50 hover:text-foreground",
                )}
              >
                {activo ? <Check className="h-3 w-3 stroke-[3]" aria-hidden /> : null}
                <span>{p.name}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
