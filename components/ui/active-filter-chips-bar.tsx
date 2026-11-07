"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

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
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <Button
          key={chip.key}
          type="button"
          variant="outline"
          size="compact"
          onClick={chip.onRemove}
          aria-label={`Quitar filtro ${chip.label}`}
          className="rounded-full px-3 py-1 text-xs font-semibold gap-1 min-h-[36px]"
        >
          <span>{chip.label}</span>
          <X className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="compact"
        onClick={onClearAll}
        className="rounded-full px-3 py-1 text-xs font-semibold min-h-[36px]"
      >
        Limpiar todo
      </Button>
    </div>
  );
}
