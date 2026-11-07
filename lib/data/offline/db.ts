import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { MutationEntity, PendingMutation, SyncedRecord, BlobRecord } from "./types";

interface BriannoelDB extends DBSchema {
  synced: {
    key: string;
    value: SyncedRecord;
    indexes: {
      by_entidad: string;
      by_id: string;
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
}

const DB_NAME = "briannoel-erp-v1";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<BriannoelDB>> | null = null;

export function getOfflineDB(): Promise<IDBPDatabase<BriannoelDB>> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB no está disponible en este entorno."));
  }

  if (!dbPromise) {
    dbPromise = openDB<BriannoelDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // 1. Almacén de datos sincronizados locales
        if (!db.objectStoreNames.contains("synced")) {
          const syncedStore = db.createObjectStore("synced", { keyPath: "key" });
          syncedStore.createIndex("by_entidad", "entidad");
          syncedStore.createIndex("by_id", "id");
        }

        // 2. Almacén de cola de mutaciones offline (FIFO)
        if (!db.objectStoreNames.contains("pending")) {
          const pendingStore = db.createObjectStore("pending", { keyPath: "id" });
          pendingStore.createIndex("by_timestamp", "timestamp");
          pendingStore.createIndex("by_entidad", "entidad");
        }

        // 3. Almacén de blobs de imágenes (fotos de cliente y comprobantes)
        if (!db.objectStoreNames.contains("blobs")) {
          db.createObjectStore("blobs", { keyPath: "id" });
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

export async function removeSynced(entidad: MutationEntity, id: string): Promise<void> {
  const db = await getOfflineDB();
  await db.delete("synced", buildKey(entidad, id));
}

export async function enqueuePending(mutation: PendingMutation): Promise<void> {
  const db = await getOfflineDB();
  await db.put("pending", mutation);
  if (typeof window !== "undefined") {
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

export async function countPending(): Promise<number> {
  const db = await getOfflineDB();
  return db.count("pending");
}

type SeedItem = { id: string; version?: number; updated_at?: string };

export async function seedIfEmpty(seedData: {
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
}): Promise<boolean> {
  const db = await getOfflineDB();
  const total = await db.count("synced");
  if (total > 0) {
    return false; // Ya tiene datos almacenados
  }

  const tx = db.transaction("synced", "readwrite");
  const now = new Date().toISOString();

  const guardarLote = (entidad: MutationEntity, items: SeedItem[]) => {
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

  await tx.done;
  return true;
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await getOfflineDB();
  const tx = db.transaction(["synced", "pending", "blobs"], "readwrite");
  await Promise.all([
    tx.objectStore("synced").clear(),
    tx.objectStore("pending").clear(),
    tx.objectStore("blobs").clear(),
  ]);
  await tx.done;
}
