"use client";

import { EntityMultiSelect } from "./entity-multi-select";
import type { Profile } from "@/types";

export interface ProfileMultiSelectProps {
  label: string;
  profiles: Profile[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function ProfileMultiSelect({
  label,
  profiles,
  selectedIds,
  onChange,
  placeholder,
  disabled = false,
}: ProfileMultiSelectProps) {
  const placeholderText = placeholder ?? `Buscar ${label.toLowerCase()}...`;

  function clearSelection() {
    if (disabled) return;
    onChange([]);
  }

  const headerContent = (
    <div className="flex items-center justify-between text-xs">
      <span className="font-semibold uppercase tracking-wider text-muted">
        {label}
      </span>
      {selectedIds.length > 0 && (
        <button
          type="button"
          onClick={clearSelection}
          disabled={disabled}
          aria-label={`Limpiar selección de ${label}`}
          className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
        >
          Limpiar ({selectedIds.length})
        </button>
      )}
    </div>
  );

  return (
    <EntityMultiSelect<Profile>
      items={profiles}
      selectedIds={selectedIds}
      onChange={onChange}
      getId={(p) => p.id}
      getLabel={(p) => p.name}
      placeholder={placeholderText}
      searchAriaLabel={`Buscar ${label}`}
      disabled={disabled}
      layout="pills"
      headerContent={headerContent}
      emptyMessage={(query) =>
        `No se encontraron ${label.toLowerCase()} que coincidan con "${query}".`
      }
    />
  );
}
