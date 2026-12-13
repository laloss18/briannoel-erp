"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, Image as ImageIcon, ImageUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MutationEntity } from "@/lib/data/offline/types";
import { queueEvidenceUpload, resolveEvidencePreviewUrl } from "@/lib/storage/evidencias";
import { isSupabaseMode } from "@/lib/supabase/config";
import { compressImageToWebp } from "@/lib/utils/image-compression";
import { generateUuid } from "@/lib/utils/uuid";

export interface PhotoInputProps {
  etiqueta: string;
  value: string | null;
  onChange: (value: string | null) => void;
  entidad?: MutationEntity;
  registroId?: string;
  campo?: string;
}

function formatKb(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

function isDirectPreviewUrl(value: string | null): value is string {
  if (!value) return false;
  return (
    value.startsWith("data:image/") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("/") ||
    value.startsWith("blob:http://") ||
    value.startsWith("blob:https://")
  );
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, payload] = dataUrl.split(",");
  const mimeMatch = /data:([^;]+)/.exec(header ?? "");
  const mimeType = mimeMatch?.[1] || "image/webp";

  if (!payload) {
    return new Blob([], { type: mimeType });
  }

  if (header?.includes(";base64")) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  return new Blob([decodeURIComponent(payload)], { type: mimeType });
}

/** Optional photo capture input compressed to WebP (max 1280px, quality 0.80). */
export function PhotoInput({
  etiqueta,
  value,
  onChange,
  entidad = "cliente",
  registroId,
  campo = "foto",
}: PhotoInputProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const menuBoxRef = useRef<HTMLDivElement>(null);
  const draftRegistroIdRef = useRef<string | null>(null);
  const id = useId();
  const [fileName, setFileName] = useState<string | null>(null);
  const [metaLabel, setMetaLabel] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolvedPreview, setResolvedPreview] = useState<{
    source: string;
    url: string | null;
  } | null>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (menuBoxRef.current && !menuBoxRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [showMenu]);

  useEffect(() => {
    if (!value || isDirectPreviewUrl(value)) {
      return;
    }

    let cancelled = false;
    let objectUrlToRevoke: string | null = null;

    void resolveEvidencePreviewUrl(value).then((resolved) => {
      if (cancelled) {
        if (
          resolved &&
          resolved.startsWith("blob:") &&
          resolved !== value &&
          typeof URL !== "undefined" &&
          typeof URL.revokeObjectURL === "function"
        ) {
          URL.revokeObjectURL(resolved);
        }
        return;
      }

      if (resolved && resolved.startsWith("blob:") && resolved !== value) {
        objectUrlToRevoke = resolved;
      }
      setResolvedPreview({ source: value, url: resolved });
    });

    return () => {
      cancelled = true;
      if (
        objectUrlToRevoke &&
        typeof URL !== "undefined" &&
        typeof URL.revokeObjectURL === "function"
      ) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [value]);

  async function handleSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setShowMenu(false);
    setErrorMsg(null);
    setCompressing(true);
    try {
      const result = await compressImageToWebp(file, { maxDimension: 1280, quality: 0.8 });
      const baseName = file.name.replace(/\.[^.]+$/, "");
      const ext = result.format === "webp" ? "webp" : result.format === "jpeg" ? "jpg" : "";
      setFileName(ext ? `${baseName}.${ext}` : file.name);
      setMetaLabel(
        `${formatKb(result.byteSize)} · ${
          result.format === "webp" ? "WebP" : result.format === "jpeg" ? "JPEG" : "Imagen"
        }`,
      );

      if (isSupabaseMode()) {
        const blob = dataUrlToBlob(result.dataUrl);
        if (!draftRegistroIdRef.current) {
          draftRegistroIdRef.current = generateUuid();
        }
        const targetRegistroId = registroId ?? draftRegistroIdRef.current;
        const queued = await queueEvidenceUpload(blob, {
          entidad,
          registroId: targetRegistroId,
          campo,
          mimeType: blob.type || "image/webp",
        });
        onChange(queued.ref);
      } else {
        onChange(result.dataUrl);
      }
    } catch {
      setErrorMsg("No se pudo procesar la foto.");
    } finally {
      setCompressing(false);
    }
  }

  function handleClear() {
    setFileName(null);
    setMetaLabel(null);
    setErrorMsg(null);
    onChange(null);
  }

  const previewUrl = !value
    ? null
    : isDirectPreviewUrl(value)
      ? value
      : resolvedPreview?.source === value
        ? resolvedPreview.url
        : null;
  const isPreviewable = Boolean(previewUrl);

  return (
    <div ref={menuBoxRef} className="relative flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-foreground">
        {etiqueta} <span className="font-normal text-muted">(opcional)</span>
      </span>

      <input
        ref={cameraInputRef}
        id={`${id}-camera`}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleSelect(e)}
      />
      <input
        ref={galleryInputRef}
        id={`${id}-gallery`}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleSelect(e)}
      />

      {value ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-surface p-2">
          {isPreviewable && previewUrl ? (
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border/50 aspect-square bg-surface-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={etiqueta}
                width={40}
                height={40}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover aspect-square"
              />
            </div>
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <ImageUp className="h-4 w-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1 flex flex-col">
            <span className="truncate text-xs font-semibold text-foreground">
              {fileName ?? "Foto guardada"}
            </span>
            {metaLabel ? (
              <span className="text-xs font-medium text-muted">{metaLabel}</span>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClear}
            className="h-8 min-h-0 px-2 text-xs text-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Quitar
          </Button>
        </div>
      ) : (
        <div className="relative">
          <Button
            type="button"
            variant="secondary"
            disabled={compressing}
            aria-haspopup="menu"
            aria-expanded={showMenu}
            onClick={() => setShowMenu((prev) => !prev)}
            className="w-full h-11 min-h-[44px] rounded-xl border-border/70 bg-surface text-xs font-semibold shadow-none hover:bg-surface-muted"
          >
            {compressing ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <Camera className="h-4 w-4 text-primary" aria-hidden />
            )}
            {compressing ? "Optimizando…" : "Adjuntar"}
          </Button>

          {showMenu ? (
            <div
              role="menu"
              aria-label={`Opciones de foto para ${etiqueta}`}
              className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl border border-border bg-surface p-1.5 shadow-float animate-in fade-in slide-in-from-top-1 duration-150 flex flex-col gap-1"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowMenu(false);
                  cameraInputRef.current?.click();
                }}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-muted cursor-pointer transition-colors"
              >
                <Camera className="h-4 w-4 text-primary shrink-0" aria-hidden />
                <span>Tomar foto</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowMenu(false);
                  galleryInputRef.current?.click();
                }}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-surface-muted cursor-pointer transition-colors"
              >
                <ImageIcon className="h-4 w-4 text-primary shrink-0" aria-hidden />
                <span>Subir de galería</span>
              </button>
            </div>
          ) : null}
        </div>
      )}

      {errorMsg ? (
        <span role="alert" className="text-xs font-medium text-danger">
          {errorMsg}
        </span>
      ) : null}
    </div>
  );
}

export type FotoInputProps = PhotoInputProps;
export const FotoInput = PhotoInput;
