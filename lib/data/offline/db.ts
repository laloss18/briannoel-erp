import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { MutationEntity, PendingMutation, SyncedRecord, BlobRecord } from "./types";

interface MetaRecord {
  key: string;
  value: unknown;
  updated_at: string;
}

export interface HistoricalRecord<T = unknown> extends SyncedRecord<T> {
  cached_at: string;
}

interface BriannoelDB extends DBSchema {
  synced: {
    key: string;
    value: SyncedRecord;
    indexes: {
      by_entidad: string;
      by_id: string;
    };
  };
  historial_consultado: {
    key: string;
    value: HistoricalRecord;
    indexes: {
      by_entidad: string;
      by_id: string;
      by_cached_at: string;
    };
  };
  pending: {
    key: string;
    value: PendingMutation;
    indexes: {
      by_timestamp: string;
      by_entidad: string;
    };
  };
  blobs: {
    key: string;
    value: BlobRecord;
  };
  meta: {
    key: string;
    value: MetaRecord;
  };
}

const DB_NAME = "briannoel-erp-v1";
export const DB_VERSION = 3;

let dbPromise: Promise<IDBPDatabase<BriannoelDB>> | null = null;

export function getOfflineDB(): Promise<IDBPDatabase<BriannoelDB>> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB no está disponible en este entorno."));
  }

  if (!dbPromise) {
    dbPromise = openDB<BriannoelDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("synced")) {
          const syncedStore = db.createObjectStore("synced", { keyPath: "key" });
          syncedStore.createIndex("by_entidad", "entidad");
          syncedStore.createIndex("by_id", "id");
        }

        if (!db.objectStoreNames.contains("historial_consultado")) {
          const histStore = db.createObjectStore("historial_consultado", { keyPath: "key" });
          histStore.createIndex("by_entidad", "entidad");
          histStore.createIndex("by_id", "id");
          histStore.createIndex("by_cached_at", "cached_at");
        }

        if (!db.objectStoreNames.contains("pending")) {
          const pendingStore = db.createObjectStore("pending", { keyPath: "id" });
          pendingStore.createIndex("by_timestamp", "timestamp");
          pendingStore.createIndex("by_entidad", "entidad");
        }

        if (!db.objectStoreNames.contains("blobs")) {
          db.createObjectStore("blobs", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }

  return dbPromise;
}

export function buildKey(entidad: MutationEntity, id: string): string {
  return `${entidad}:${id}`;
}

export async function putSynced<T = unknown>(
  entidad: MutationEntity,
  id: string,
  data: T,
  version = 1,
): Promise<void> {
  const db = await getOfflineDB();
  const record: SyncedRecord<T> = {
    key: buildKey(entidad, id),
    entidad,
    id,
    data,
    version,
    updated_at: new Date().toISOString(),
  };
  await db.put("synced", record);
}

export async function putSyncedBatch<T = unknown>(
  entidad: MutationEntity,
  items: { id: string; data: T; version?: number }[],
): Promise<void> {
  if (items.length === 0) return;
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const tx = db.transaction("synced", "readwrite");
  const store = tx.objectStore("synced");
  for (const item of items) {
    const record: SyncedRecord<T> = {
      key: buildKey(entidad, item.id),
      entidad,
      id: item.id,
      data: item.data,
      version: item.version ?? 1,
      updated_at: now,
    };
    void store.put(record);
  }
  await tx.done;
}

export async function removeSyncedBatch(
  entidad: MutationEntity,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;
  const db = await getOfflineDB();
  const tx = db.transaction("synced", "readwrite");
  const store = tx.objectStore("synced");
  for (const id of ids) {
    void store.delete(buildKey(entidad, id));
  }
  await tx.done;
}

export async function getSynced<T = unknown>(
  entidad: MutationEntity,
  id: string,
): Promise<T | null> {
  const db = await getOfflineDB();
  const record = await db.get("synced", buildKey(entidad, id));
  return record ? (record.data as T) : null;
}

export async function listSynced<T = unknown>(entidad: MutationEntity): Promise<T[]> {
  const db = await getOfflineDB();
  const tx = db.transaction("synced", "readonly");
  const index = tx.store.index("by_entidad");
  const records = await index.getAll(entidad);
  return records.map((r) => r.data as T);
}

export async function putHistoricalBatch<T = unknown>(
  entidad: MutationEntity,
  items: { id: string; data: T; version?: number }[],
): Promise<void> {
  if (items.length === 0) return;
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const tx = db.transaction("historial_consultado", "readwrite");
  const store = tx.objectStore("historial_consultado");
  for (const item of items) {
    const record: HistoricalRecord<T> = {
      key: buildKey(entidad, item.id),
      entidad,
      id: item.id,
      data: item.data,
      version: item.version ?? 1,
      updated_at: now,
      cached_at: now,
    };
    void store.put(record);
  }
  await tx.done;
}

export async function listHistorical<T = unknown>(entidad: MutationEntity): Promise<T[]> {
  const db = await getOfflineDB();
  const tx = db.transaction("historial_consultado", "readonly");
  const index = tx.store.index("by_entidad");
  const records = await index.getAll(entidad);
  return records.map((r) => r.data as T);
}

export async function clearHistoricalData(): Promise<void> {
  const db = await getOfflineDB();
  await db.clear("historial_consultado");
}

export async function pruneExpiredHistorical(maxAgeDays = 30): Promise<number> {
  const db = await getOfflineDB();
  const cutoffIso = new Date(Date.now() - maxAgeDays * 86_400_000).toISOString();
  const tx = db.transaction("historial_consultado", "readwrite");
  const index = tx.store.index("by_cached_at");
  const expiredKeys = await index.getAllKeys(IDBKeyRange.upperBound(cutoffIso, true));
  for (const key of expiredKeys) {
    void tx.store.delete(key);
  }
  await tx.done;
  return expiredKeys.length;
}

export async function removeSynced(entidad: MutationEntity, id: string): Promise<void> {
  const db = await getOfflineDB();
  await db.delete("synced", buildKey(entidad, id));
}

export async function enqueuePending(
  mutation: PendingMutation,
  options?: { silent?: boolean },
): Promise<void> {
  const db = await getOfflineDB();
  await db.put("pending", mutation);
  if (!options?.silent && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("offline-queue-changed"));
  }
}

export async function listPending(): Promise<PendingMutation[]> {
  const db = await getOfflineDB();
  const tx = db.transaction("pending", "readonly");
  const index = tx.store.index("by_timestamp");
  return index.getAll();
}

export async function dequeuePending(id: string): Promise<void> {
  const db = await getOfflineDB();
  await db.delete("pending", id);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("offline-queue-changed"));
  }
}

export async function discardPendingMutation(id: string): Promise<void> {
  await dequeuePending(id);
}

export async function countPending(): Promise<number> {
  const db = await getOfflineDB();
  return db.count("pending");
}

export async function getMeta<T = unknown>(key: string): Promise<T | null> {
  const db = await getOfflineDB();
  const record = await db.get("meta", key);
  return record ? (record.value as T) : null;
}

export async function setMeta<T = unknown>(key: string, value: T): Promise<void> {
  const db = await getOfflineDB();
  await db.put("meta", {
    key,
    value,
    updated_at: new Date().toISOString(),
  });
}

export async function putBlobRecord(record: BlobRecord): Promise<void> {
  const db = await getOfflineDB();
  await db.put("blobs", record);
}

export async function getBlobRecord(id: string): Promise<BlobRecord | null> {
  const db = await getOfflineDB();
  const record = await db.get("blobs", id);
  return record ?? null;
}

export async function listPendingBlobs(): Promise<BlobRecord[]> {
  const db = await getOfflineDB();
  const all = await db.getAll("blobs");
  return all.filter((record) => !record.subido);
}

export async function markBlobUploaded(id: string, storagePath: string): Promise<void> {
  const db = await getOfflineDB();
  const existing = await db.get("blobs", id);
  if (!existing) return;
  await db.put("blobs", {
    ...existing,
    storagePath,
    subido: true,
  });
}

type SeedItem = { id: string; version?: number; updated_at?: string };

export interface SeedCollections {
  clientes: SeedItem[];
  pedidos: SeedItem[];
  cobros: SeedItem[];
  zonas: SeedItem[];
  productos: SeedItem[];
  stock: SeedItem[];
  profiles: SeedItem[];
  tasas: SeedItem[];
  configuracion: SeedItem[];
  estados?: SeedItem[];
  municipios?: SeedItem[];
  visitas?: SeedItem[];
  devoluciones?: SeedItem[];
  cajas?: SeedItem[];
  flujoCaja?: SeedItem[];
  categoriasFlujo?: SeedItem[];
  proveedores?: SeedItem[];
  cuentasPorPagar?: SeedItem[];
  pagosProveedores?: SeedItem[];
  payrollPeriodos?: SeedItem[];
  payrollDetalles?: SeedItem[];
  payrollAdelantos?: SeedItem[];
  premios?: SeedItem[];
  movimientosPremios?: SeedItem[];
  canjesPremios?: SeedItem[];
  arqueosAlmacen?: SeedItem[];
}

export async function seedIfEmpty(seedData: SeedCollections): Promise<boolean> {
  const db = await getOfflineDB();
  const total = await db.count("synced");
  if (total > 0) {
    return false;
  }

  const tx = db.transaction("synced", "readwrite");
  const now = new Date().toISOString();

  const guardarLote = (entidad: MutationEntity, items?: SeedItem[]) => {
    if (!items) return;
    for (const item of items) {
      if (!item || !item.id) continue;
      tx.store.put({
        key: buildKey(entidad, item.id),
        entidad,
        id: item.id,
        data: item,
        version: typeof item.version === "number" ? item.version : 1,
        updated_at: item.updated_at || now,
      });
    }
  };

  guardarLote("cliente", seedData.clientes);
  guardarLote("pedido", seedData.pedidos);
  guardarLote("cobro", seedData.cobros);
  guardarLote("zona", seedData.zonas);
  guardarLote("producto", seedData.productos);
  guardarLote("stock", seedData.stock);
  guardarLote("perfil", seedData.profiles);
  guardarLote("tasa", seedData.tasas);
  guardarLote("configuracion", seedData.configuracion);
  guardarLote("estado", seedData.estados);
  guardarLote("municipio", seedData.municipios);
  guardarLote("visita", seedData.visitas);
  guardarLote("devolucion", seedData.devoluciones);
  guardarLote("caja_cuenta", seedData.cajas);
  guardarLote("flujo_caja", seedData.flujoCaja);
  guardarLote("categoria_flujo", seedData.categoriasFlujo);
  guardarLote("proveedor", seedData.proveedores);
  guardarLote("cuenta_por_pagar", seedData.cuentasPorPagar);
  guardarLote("pago_proveedor", seedData.pagosProveedores);
  guardarLote("nomina_periodo", seedData.payrollPeriodos);
  guardarLote("nomina_detalle", seedData.payrollDetalles);
  guardarLote("nomina_adelanto", seedData.payrollAdelantos);
  guardarLote("premio", seedData.premios);
  guardarLote("premio_stock", seedData.movimientosPremios);
  guardarLote("canje_premio", seedData.canjesPremios);
  guardarLote("arqueo_almacen", seedData.arqueosAlmacen);

  await tx.done;
  return true;
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await getOfflineDB();
  const tx = db.transaction(
    ["synced", "historial_consultado", "pending", "blobs", "meta"],
    "readwrite",
  );
  await Promise.all([
    tx.objectStore("synced").clear(),
    tx.objectStore("historial_consultado").clear(),
    tx.objectStore("pending").clear(),
    tx.objectStore("blobs").clear(),
    tx.objectStore("meta").clear(),
  ]);
  await tx.done;
}
