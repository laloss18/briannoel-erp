"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { LOCATION_SOURCE_LABELS } from "@/lib/utils/labels";
import type { LocationSource } from "@/types";

export interface LocationValue {
  latitud: string;
  longitud: string;
  fuente: LocationSource | null;
}

export interface LocationInputProps {
  value: LocationValue;
  error?: string;
  onChange: (value: LocationValue) => void;
}

type GpsStatus = "idle" | "cargando" | "error";

export function LocationInput({ value, error, onChange }: LocationInputProps) {
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");

  function captureGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("error");
      return;
    }
    setGpsStatus("cargando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          latitud: pos.coords.latitude.toFixed(6),
          longitud: pos.coords.longitude.toFixed(6),
          fuente: "gps",
        });
        setGpsStatus("idle");
      },
      () => setGpsStatus("error"),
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
            onClick={captureGps}
            disabled={gpsStatus === "cargando"}
            aria-label="Obtener mi ubicación actual"
            className="shrink-0 px-3"
          >
            <LocateFixed className="h-5 w-5" aria-hidden />
            <span className="hidden sm:inline">
              {gpsStatus === "cargando" ? "Ubicando…" : "Mi ubicación"}
            </span>
          </Button>
        </div>

        {gpsStatus === "error" ? (
          <div className="flex flex-col gap-1.5 rounded-lg border border-warning/30 bg-warning/10 p-2.5 text-xs text-warning-foreground sm:text-sm">
            <p className="font-medium">
              No pudimos obtener el GPS (requiere HTTPS o permiso de ubicación en el navegador).
            </p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onChange({
                    latitud: "10.1620",
                    longitud: "-68.0077",
                    fuente: "manual",
                  });
                  setGpsStatus("idle");
                }}
                className="mt-1 h-8 text-xs font-medium"
              >
                Usar coordenadas sugeridas (Valencia: 10.1620, -68.0077)
              </Button>
            </div>
          </div>
        ) : null}

        <p className="text-sm text-muted">
          {value.fuente
            ? `Origen: ${LOCATION_SOURCE_LABELS[value.fuente]}`
            : "Aún sin ubicación. Usa el botón de GPS o escríbela manualmente."}
        </p>
      </div>
    </Field>
  );
}

export type UbicacionValor = LocationValue;
export type UbicacionInputProps = LocationInputProps;
export const UbicacionInput = LocationInput;
