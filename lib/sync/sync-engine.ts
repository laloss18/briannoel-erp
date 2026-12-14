import {
  countPending,
  dequeuePending,
  enqueuePending,
  getMeta,
  getSynced,
  listPending,
  listSynced,
  putSynced,
  removeSynced,
  setMeta,
} from "@/lib/data/offline/db";
import { dataCache } from "@/lib/data/cache";
import type { MutationEntity, PendingMutation } from "@/lib/data/offline/types";
import { flushPendingBlobs } from "@/lib/storage/evidencias";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";
import { retryWithBackoff } from "@/lib/utils/retry";
import type { AccountPayable, Order, OrderItem } from "@/types";
import {
  ENTITY_TABLE_MAP,
  extractRowVersion,
  fromPostgresRow,
  isSoftDeletableEntity,
  isVersionedEntity,
  toPostgresRow,
} from "./mappers";

export interface SyncConflictInfo {
  entidad: MutationEntity;
  registroId: string;
  versionLocal: number;
  versionServidor: number;
  mensaje: string;
  timestamp: string;
}

export interface SyncEngineResult {
  sincronizados: number;
  conflictos: number;
  errores: number;
  detallesConflictos: SyncConflictInfo[];
}

type ConflictListener = (conflict: SyncConflictInfo) => void;
type QueueChangeListener = (pendingCount: number) => void;

export const TOPOLOGICAL_ENTITY_ORDER: readonly MutationEntity[] = [
  "perfil",
  "estado",
  "municipio",
  "zona",
  "producto",
  "premio",
  "proveedor",
  "caja_cuenta",
  "categoria_flujo",
  "cliente",
  "pedido",
  "pedido_detalle",
  "pedido_historial",
  "cobro",
  "devolucion",
  "canje_premio",
  "premio_stock",
  "stock",
  "arqueo_almacen",
  "visita",
  "cuenta_por_pagar",
  "pago_proveedor",
  "flujo_caja",
  "nomina_periodo",
  "nomina_detalle",
  "nomina_adelanto",
  "tasa",
  "configuracion",
] as const;

const ENTITY_PRIORITY = new Map<MutationEntity, number>(
  TOPOLOGICAL_ENTITY_ORDER.map((entidad, idx) => [entidad, idx]),
);

const RECONCILE_ENTITIES: readonly MutationEntity[] = [
  "pedido",
  "cliente",
  "cobro",
  "canje_premio",
  "arqueo_almacen",
] as const;
const LAST_SYNC_META_KEY = "lastSyncAt";

const ENTITY_CACHE_KEYS: Record<MutationEntity, string[]> = {
  perfil: ["profiles"],
  estado: ["estados"],
  municipio: ["municipios"],
  zona: ["zonas"],
  producto: ["productos"],
  cliente: ["clientes"],
  pedido: ["pedidos"],
  pedido_detalle: ["pedidos"],
  pedido_historial: ["pedidos"],
  cobro: ["cobros", "pedidos"],
  visita: ["visitas"],
  stock: ["stock"],
  devolucion: ["devoluciones", "pedidos", "clientes", "stock"],
  tasa: ["tasa"],
  configuracion: ["config"],
  caja_cuenta: ["cajas"],
  flujo_caja: ["flujo_caja", "cajas"],
  categoria_flujo: ["categorias_flujo"],
  proveedor: ["proveedores"],
  cuenta_por_pagar: ["cuentas_por_pagar"],
  pago_proveedor: ["pagos_proveedores", "cuentas_por_pagar"],
  nomina_periodo: ["payroll"],
  nomina_detalle: ["payroll"],
  nomina_adelanto: ["payroll"],
  premio: ["premios"],
  premio_stock: ["movimientosPremios", "premios"],
  canje_premio: ["canjesPremios", "premios", "pedidos"],
  arqueo_almacen: ["arqueos_almacen"],
};

export function invalidateCacheForEntity(entidad: MutationEntity): void {
  if (entidad === "configuracion" || entidad === "tasa") {
    dataCache.clear();
    return;
  }
  const keys = ENTITY_CACHE_KEYS[entidad] ?? [];
  for (const key of keys) {
    dataCache.invalidate(key);
  }
}

function dispatchDataUpdated(entidad: MutationEntity | "all"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("briannoel-data-updated", { detail: { entidad } }));
}

function formatSyncError(error: unknown): string {
  if (!error) return "Error desconocido al sincronizar";
  if (typeof error === "string") return error;
  if (error instanceof Error) {
    return error.message || error.name;
  }
  if (typeof error === "object") {
    const obj = error as Record<string, unknown>;
    const parts: string[] = [];
    if (typeof obj.code === "string" && obj.code) parts.push(`[${obj.code}]`);
    if (typeof obj.message === "string" && obj.message) parts.push(obj.message);
    if (typeof obj.details === "string" && obj.details) parts.push(obj.details);
    if (typeof obj.hint === "string" && obj.hint) parts.push(`(${obj.hint})`);
    if (parts.length > 0) return parts.join(" ");
    try {
      const json = JSON.stringify(obj);
      if (json && json !== "{}") return json;
    } catch {
      // ignore stringify errors
    }
  }
  return "Error de conexión o permisos al sincronizar";
}

function extractMissingSchemaColumn(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const obj = error as { code?: string; message?: string };
  if (obj.code !== "PGRST204" || typeof obj.message !== "string") return null;
  const match = obj.message.match(/Could not find the '([^']+)' column/i);
  return match ? match[1] : null;
}

function isRetryableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return true;
  const pgCode = (error as { code?: string }).code;
  const status = (error as { status?: number }).status;
  // Non-retryable Postgres / PostgREST / RLS / schema errors
  if (
    pgCode === "42501" ||
    pgCode === "42P01" ||
    pgCode === "23514" ||
    pgCode === "23505" ||
    pgCode === "23503" ||
    pgCode === "23502" ||
    pgCode === "22P02" ||
    pgCode === "PGRST204" ||
    pgCode === "PGRST205"
  ) {
    return false;
  }
  if (typeof status === "number" && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return false;
  }
  return true;
}

function sortMutationsTopologically(mutations: PendingMutation[]): PendingMutation[] {
  return [...mutations].sort((a, b) => {
    const prioA = ENTITY_PRIORITY.get(a.entidad) ?? 999;
    const prioB = ENTITY_PRIORITY.get(b.entidad) ?? 999;
    if (prioA !== prioB) return prioA - prioB;
    return a.timestamp.localeCompare(b.timestamp);
  });
}

async function attachOrderItemsToOrdersInSynced(): Promise<void> {
  const [orders, details] = await Promise.all([
    listSynced<Order>("pedido"),
    listSynced<OrderItem>("pedido_detalle"),
  ]);
  if (orders.length === 0 || details.length === 0) return;

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of details) {
    const list = itemsByOrder.get(item.pedido_id);
    if (list) list.push(item);
    else itemsByOrder.set(item.pedido_id, [item]);
  }

  for (const order of orders) {
    const items = itemsByOrder.get(order.id);
    if (!items || items.length === 0) continue;
    await putSynced("pedido", order.id, { ...order, items }, order.version ?? 1);
  }
}

class SyncEngine {
  private isSyncing = false;
  private conflictListeners: Set<ConflictListener> = new Set();
  private queueListeners: Set<QueueChangeListener> = new Set();

  onConflicto(listener: ConflictListener): () => void {
    this.conflictListeners.add(listener);
    return () => this.conflictListeners.delete(listener);
  }

  onCambioCola(listener: QueueChangeListener): () => void {
    this.queueListeners.add(listener);
    return () => this.queueListeners.delete(listener);
  }

  private notifyConflict(info: SyncConflictInfo) {
    for (const listener of this.conflictListeners) {
      try {
        listener(info);
      } catch (err) {
        console.error("[SyncEngine] Error in conflict listener:", err);
      }
    }
  }

  async notificarCambioCola(): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const pendingCount = await countPending();
      for (const listener of this.queueListeners) {
        try {
          listener(pendingCount);
        } catch (err) {
          console.error("[SyncEngine] Error in queue listener:", err);
        }
      }
    } catch {
      // Ignore if IndexedDB is not yet initialized
    }
  }

  /**
   * Flushes the pending offline mutation queue.
   * Preserves local mock LWW behavior when `!isSupabaseMode()`,
   * and executes atomic CAS + topological Supabase sync when `isSupabaseMode()`.
   */
  async sincronizar(): Promise<SyncEngineResult> {
    if (this.isSyncing || typeof window === "undefined") {
      return { sincronizados: 0, conflictos: 0, errores: 0, detallesConflictos: [] };
    }

    if (!isSupabaseMode()) {
      return this.sincronizarLocalMock();
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return { sincronizados: 0, conflictos: 0, errores: 0, detallesConflictos: [] };
    }

    const supabase = createSupabaseBrowserClient();
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return { sincronizados: 0, conflictos: 0, errores: 0, detallesConflictos: [] };
    }

    this.isSyncing = true;
    const result: SyncEngineResult = {
      sincronizados: 0,
      conflictos: 0,
      errores: 0,
      detallesConflictos: [],
    };

    try {
      const pendingMutations = sortMutationsTopologically(await listPending());
      let touchedEntities = false;

      for (const mutation of pendingMutations) {
        try {
          const outcome = await retryWithBackoff(
            () => this.flushSingleMutation(supabase, mutation),
            {
              maxRetries: 3,
              initialDelayMs: 200,
              maxDelayMs: 2000,
              shouldRetry: isRetryableError,
            },
          );

          if (outcome.conflict) {
            result.conflictos++;
            result.detallesConflictos.push(outcome.conflict);
            this.notifyConflict(outcome.conflict);
            touchedEntities = true;
          } else {
            result.sincronizados++;
            touchedEntities = true;
          }
        } catch (error) {
          const message = formatSyncError(error);
          console.warn(
            `[SyncEngine] Mutation ${mutation.id} (${mutation.entidad}:${mutation.accion}) failed: ${message}`,
          );
          try {
            await enqueuePending(
              {
                ...mutation,
                intentos: (mutation.intentos ?? 0) + 1,
                ultimoError: message,
              },
              { silent: true },
            );
          } catch {
            // Ignore IndexedDB error while recording failure metadata
          }
          result.errores++;
        }
      }

      try {
        await flushPendingBlobs();
      } catch (err) {
        console.warn("[SyncEngine] Blob upload skipped/failed during sync:", err);
      }

      if (touchedEntities) {
        dispatchDataUpdated("all");
      }
    } finally {
      this.isSyncing = false;
      await this.notificarCambioCola();
    }

    return result;
  }

  private async flushSingleMutation(
    supabase: ReturnType<typeof createSupabaseBrowserClient>,
    mutation: PendingMutation,
  ): Promise<{ conflict?: SyncConflictInfo }> {
    const table = ENTITY_TABLE_MAP[mutation.entidad];
    const localRecord = await getSynced<Record<string, unknown>>(
      mutation.entidad,
      mutation.registroId,
    );

    if (mutation.accion === "delete") {
      if (isSoftDeletableEntity(mutation.entidad)) {
        const { error } = await supabase
          .from(table)
          .update({ deleted_at: new Date().toISOString() })
          .eq("id", mutation.registroId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from(table).delete().eq("id", mutation.registroId);
        if (error) throw error;
      }
      await removeSynced(mutation.entidad, mutation.registroId);
      invalidateCacheForEntity(mutation.entidad);
      await dequeuePending(mutation.id);
      return {};
    }

    const payloadObj =
      mutation.payload && typeof mutation.payload === "object"
        ? (mutation.payload as Record<string, unknown>)
        : {};

    const candidate: Record<string, unknown> = {
      ...payloadObj,
      ...(localRecord ?? {}),
      id: mutation.registroId,
    };

    if (
      mutation.entidad === "pago_proveedor" &&
      !candidate.proveedor_id &&
      typeof candidate.cuenta_por_pagar_id === "string"
    ) {
      const payable = await getSynced<AccountPayable>(
        "cuenta_por_pagar",
        candidate.cuenta_por_pagar_id,
      );
      if (payable?.proveedor_id) {
        candidate.proveedor_id = payable.proveedor_id;
      }
    }

    const row = toPostgresRow(mutation.entidad, candidate);

    if (mutation.accion === "create") {
      const insertRow: Record<string, unknown> = { ...row };
      let data: unknown = null;
      let lastError: unknown = null;

      for (let attempt = 0; attempt < 6; attempt++) {
        const res = await supabase
          .from(table)
          .upsert(insertRow, { onConflict: "id" })
          .select()
          .single();
        if (!res.error) {
          data = res.data;
          lastError = null;
          break;
        }
        const missingCol = extractMissingSchemaColumn(res.error);
        if (missingCol && missingCol in insertRow) {
          delete insertRow[missingCol];
          lastError = res.error;
          continue;
        }
        lastError = res.error;
        break;
      }
      if (lastError) throw lastError;

      const serverRow = data as Record<string, unknown>;
      const mapped = fromPostgresRow<Record<string, unknown>>(mutation.entidad, serverRow);
      if (mutation.entidad === "pedido" && Array.isArray(localRecord?.items)) {
        mapped.items = localRecord.items;
      }
      await putSynced(
        mutation.entidad,
        mutation.registroId,
        mapped,
        extractRowVersion(serverRow, 1),
      );
      invalidateCacheForEntity(mutation.entidad);
      await dequeuePending(mutation.id);
      return {};
    }

    // mutation.accion === "update": atomic CAS
    const updateRow: Record<string, unknown> = { ...row };
    delete updateRow.id;
    delete updateRow.created_at;
    delete updateRow.version;
    delete updateRow.updated_at;

    const localVersion = mutation.version || 1;
    let data: unknown = null;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < 6; attempt++) {
      let query = supabase.from(table).update(updateRow).eq("id", mutation.registroId);
      if (isVersionedEntity(mutation.entidad)) {
        query = query.eq("version", localVersion);
      }
      const res = await query.select().maybeSingle();
      if (!res.error) {
        data = res.data;
        lastError = null;
        break;
      }
      const missingCol = extractMissingSchemaColumn(res.error);
      if (missingCol && missingCol in updateRow) {
        delete updateRow[missingCol];
        lastError = res.error;
        continue;
      }
      lastError = res.error;
      break;
    }
    if (lastError) throw lastError;

    if (data) {
      const serverRow = data as Record<string, unknown>;
      const mapped = fromPostgresRow<Record<string, unknown>>(mutation.entidad, serverRow);
      if (mutation.entidad === "pedido" && Array.isArray(localRecord?.items)) {
        mapped.items = localRecord.items;
      }
      await putSynced(
        mutation.entidad,
        mutation.registroId,
        mapped,
        extractRowVersion(serverRow, localVersion),
      );
      if (mutation.entidad === "pedido_detalle" && typeof serverRow.pedido_id === "string") {
        const { data: parentOrder } = await supabase
          .from("pedidos")
          .select("*")
          .eq("id", serverRow.pedido_id)
          .maybeSingle();
        if (parentOrder) {
          const parentRow = parentOrder as Record<string, unknown>;
          const mappedOrder = fromPostgresRow<Record<string, unknown>>("pedido", parentRow);
          const prevOrder = await getSynced<Order>("pedido", serverRow.pedido_id);
          if (prevOrder?.items) {
            mappedOrder.items = prevOrder.items;
          }
          await putSynced(
            "pedido",
            serverRow.pedido_id,
            mappedOrder,
            extractRowVersion(parentRow, 1),
          );
          invalidateCacheForEntity("pedido");
        }
      }
      invalidateCacheForEntity(mutation.entidad);
      await dequeuePending(mutation.id);
      return {};
    }

    // 0 rows updated -> fetch authoritative server row to detect CAS conflict or deletion
    const { data: serverCheck, error: fetchError } = await supabase
      .from(table)
      .select("*")
      .eq("id", mutation.registroId)
      .maybeSingle();
    if (fetchError) throw fetchError;

    if (!serverCheck) {
      await removeSynced(mutation.entidad, mutation.registroId);
      invalidateCacheForEntity(mutation.entidad);
      await dequeuePending(mutation.id);
      await this.pullEntity(mutation.entidad);
      return {};
    }

    const serverRow = serverCheck as Record<string, unknown>;
    const serverVersion = extractRowVersion(serverRow, localVersion + 1);
    const mapped = fromPostgresRow<Record<string, unknown>>(mutation.entidad, serverRow);
    if (mutation.entidad === "pedido" && Array.isArray(localRecord?.items)) {
      mapped.items = localRecord.items;
    }

    await putSynced(mutation.entidad, mutation.registroId, mapped, serverVersion);
    invalidateCacheForEntity(mutation.entidad);
    await dequeuePending(mutation.id);

    const conflict: SyncConflictInfo = {
      entidad: mutation.entidad,
      registroId: mutation.registroId,
      versionLocal: localVersion,
      versionServidor: serverVersion,
      mensaje: `El registro de ${mutation.entidad} (#${mutation.registroId.slice(0, 8)}) tenía cambios más recientes en el servidor y fue actualizado automáticamente.`,
      timestamp: new Date().toISOString(),
    };

    await this.pullEntity(mutation.entidad);
    return { conflict };
  }

  /**
   * Pulls all 24 collections from Supabase into IndexedDB `synced` and sets `lastSyncAt`.
   */
  async pullAll(): Promise<void> {
    if (typeof window === "undefined" || !isSupabaseMode()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const supabase = createSupabaseBrowserClient();
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return;

    const syncStartedAt = new Date().toISOString();
    const pendingList = await listPending();
    const pendingByEntity = new Map<MutationEntity, Set<string>>();
    for (const m of pendingList) {
      const set = pendingByEntity.get(m.entidad) ?? new Set<string>();
      set.add(m.registroId);
      pendingByEntity.set(m.entidad, set);
    }

    await Promise.all(
      TOPOLOGICAL_ENTITY_ORDER.map(async (entidad) => {
        const table = ENTITY_TABLE_MAP[entidad];
        let query = supabase.from(table).select("*");
        if (isSoftDeletableEntity(entidad)) {
          query = query.is("deleted_at", null);
        }
        const { data, error } = await query;
        if (error || !data) return;

        const pendingIds = pendingByEntity.get(entidad) ?? new Set<string>();
        const serverIds = new Set<string>();

        for (const raw of data as Record<string, unknown>[]) {
          const id = String(raw.id);
          serverIds.add(id);
          if (pendingIds.has(id)) continue;
          const mapped = fromPostgresRow(entidad, raw);
          await putSynced(entidad, id, mapped, extractRowVersion(raw, 1));
        }

        const existingLocal = await listSynced<{ id: string }>(entidad);
        for (const local of existingLocal) {
          if (!serverIds.has(local.id) && !pendingIds.has(local.id)) {
            await removeSynced(entidad, local.id);
          }
        }
      }),
    );

    await attachOrderItemsToOrdersInSynced();
    await setMeta(LAST_SYNC_META_KEY, syncStartedAt);
    dataCache.clear();
    dispatchDataUpdated("all");
  }

  /**
   * Pulls only rows with `updated_at > lastSyncAt` per table, merges into IndexedDB `synced`,
   * and runs visible-ID reconciliation on `pedidos`, `clientes`, `cobros`.
   */
  async pullDelta(): Promise<void> {
    if (typeof window === "undefined" || !isSupabaseMode()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const lastSyncAt = await getMeta<string>(LAST_SYNC_META_KEY);
    if (!lastSyncAt) {
      await this.pullAll();
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return;

    const syncStartedAt = new Date().toISOString();
    const pendingList = await listPending();
    const pendingByEntity = new Map<MutationEntity, Set<string>>();
    for (const m of pendingList) {
      const set = pendingByEntity.get(m.entidad) ?? new Set<string>();
      set.add(m.registroId);
      pendingByEntity.set(m.entidad, set);
    }

    let orderOrDetailChanged = false;
    let anyChanged = false;

    await Promise.all(
      TOPOLOGICAL_ENTITY_ORDER.map(async (entidad) => {
        const table = ENTITY_TABLE_MAP[entidad];
        const { data, error } = await supabase
          .from(table)
          .select("*")
          .gt("updated_at", lastSyncAt);
        if (error || !data || data.length === 0) return;

        const pendingIds = pendingByEntity.get(entidad) ?? new Set<string>();

        for (const raw of data as Record<string, unknown>[]) {
          const id = String(raw.id);
          if (pendingIds.has(id)) continue;

          if (raw.deleted_at) {
            await removeSynced(entidad, id);
          } else {
            const mapped = fromPostgresRow<Record<string, unknown>>(entidad, raw);
            if (entidad === "pedido") {
              const prev = await getSynced<Order>("pedido", id);
              if (prev?.items) mapped.items = prev.items;
            }
            await putSynced(entidad, id, mapped, extractRowVersion(raw, 1));
          }

          invalidateCacheForEntity(entidad);
          anyChanged = true;
          if (entidad === "pedido" || entidad === "pedido_detalle") {
            orderOrDetailChanged = true;
          }
        }
      }),
    );

    // Lightweight visible-ID reconciliation for RLS-scoped / hard-deleted rows
    await Promise.all(
      RECONCILE_ENTITIES.map(async (entidad) => {
        const table = ENTITY_TABLE_MAP[entidad];
        const { data, error } = await supabase
          .from(table)
          .select("id")
          .is("deleted_at", null);
        if (error || !data) return;

        const visibleIds = new Set(data.map((r) => String((r as { id: string }).id)));
        const pendingIds = pendingByEntity.get(entidad) ?? new Set<string>();
        const locals = await listSynced<{ id: string }>(entidad);

        for (const local of locals) {
          if (!visibleIds.has(local.id) && !pendingIds.has(local.id)) {
            await removeSynced(entidad, local.id);
            invalidateCacheForEntity(entidad);
            anyChanged = true;
          }
        }
      }),
    );

    if (orderOrDetailChanged) {
      await attachOrderItemsToOrdersInSynced();
    }

    await setMeta(LAST_SYNC_META_KEY, syncStartedAt);
    if (anyChanged) {
      dispatchDataUpdated("all");
    }
  }

  /**
   * Pulls a single entity table from Supabase into IndexedDB `synced`.
   */
  async pullEntity(entidad: MutationEntity): Promise<void> {
    if (typeof window === "undefined" || !isSupabaseMode()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const supabase = createSupabaseBrowserClient();
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return;

    const table = ENTITY_TABLE_MAP[entidad];
    let query = supabase.from(table).select("*");
    if (isSoftDeletableEntity(entidad)) {
      query = query.is("deleted_at", null);
    }
    const { data, error } = await query;
    if (error || !data) return;

    const pendingList = await listPending();
    const pendingIds = new Set(
      pendingList.filter((m) => m.entidad === entidad).map((m) => m.registroId),
    );
    const serverIds = new Set<string>();

    for (const raw of data as Record<string, unknown>[]) {
      const id = String(raw.id);
      serverIds.add(id);
      if (pendingIds.has(id)) continue;
      const mapped = fromPostgresRow<Record<string, unknown>>(entidad, raw);
      if (entidad === "pedido") {
        const prev = await getSynced<Order>("pedido", id);
        if (prev?.items) mapped.items = prev.items;
      }
      await putSynced(entidad, id, mapped, extractRowVersion(raw, 1));
    }

    const existingLocal = await listSynced<{ id: string }>(entidad);
    for (const local of existingLocal) {
      if (!serverIds.has(local.id) && !pendingIds.has(local.id)) {
        await removeSynced(entidad, local.id);
      }
    }

    if (entidad === "pedido" || entidad === "pedido_detalle") {
      await attachOrderItemsToOrdersInSynced();
    }

    invalidateCacheForEntity(entidad);
    dispatchDataUpdated(entidad);
  }

  /**
   * Preserved local mock queue behavior when `!isSupabaseMode()` (unit/E2E compatibility).
   */
  private async sincronizarLocalMock(): Promise<SyncEngineResult> {
    this.isSyncing = true;
    const result: SyncEngineResult = {
      sincronizados: 0,
      conflictos: 0,
      errores: 0,
      detallesConflictos: [],
    };

    try {
      const pendingMutations = await listPending();

      for (const mutation of pendingMutations) {
        try {
          await retryWithBackoff(
            async () => {
              const localRecord = await getSynced(mutation.entidad, mutation.registroId);
              const localVersion = mutation.version || 1;
              const serverVersion =
                (localRecord as { _server_version?: number } | null)?._server_version ??
                localVersion;

              if (localVersion < serverVersion) {
                const conflict: SyncConflictInfo = {
                  entidad: mutation.entidad,
                  registroId: mutation.registroId,
                  versionLocal: localVersion,
                  versionServidor: serverVersion,
                  mensaje: `El registro de ${mutation.entidad} (#${mutation.registroId.slice(0, 8)}) tenía cambios más recientes en el servidor y fue actualizado automáticamente.`,
                  timestamp: new Date().toISOString(),
                };

                result.conflictos++;
                result.detallesConflictos.push(conflict);
                this.notifyConflict(conflict);
                await dequeuePending(mutation.id);
              } else {
                const nextVersion = Math.max(localVersion, serverVersion) + 1;
                if (localRecord && typeof localRecord === "object") {
                  await putSynced(
                    mutation.entidad,
                    mutation.registroId,
                    {
                      ...localRecord,
                      version: nextVersion,
                    },
                    nextVersion,
                  );
                }

                await dequeuePending(mutation.id);
                result.sincronizados++;
              }
            },
            {
              maxRetries: 3,
              initialDelayMs: 150,
              maxDelayMs: 1500,
            },
          );
        } catch (error) {
          const message = formatSyncError(error);
          console.warn(
            `[SyncEngine] Mutation ${mutation.id} (${mutation.entidad}:${mutation.accion}) failed: ${message}`,
          );
          try {
            await enqueuePending(
              {
                ...mutation,
                intentos: (mutation.intentos ?? 0) + 1,
                ultimoError: message,
              },
              { silent: true },
            );
          } catch {
            // Ignore IndexedDB error while recording failure metadata
          }
          result.errores++;
        }
      }
    } finally {
      this.isSyncing = false;
      await this.notificarCambioCola();
    }

    return result;
  }
}

export const syncEngine = new SyncEngine();

export function pullAll(): Promise<void> {
  return syncEngine.pullAll();
}

export function pullDelta(): Promise<void> {
  return syncEngine.pullDelta();
}

export function pullEntity(entidad: MutationEntity): Promise<void> {
  return syncEngine.pullEntity(entidad);
}
