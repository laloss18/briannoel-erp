import {
  getBlobRecord,
  listPendingBlobs,
  markBlobUploaded,
  putBlobRecord,
} from "@/lib/data/offline/db";
import type { BlobRecord, MutationEntity } from "@/lib/data/offline/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";
import { generateUuid } from "@/lib/utils/uuid";

const EVIDENCIAS_BUCKET = "evidencias";
const SIGNED_URL_EXPIRES_SECONDS = 3600;
const SIGNED_URL_CACHE_TTL_MS = 50 * 60 * 1000;

const ALLOWED_EVIDENCE_COLUMNS = new Set([
  "foto_fachada",
  "foto_cliente",
  "foto_identidad",
  "foto_fachada_url",
  "foto_cedula_url",
  "foto_comprobante_url",
  "comprobante_url",
]);

interface CachedSignedUrl {
  url: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, CachedSignedUrl>();

function dispatchOfflineQueueChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("offline-queue-changed"));
  }
}

function isBrowserOnline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine;
}

function resolveStorageFolder(entidad: MutationEntity): string {
  switch (entidad) {
    case "cliente":
      return "clientes";
    case "cobro":
      return "cobros";
    case "flujo_caja":
      return "flujo_caja";
    default:
      return entidad;
  }
}

function resolveEntityTable(entidad?: MutationEntity): string | null {
  switch (entidad) {
    case "cliente":
      return "clientes";
    case "cobro":
      return "cobros";
    case "flujo_caja":
      return "flujo_caja_movimientos";
    default:
      return null;
  }
}

function toBlob(record: BlobRecord): Blob {
  if (record.blob instanceof Blob) {
    return record.blob;
  }
  return new Blob([record.blob], { type: record.mimeType || "image/webp" });
}

function createBlobObjectUrl(record: BlobRecord): string | null {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return null;
  }
  return URL.createObjectURL(toBlob(record));
}

async function safeGetBlobRecord(id: string): Promise<BlobRecord | null> {
  try {
    return await getBlobRecord(id);
  } catch {
    return null;
  }
}

async function safeListPendingBlobs(): Promise<BlobRecord[]> {
  try {
    return await listPendingBlobs();
  } catch {
    return [];
  }
}

export interface EvidenceUploadMeta {
  entidad: MutationEntity;
  registroId: string;
  campo: string;
  mimeType: string;
}

export interface QueuedEvidenceResult {
  blobId: string;
  ref: string;
  storagePath: string;
}

/**
 * Persists a compressed evidence image in IndexedDB and immediately uploads it
 * to the private `evidencias` bucket when Supabase mode is active and online.
 */
export async function queueEvidenceUpload(
  blob: Blob,
  meta: EvidenceUploadMeta,
): Promise<QueuedEvidenceResult> {
  const id = generateUuid();
  const folder = resolveStorageFolder(meta.entidad);
  const storagePath = `${folder}/${meta.registroId}/${id}.webp`;
  const mimeType = meta.mimeType || blob.type || "image/webp";

  const record: BlobRecord = {
    id,
    blob,
    mimeType,
    tamano: blob.size,
    creado_en: new Date().toISOString(),
    entidad: meta.entidad,
    registroId: meta.registroId,
    campo: meta.campo,
    storagePath,
    subido: false,
  };

  await putBlobRecord(record);
  dispatchOfflineQueueChanged();

  if (isSupabaseMode() && isBrowserOnline()) {
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.storage
        .from(EVIDENCIAS_BUCKET)
        .upload(storagePath, blob, {
          upsert: true,
          contentType: mimeType,
        });

      if (!error) {
        await markBlobUploaded(id, storagePath);
        dispatchOfflineQueueChanged();
        return { blobId: id, ref: storagePath, storagePath };
      }
    } catch {
      // Keep deferred blob:<id> reference so flushPendingBlobs retries when online
    }
  }

  return { blobId: id, ref: `blob:${id}`, storagePath };
}

/**
 * Uploads all pending evidence blobs from IndexedDB to Supabase Storage,
 * patches the target Postgres record column when applicable, and marks them uploaded.
 */
export async function flushPendingBlobs(): Promise<number> {
  if (!isSupabaseMode() || !isBrowserOnline()) {
    return 0;
  }

  const pending = await safeListPendingBlobs();
  if (pending.length === 0) {
    return 0;
  }

  const supabase = createSupabaseBrowserClient();
  let uploadedCount = 0;

  for (const record of pending) {
    const folder = record.entidad ? resolveStorageFolder(record.entidad) : "clientes";
    const storagePath =
      record.storagePath ?? `${folder}/${record.registroId ?? "general"}/${record.id}.webp`;

    try {
      const { error: uploadError } = await supabase.storage
        .from(EVIDENCIAS_BUCKET)
        .upload(storagePath, toBlob(record), {
          upsert: true,
          contentType: record.mimeType || "image/webp",
        });

      if (uploadError) {
        continue;
      }

      const tableName = resolveEntityTable(record.entidad);
      if (
        tableName &&
        record.registroId &&
        record.campo &&
        ALLOWED_EVIDENCE_COLUMNS.has(record.campo)
      ) {
        await supabase
          .from(tableName)
          .update({ [record.campo]: storagePath })
          .eq("id", record.registroId);
      }

      await markBlobUploaded(record.id, storagePath);
      uploadedCount += 1;
    } catch {
      // Continue flushing remaining pending blobs
    }
  }

  if (uploadedCount > 0) {
    dispatchOfflineQueueChanged();
  }

  return uploadedCount;
}

/**
 * Generates and caches (50 min TTL) a signed URL for a private `evidencias` object.
 */
export async function getSignedEvidenceUrl(pathOrRef: string): Promise<string | null> {
  const trimmed = pathOrRef.trim();
  if (!trimmed) {
    return null;
  }

  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }

  let targetPath = trimmed;
  if (trimmed.startsWith("blob:")) {
    if (trimmed.startsWith("blob:http://") || trimmed.startsWith("blob:https://")) {
      return trimmed;
    }
    const blobId = trimmed.slice("blob:".length).trim();
    if (!blobId) return null;
    const record = await safeGetBlobRecord(blobId);
    if (!record?.subido || !record.storagePath) {
      return null;
    }
    targetPath = record.storagePath;
  }

  const cleanPath = targetPath.replace(/^\/+/, "");
  const cached = signedUrlCache.get(cleanPath);
  if (cached) {
    if (cached.expiresAt > Date.now()) {
      return cached.url;
    }
    signedUrlCache.delete(cleanPath);
  }

  if (!isSupabaseMode() || !isBrowserOnline()) {
    return null;
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.storage
      .from(EVIDENCIAS_BUCKET)
      .createSignedUrl(cleanPath, SIGNED_URL_EXPIRES_SECONDS);

    if (error || !data?.signedUrl) {
      return null;
    }

    signedUrlCache.set(cleanPath, {
      url: data.signedUrl,
      expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
    });
    return data.signedUrl;
  } catch {
    return null;
  }
}

/**
 * Resolves any evidence reference (`data:image/*`, `http*`, `/...`, `blob:<id>`,
 * or Storage path) into a browser-displayable URL, falling back to IndexedDB offline.
 */
export async function resolveEvidencePreviewUrl(value: string | null): Promise<string | null> {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("blob:http://") ||
    trimmed.startsWith("blob:https://")
  ) {
    return trimmed;
  }

  if (trimmed.startsWith("blob:")) {
    const blobId = trimmed.slice("blob:".length).trim();
    if (!blobId) {
      return null;
    }
    const record = await safeGetBlobRecord(blobId);
    return record ? createBlobObjectUrl(record) : null;
  }

  const signedUrl = await getSignedEvidenceUrl(trimmed);
  if (signedUrl) {
    return signedUrl;
  }

  const idMatch = /\/([^/]+?)(?:\.[^./]+)?$/.exec(trimmed);
  if (idMatch?.[1]) {
    const byId = await safeGetBlobRecord(idMatch[1]);
    if (byId) {
      return createBlobObjectUrl(byId);
    }
  }

  const pending = await safeListPendingBlobs();
  const byPath = pending.find((record) => record.storagePath === trimmed);
  return byPath ? createBlobObjectUrl(byPath) : null;
}
