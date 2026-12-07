"use client";

import { X } from "lucide-react";

export interface ActiveFilterChipItem {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface ActiveFilterChipsBarProps {
  chips: ActiveFilterChipItem[];
  onClearAll: () => void;
}

export function ActiveFilterChipsBar({ chips, onClearAll }: ActiveFilterChipsBarProps) {
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 animate-in fade-in duration-150">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          aria-label={`Quitar filtro ${chip.label}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft/80 border border-primary/30 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary-soft hover:border-primary/50 active:scale-95 transition-all cursor-pointer min-h-[32px]"
        >
          <span>{chip.label}</span>
          <X className="h-3 w-3 stroke-[2.5] text-primary/70 hover:text-primary shrink-0" aria-hidden />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-muted hover:text-danger hover:bg-danger-soft/30 active:scale-95 transition-all cursor-pointer min-h-[32px]"
      >
        Limpiar todo
      </button>
    </div>
  );
}
