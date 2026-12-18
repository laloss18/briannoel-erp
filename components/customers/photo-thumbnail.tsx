"use client";

import { useEffect, useState } from "react";
import { Store } from "lucide-react";
import { resolveEvidencePreviewUrl } from "@/lib/storage/evidencias";
import { cn } from "@/lib/utils/cn";

export interface PhotoThumbnailProps {
  path: string | null;
  alt?: string;
  className?: string;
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

/**
 * Customer photo thumbnail.
 * Resolves offline IndexedDB blobs or Supabase Storage signed URLs and falls back
 * cleanly to a Store icon placeholder when unavailable.
 */
export function PhotoThumbnail({
  path,
  alt = "Foto del cliente",
  className,
}: PhotoThumbnailProps) {
  const [resolved, setResolved] = useState<{ source: string; url: string | null } | null>(null);
  const [loadFailedSource, setLoadFailedSource] = useState<string | null>(null);

  useEffect(() => {
    if (!path || isDirectPreviewUrl(path)) {
      return;
    }

    let cancelled = false;
    let objectUrlToRevoke: string | null = null;

    void resolveEvidencePreviewUrl(path)
      .then((url) => {
        if (cancelled) {
          if (
            url &&
            url.startsWith("blob:") &&
            url !== path &&
            typeof URL !== "undefined" &&
            typeof URL.revokeObjectURL === "function"
          ) {
            URL.revokeObjectURL(url);
          }
          return;
        }
        if (url && url.startsWith("blob:") && url !== path) {
          objectUrlToRevoke = url;
        }
        setResolved({ source: path, url });
      })
      .catch(() => {
        if (!cancelled) {
          setResolved({ source: path, url: null });
        }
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
  }, [path]);

  const previewUrl =
    !path || loadFailedSource === path
      ? null
      : isDirectPreviewUrl(path)
        ? path
        : resolved?.source === path
          ? resolved.url
          : null;

  if (previewUrl) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-xl bg-surface-muted",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt={alt}
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          onError={() => setLoadFailedSource(path)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl",
        path ? "bg-primary-soft text-primary" : "bg-surface-muted text-muted",
        className,
      )}
      aria-hidden
    >
      <Store className="h-6 w-6" />
    </div>
  );
}

export type FotoMiniaturaProps = PhotoThumbnailProps;
export const FotoMiniatura = PhotoThumbnail;
