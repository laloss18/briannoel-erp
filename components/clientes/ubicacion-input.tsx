"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { UBICACION_FUENTE_LABELS } from "@/lib/labels";
import type { UbicacionFuente } from "@/types";

export interface UbicacionValor {
  latitud: string;
  longitud: string;
  fuente: UbicacionFuente | null;
}

export interface UbicacionInputProps {
  value: UbicacionValor;
  error?: string;
  onChange: (value: UbicacionValor) => void;
}

type EstadoGps = "idle" | "cargando" | "error";

export function UbicacionInput({ value, error, onChange }: UbicacionInputProps) {
  const [estadoGps, setEstadoGps] = useState<EstadoGps>("idle");

  function usarGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setEstadoGps("error");
      return;
    }
    setEstadoGps("cargando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          latitud: pos.coords.latitude.toFixed(6),
          longitud: pos.coords.longitude.toFixed(6),
          fuente: "gps",
        });
        setEstadoGps("idle");
      },
      () => setEstadoGps("error"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <Field label="Ubicación del cliente" required error={error}>
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Input
            inputMode="decimal"
            placeholder="Latitud"
            aria-label="Latitud"
            value={value.latitud}
            onChange={(e) => onChange({ ...value, latitud: e.target.value, fuente: "manual" })}
            className="min-w-0 flex-1"
          />
          <Input
            inputMode="decimal"
            placeholder="Longitud"
            aria-label="Longitud"
            value={value.longitud}
            onChange={(e) => onChange({ ...value, longitud: e.target.value, fuente: "manual" })}
            className="min-w-0 flex-1"
          />
          <Button
            variant="secondary"
            onClick={usarGps}
            disabled={estadoGps === "cargando"}
            aria-label="Obtener mi ubicación actual"
            className="shrink-0 px-3"
          >
            <LocateFixed className="h-5 w-5" aria-hidden />
            <span className="hidden sm:inline">
              {estadoGps === "cargando" ? "Ubicando…" : "Mi ubicación"}
            </span>
          </Button>
        </div>

        {estadoGps === "error" ? (
          <p className="text-sm font-medium text-warning">
            No pudimos obtener el GPS. Escribe la ubicación manualmente.
          </p>
        ) : null}

        <p className="text-sm text-muted">
          {value.fuente
            ? `Origen: ${UBICACION_FUENTE_LABELS[value.fuente]}`
            : "Aún sin ubicación. Usa el botón de GPS o escríbela manualmente."}
        </p>
      </div>
    </Field>
  );
}
