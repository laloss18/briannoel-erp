"use client";

import { useId, useRef, useState } from "react";
import { Camera, ImageUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface FotoInputProps {
  etiqueta: string;
  value: string | null;
  onChange: (value: string | null) => void;
}

/**
 * Captura opcional de una foto (fachada / documento / cliente).
 * En modo mock solo se guarda una ruta simulada en Storage.
 */
export function FotoInput({ etiqueta, value, onChange }: FotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [archivo, setArchivo] = useState<string | null>(null);

  function seleccionar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setArchivo(file.name);
    onChange(`clientes/pendiente/${Date.now()}-${file.name}`);
    event.target.value = "";
  }

  function quitar() {
    setArchivo(null);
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
        onChange={seleccionar}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-2xl bg-surface p-2 shadow-soft">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ImageUp className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-muted">
            {archivo ?? "Foto guardada"}
          </span>
          <Button variant="ghost" size="sm" onClick={quitar}>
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
