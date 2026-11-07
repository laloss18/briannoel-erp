"use client";

import { useMemo } from "react";
import { EntityMultiSelect } from "./entity-multi-select";
import type { Zone } from "@/types";

export interface ZoneMultiSelectProps {
  zonas: Zone[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function ZoneMultiSelect({
  zonas: zones,
  selectedIds,
  onChange,
  placeholder = "Buscar zona por nombre...",
  disabled = false,
}: ZoneMultiSelectProps) {
  const sortedZones = useMemo(() => {
    return [...zones].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
  }, [zones]);

  function selectAll() {
    if (disabled) return;
    onChange(sortedZones.map((z) => z.id));
  }

  function clearSelection() {
    if (disabled) return;
    onChange([]);
  }

  const headerContent = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="font-semibold text-foreground">
        {selectedIds.length === 0
          ? "Todas las zonas (sin filtro específico)"
          : `${selectedIds.length} de ${zones.length} zonas seleccionadas`}
      </span>
      <div className="flex items-center gap-2">
        {zones.length > 0 && (
          <button
            type="button"
            disabled={disabled}
            onClick={selectAll}
            className="font-medium text-primary hover:underline cursor-pointer disabled:opacity-50"
          >
            Seleccionar todas ({zones.length})
          </button>
        )}
        {selectedIds.length > 0 && (
          <>
            <span className="text-muted">·</span>
            <button
              type="button"
              disabled={disabled}
              onClick={clearSelection}
              className="font-medium text-danger hover:underline cursor-pointer disabled:opacity-50"
            >
              Limpiar selección
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <EntityMultiSelect<Zone>
      items={zones}
      selectedIds={selectedIds}
      onChange={onChange}
      getId={(z) => z.id}
      getLabel={(z) => z.nombre}
      placeholder={placeholder}
      searchAriaLabel="Buscar zona"
      disabled={disabled}
      layout="grid"
      groupByLetter={true}
      headerContent={headerContent}
      emptyMessage={(query) =>
        query
          ? `No se encontraron zonas que coincidan con "${query}".`
          : "No hay zonas disponibles."
      }
    />
  );
}
