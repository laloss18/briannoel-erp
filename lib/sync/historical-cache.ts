import {
  getMeta,
  listHistorical,
  pruneExpiredHistorical,
  putHistoricalBatch,
  setMeta,
} from "@/lib/data/offline/db";
import type { MutationEntity } from "@/lib/data/offline/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";
import { ENTITY_TABLE_MAP, extractRowVersion, fromPostgresRow } from "./mappers";
import { getSelectColumns } from "./select-columns";
import { getOperationalWindowCutoffIso } from "./sync-engine";

export type HistoricalEntity = "pedido" | "cobro" | "flujo_caja";

export interface HistoricalDownloadProgress {
  entity: HistoricalEntity;
  fetchedCount: number;
  estimatedBytes: number;
  done: boolean;
}

const DEFAULT_HISTORICAL_ENTITIES: readonly HistoricalEntity[] = [
  "pedido",
  "cobro",
  "flujo_caja",
];

const BATCH_SIZE = 250;
const CURSOR_META_PREFIX = "historicalCursor:";

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function getDateFilterColumn(entity: HistoricalEntity): string {
  if (entity === "pedido") return "fecha_pedido";
  if (entity === "cobro") return "fecha_cobro";
  return "fecha";
}

/**
 * Downloads historical records older than the 180-day operational window into
 * the dedicated `historial_consultado` IndexedDB store in resumable cursor batches.
 */
export async function downloadHistoricalArchive(options: {
  entities?: readonly HistoricalEntity[];
  onProgress?: (progress: HistoricalDownloadProgress) => void;
  signal?: AbortSignal;
} = {}): Promise<{ fetchedCount: number; estimatedBytes: number }> {
  if (typeof window === "undefined" || !isSupabaseMode()) {
    return { fetchedCount: 0, estimatedBytes: 0 };
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { fetchedCount: 0, estimatedBytes: 0 };
  }

  await pruneExpiredHistorical(30);
  await requestPersistentStorage();

  const supabase = createSupabaseBrowserClient();
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    return { fetchedCount: 0, estimatedBytes: 0 };
  }

  const entities = options.entities ?? DEFAULT_HISTORICAL_ENTITIES;
  const cutoffIso = getOperationalWindowCutoffIso();
  let totalFetched = 0;
  let totalBytes = 0;

  for (const entity of entities) {
    if (options.signal?.aborted) break;

    const table = ENTITY_TABLE_MAP[entity as MutationEntity];
    const selectCols = getSelectColumns(entity);
    const dateCol = getDateFilterColumn(entity);
    let cursorId = await getMeta<string>(`${CURSOR_META_PREFIX}${entity}`);

    for (;;) {
      if (options.signal?.aborted) break;

      let query = supabase
        .from(table)
        .select(selectCols)
        .is("deleted_at", null)
        .lt(dateCol, cutoffIso)
        .order("id", { ascending: true })
        .range(0, BATCH_SIZE - 1);

      if (entity === "pedido") {
        query = query.eq("deuda_estado", "pagado");
      }
      if (cursorId) {
        query = query.gt("id", cursorId);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) {
        break;
      }

      const rows = data as unknown as Record<string, unknown>[];
      const batch: { id: string; data: unknown; version: number }[] = [];
      for (const raw of rows) {
        const id = String(raw.id);
        const mapped = fromPostgresRow(entity, raw);
        batch.push({ id, data: mapped, version: extractRowVersion(raw, 1) });
      }

      await putHistoricalBatch(entity, batch);
      totalFetched += batch.length;
      totalBytes += JSON.stringify(batch).length;

      const lastId = String(rows[rows.length - 1].id);
      cursorId = lastId;
      await setMeta(`${CURSOR_META_PREFIX}${entity}`, lastId);

      options.onProgress?.({
        entity,
        fetchedCount: totalFetched,
        estimatedBytes: totalBytes,
        done: false,
      });

      if (rows.length < BATCH_SIZE) {
        break;
      }
    }
  }

  options.onProgress?.({
    entity: entities[entities.length - 1] ?? "pedido",
    fetchedCount: totalFetched,
    estimatedBytes: totalBytes,
    done: true,
  });

  return { fetchedCount: totalFetched, estimatedBytes: totalBytes };
}

export async function getCachedHistoricalEntity<T = unknown>(
  entity: HistoricalEntity,
): Promise<T[]> {
  await pruneExpiredHistorical(30);
  return listHistorical<T>(entity);
}
