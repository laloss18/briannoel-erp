"use client";

import { useRef, useState } from "react";
import { ClipboardPaste, LocateFixed, MapPinOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import type { LocationSource } from "@/types";

export interface LocationValue {
  latitud: string;
  longitud: string;
  fuente: LocationSource | null;
  omitida?: boolean;
}

export interface LocationInputProps {
  value: LocationValue;
  error?: string;
  onChange: (value: LocationValue) => void;
}

type GpsStatus = "idle" | "cargando" | "error";

export function isShortMapsUrl(raw: string): boolean {
  return /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(raw.trim());
}

/**
 * Parses Google Maps and locale-formatted coordinate strings:
 * - "10.162034, -68.007712" or "(10.1620, -68.0077)"
 * - "10,1620 , -68,0077" or "10,1620,-68,0077" (comma decimals)
 * - Multiline/shared text containing a coordinate pair (e.g. "10.1620, -68.0077\nValencia")
 * - Google Maps URLs containing @lat,lng, ?q=lat,lng, ll=lat,lng, !3dlat!4dlng, or geo:lat,lng
 */
export function parseCoordinatesInput(
  raw: string,
): { latitud: string; longitud: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const dataMatch = trimmed.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  const urlMatch = trimmed.match(/(?:@|[?&](?:q|ll)=|geo:)(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  const commaDecimalPairMatch = trimmed.match(
    /(?:^|[^\d.,])(-?\d+,\d+)\s*(?:[,;\s]+)\s*(-?\d+,\d+)(?:$|[^\d.,])/,
  );
  const dotDecimalPairMatch = trimmed.match(
    /(?:^|[^\d.,])(-?\d+\.\d+)\s*(?:[,;\s]+)\s*(-?\d+\.\d+)(?:$|[^\d.,])/,
  );
  const generalPairMatch = trimmed.match(
    /^\(?\s*(-?\d+(?:\.\d+)?)\s*(?:,\s+|\s*;\s*|\s+|,(?=-))\s*(-?\d+(?:\.\d+)?)\s*\)?$/,
  );

  const pairMatch =
    dataMatch ?? urlMatch ?? commaDecimalPairMatch ?? dotDecimalPairMatch ?? generalPairMatch;
  if (!pairMatch) return null;

  const latStr = pairMatch[1].replace(",", ".");
  const lngStr = pairMatch[2].replace(",", ".");
  const latNum = Number(latStr);
  const lngNum = Number(lngStr);

  if (
    !Number.isFinite(latNum) ||
    !Number.isFinite(lngNum) ||
    latNum < -90 ||
    latNum > 90 ||
    lngNum < -180 ||
    lngNum > 180
  ) {
    return null;
  }

  return {
    latitud: latStr,
    longitud: lngStr,
  };
}

function formatCoordsPair(latitud: string, longitud: string): string {
  if (!latitud.trim() && !longitud.trim()) return "";
  if (latitud.trim() && longitud.trim()) return `${latitud.trim()}, ${longitud.trim()}`;
  return latitud.trim() || longitud.trim();
}

export function LocationInput({ value, error, onChange }: LocationInputProps) {
  const coordsInputRef = useRef<HTMLInputElement>(null);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [rawCoords, setRawCoords] = useState(() =>
    formatCoordsPair(value.latitud, value.longitud),
  );
  const isOmitted = Boolean(value.omitida);

  const hasValidCoords = Boolean(
    value.latitud.trim() &&
      value.longitud.trim() &&
      !Number.isNaN(Number(value.latitud)) &&
      !Number.isNaN(Number(value.longitud)),
  );

  const inlineFormatError =
    !isOmitted && rawCoords.trim().length > 0 && !hasValidCoords
      ? isShortMapsUrl(rawCoords)
        ? "Enlace corto sin coordenadas. Ábrelo en Maps y copia los números (ej. 10.1620, -68.0077)."
        : "Formato no reconocido. Usa latitud y longitud (ej. 10.1620, -68.0077 o 10,1620 , -68,0077)."
      : null;

  function applyCoordinatesText(text: string, source: LocationSource = "manual") {
    setPasteNotice(null);
    const parsed = parseCoordinatesInput(text);
    if (parsed) {
      setRawCoords(`${parsed.latitud}, ${parsed.longitud}`);
      onChange({
        latitud: parsed.latitud,
        longitud: parsed.longitud,
        fuente: source,
        omitida: false,
      });
    } else {
      setRawCoords(text);
      onChange({
        latitud: "",
        longitud: "",
        fuente: text.trim() ? "manual" : null,
        omitida: false,
      });
    }
  }

  function clearCoords() {
    setRawCoords("");
    setPasteNotice(null);
    onChange({
      latitud: "",
      longitud: "",
      fuente: null,
      omitida: false,
    });
  }

  async function handlePasteFromClipboard() {
    setPasteNotice(null);

    if (typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function") {
      try {
        const clipText = await navigator.clipboard.readText();
        if (!clipText.trim()) {
          setPasteNotice("El portapapeles está vacío.");
          return;
        }
        applyCoordinatesText(clipText, "manual");
        return;
      } catch {
        // Fallback below when browser blocks automatic clipboard read (e.g. HTTP or denied permission)
      }
    }

    const inputEl = coordsInputRef.current;
    if (inputEl) {
      inputEl.focus();
      try {
        if (typeof document !== "undefined" && document.execCommand?.("paste")) {
          return;
        }
      } catch {
        // Ignore execCommand failure
      }
    }
    setPasteNotice("Mantén pulsado dentro del campo → Pegar (o Ctrl+V).");
  }

  function captureGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("error");
      return;
    }
    setPasteNotice(null);
    setGpsStatus("cargando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitud = pos.coords.latitude.toFixed(6);
        const longitud = pos.coords.longitude.toFixed(6);
        setRawCoords(`${latitud}, ${longitud}`);
        onChange({
          latitud,
          longitud,
          fuente: "gps",
          omitida: false,
        });
        setGpsStatus("idle");
      },
      () => setGpsStatus("error"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function toggleOmitted() {
    if (isOmitted) {
      onChange({ ...value, omitida: false });
    } else {
      setGpsStatus("idle");
      setPasteNotice(null);
      setRawCoords("");
      onChange({ latitud: "", longitud: "", fuente: null, omitida: true });
    }
  }

  const hasText = rawCoords.trim().length > 0;

  return (
    <Field
      label="Ubicación del cliente"
      required={!isOmitted}
      error={isOmitted ? undefined : (inlineFormatError ?? error)}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface-muted/30 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <MapPinOff className="h-4 w-4 text-muted shrink-0" aria-hidden />
            <span className="text-xs font-semibold text-foreground">Fuera de ubicación</span>
          </div>
          <button
            type="button"
            role="switch"
            id="ubicacion-omitida-toggle"
            aria-label="Fuera de ubicación"
            aria-checked={isOmitted}
            onClick={toggleOmitted}
            className="inline-flex min-h-[44px] min-w-[44px] -my-2 shrink-0 cursor-pointer items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <span
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors duration-200",
                isOmitted ? "bg-primary" : "bg-border",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow-2xs ring-0 transition duration-200",
                  isOmitted ? "translate-x-5" : "translate-x-0",
                )}
              />
            </span>
          </button>
        </div>

        {isOmitted ? (
          <p className="rounded-xl border border-border/60 bg-surface-muted/40 px-3 py-2 text-xs text-muted">
            Se guardará sin ubicación. Podrás capturar el GPS al visitar el negocio.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <div className="relative flex flex-1 min-w-0 items-center">
                <Input
                  ref={coordsInputRef}
                  id="coordenadas"
                  aria-label="Coordenadas"
                  placeholder="10.1620, -68.0077"
                  value={rawCoords}
                  onChange={(e) => applyCoordinatesText(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData?.getData("text");
                    if (pasted) {
                      e.preventDefault();
                      applyCoordinatesText(pasted, "manual");
                    }
                  }}
                  className={cn(
                    "h-11 min-h-[44px] min-w-0 flex-1 rounded-xl border border-border/70 bg-surface px-3 text-sm font-medium font-mono tabular-nums text-foreground placeholder:font-sans placeholder:text-muted/70 hover:bg-surface hover:border-border-strong focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/15",
                    hasText ? "pr-10" : "pr-11 sm:pr-20",
                  )}
                />
                <div className="absolute right-1.5 flex items-center">
                  {hasText ? (
                    <button
                      type="button"
                      onClick={clearCoords}
                      aria-label="Limpiar coordenadas"
                      className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer transition-colors after:absolute after:-inset-1.5 after:content-['']"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePasteFromClipboard()}
                      aria-label="Pegar coordenadas del portapapeles"
                      className="relative inline-flex h-8 px-2.5 items-center justify-center gap-1.5 rounded-lg border border-border/70 bg-surface text-xs font-semibold text-foreground hover:bg-surface-muted active:scale-95 cursor-pointer transition-all after:absolute after:-inset-1.5 after:content-['']"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                      <span className="hidden sm:inline">Pegar</span>
                    </button>
                  )}
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={captureGps}
                disabled={gpsStatus === "cargando"}
                aria-label="Obtener mi ubicación actual"
                className="h-11 min-h-[44px] w-11 sm:w-auto shrink-0 rounded-xl border-border/70 bg-surface px-0 sm:px-3 text-xs font-semibold shadow-none hover:bg-surface-muted"
              >
                <LocateFixed className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span className="hidden sm:inline">
                  {gpsStatus === "cargando" ? "Ubicando…" : "GPS"}
                </span>
              </Button>
            </div>

            {pasteNotice ? (
              <p className="text-xs font-medium text-muted">{pasteNotice}</p>
            ) : null}

            {gpsStatus === "error" ? (
              <div className="flex flex-col gap-1.5 rounded-xl border border-warning/30 bg-warning/10 p-2.5 text-xs text-warning-foreground">
                <p className="font-medium">
                  No pudimos obtener el GPS (requiere HTTPS o permiso de ubicación).
                </p>
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRawCoords("10.1620, -68.0077");
                      onChange({
                        latitud: "10.1620",
                        longitud: "-68.0077",
                        fuente: "manual",
                        omitida: false,
                      });
                      setGpsStatus("idle");
                    }}
                    className="mt-1 min-h-[44px] text-xs font-medium"
                  >
                    Usar coordenadas sugeridas (Valencia)
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Field>
  );
}

export type UbicacionValor = LocationValue;
export type UbicacionInputProps = LocationInputProps;
export const UbicacionInput = LocationInput;
