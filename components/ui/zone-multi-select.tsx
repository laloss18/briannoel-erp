"use client";

import { useId, useMemo, useState } from "react";
import { Check, CheckSquare, Search, Square, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Input } from "./input";
import type { Zona } from "@/types";

export interface ZoneMultiSelectProps {
  zonas: Zona[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Selector múltiple de zonas optimizado para escalar a cientos de zonas:
 * - Orden alfabético estricto (A-Z) en español.
 * - Búsqueda en tiempo real por nombre de zona.
 * - Selección masiva ("Seleccionar visibles", "Limpiar selección").
 * - Contador dinámico de selección.
 * - Agrupación por inicial para lectura ergonómica.
 */
export function ZoneMultiSelect({
  zonas,
  selectedIds,
  onChange,
  placeholder = "Buscar zona por nombre...",
  disabled = false,
}: ZoneMultiSelectProps) {
  const searchInputId = useId();
  const [busqueda, setBusqueda] = useState("");

  // 1. Zonas ordenadas alfabéticamente
  const zonasOrdenadas = useMemo(() => {
    return [...zonas].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
  }, [zonas]);

  // 2. Filtrado en tiempo real
  const zonasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return zonasOrdenadas;
    return zonasOrdenadas.filter((z) => z.nombre.toLowerCase().includes(q));
  }, [zonasOrdenadas, busqueda]);

  // 3. Agrupación por inicial (A-Z)
  const grupos = useMemo(() => {
    const mapa = new Map<string, Zona[]>();
    for (const z of zonasFiltradas) {
      const inicial = (z.nombre.charAt(0) || "#").toUpperCase();
      const lista = mapa.get(inicial) ?? [];
      lista.push(z);
      mapa.set(inicial, lista);
    }
    return Array.from(mapa.entries()).sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [zonasFiltradas]);

  function toggleZona(id: string) {
    if (disabled) return;
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  function seleccionarVisibles() {
    if (disabled) return;
    const idsVisibles = zonasFiltradas.map((z) => z.id);
    const nuevoSet = new Set([...selectedIds, ...idsVisibles]);
    onChange(Array.from(nuevoSet));
  }

  function limpiarSeleccion() {
    if (disabled) return;
    onChange([]);
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-surface-muted/30 p-3">
      {/* Cabecera con contador y acciones rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground">
          {selectedIds.length === 0
            ? "Todas las zonas (sin filtro específico)"
            : `${selectedIds.length} de ${zonas.length} zonas seleccionadas`}
        </span>
        <div className="flex items-center gap-2">
          {zonasFiltradas.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={seleccionarVisibles}
              className="font-medium text-primary hover:underline cursor-pointer disabled:opacity-50"
            >
              Seleccionar visibles ({zonasFiltradas.length})
            </button>
          )}
          {selectedIds.length > 0 && (
            <>
              <span className="text-muted">·</span>
              <button
                type="button"
                disabled={disabled}
                onClick={limpiarSeleccion}
                className="font-medium text-danger hover:underline cursor-pointer disabled:opacity-50"
              >
                Limpiar selección
              </button>
            </>
          )}
        </div>
      </div>

      {/* Buscador interactivo */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          id={searchInputId}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="h-9 pl-9 pr-8 text-xs bg-surface"
          aria-label="Buscar zona"
        />
        {busqueda ? (
          <button
            type="button"
            onClick={() => setBusqueda("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-muted hover:text-foreground cursor-pointer"
            aria-label="Limpiar búsqueda de zona"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {/* Lista scrolleable agrupada alfabéticamente */}
      <div className="max-h-52 overflow-y-auto pr-1 flex flex-col gap-2 rounded-xl border border-border/60 bg-surface p-2">
        {zonasFiltradas.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted">
            {busqueda ? `No se encontraron zonas que coincidan con "${busqueda}".` : "No hay zonas disponibles."}
          </p>
        ) : (
          grupos.map(([letra, lista]) => (
            <div key={letra} className="flex flex-col gap-1">
              <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted border-b border-border/40">
                {letra}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {lista.map((z) => {
                  const seleccionada = selectedIds.includes(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleZona(z.id)}
                      className={cn(
                        "group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                        seleccionada
                          ? "bg-primary-soft/80 text-primary font-semibold border border-primary/30"
                          : "hover:bg-surface-muted text-foreground border border-transparent",
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {seleccionada ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-muted group-hover:text-foreground" aria-hidden />
                        )}
                        <span className="truncate">{z.nombre}</span>
                      </div>
                      {seleccionada && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
