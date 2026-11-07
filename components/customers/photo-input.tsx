"use client";

import { useId, useRef, useState } from "react";
import { Camera, ImageUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PhotoInputProps {
  etiqueta: string;
  value: string | null;
  onChange: (value: string | null) => void;
}

/** Optional photo capture input (facade, ID document, or customer portrait). */
export function PhotoInput({ etiqueta, value, onChange }: PhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [fileName, setFileName] = useState<string | null>(null);

  function handleSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    onChange(`clientes/pendiente/${Date.now()}-${file.name}`);
    event.target.value = "";
  }

  function handleClear() {
    setFileName(null);
    onChange(null);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">
        {etiqueta} <span className="font-normal text-muted">(opcional)</span>
      </span>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleSelect}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-2xl bg-surface p-2 shadow-soft">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ImageUp className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-muted">
            {fileName ?? "Foto guardada"}
          </span>
          <Button variant="ghost" size="sm" onClick={handleClear}>
            <X className="h-4 w-4" aria-hidden />
            Quitar
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => inputRef.current?.click()}>
          <Camera className="h-5 w-5" aria-hidden />
          Tomar o adjuntar foto
        </Button>
      )}
    </div>
  );
}

export type FotoInputProps = PhotoInputProps;
export const FotoInput = PhotoInput;
