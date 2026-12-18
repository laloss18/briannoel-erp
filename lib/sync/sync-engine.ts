import {
  countPending,
  dequeuePending,
  enqueuePending,
  getMeta,
  getSynced,
  listPending,
  listSynced,
  putSynced,
  putSyncedBatch,
  removeSynced,
  removeSyncedBatch,
  setMeta,
} from "@/lib/data/offline/db";
import { dataCache } from "@/lib/data/cache";
import type { MutationEntity, PendingMutation } from "@/lib/data/offline/types";
import { flushPendingBlobs } from "@/lib/storage/evidencias";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";
import { retryWithBackoff } from "@/lib/utils/retry";
import type { AccountPayable, Order, OrderItem, Role } from "@/types";
import {
  ENTITY_TABLE_MAP,
  extractRowVersion,
  fromPostgresRow,
  isSoftDeletableEntity,
  isVersionedEntity,
  toPostgresRow,
} from "./mappers";
import { getSelectColumns } from "./select-columns";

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

const CORE_SYNC_ENTITIES = new Set<MutationEntity>([
  "perfil",
  "estado",
  "municipio",
  "zona",
  "producto",
  "cliente",
  "pedido",
  "pedido_detalle",
  "cobro",
  "tasa",
  "configuracion",
]);

const ROLE_SYNC_ENTITIES: Record<Role, readonly MutationEntity[]> = {
  promotor: [
    "perfil",
    "estado",
    "municipio",
    "zona",
    "producto",
    "premio",
    "cliente",
    "pedido",
    "pedido_detalle",
    "tasa",
    "configuracion",
  ],
  cobrador: [
    "perfil",
    "estado",
    "municipio",
    "zona",
    "producto",
    "cliente",
    "pedido",
    "pedido_detalle",
    "cobro",
    "devolucion",
    "visita",
    "tasa",
    "configuracion",
  ],
  almacen: [
    "perfil",
    "estado",
    "municipio",
    "zona",
    "producto",
    "premio",
    "premio_stock",
    "canje_premio",
    "stock",
    "arqueo_almacen",
    "pedido",
    "pedido_detalle",
    "devolucion",
    "tasa",
    "configuracion",
  ],
  supervisor: [
    "perfil",
    "estado",
    "municipio",
    "zona",
    "producto",
    "premio",
    "cliente",
    "pedido",
    "pedido_detalle",
    "cobro",
    "devolucion",
    "canje_premio",
    "stock",
    "visita",
    "caja_cuenta",
    "categoria_flujo",
    "flujo_caja",
    "tasa",
    "configuracion",
  ],
  admin: TOPOLOGICAL_ENTITY_ORDER.filter((e) => e !== "pedido_historial"),
  owner: TOPOLOGICAL_ENTITY_ORDER.filter((e) => e !== "pedido_historial"),
};

function getSyncEntitiesForRole(role: Role | null): readonly MutationEntity[] {
  if (role && role in ROLE_SYNC_ENTITIES) {
    return ROLE_SYNC_ENTITIES[role];
  }
  return TOPOLOGICAL_ENTITY_ORDER.filter((e) => e !== "pedido_historial");
}

async function resolveCurrentUserRole(
  supabase: ReturnType<typeof createSupabaseBrowserClient>,
  userId: string,
): Promise<Role | null> {
  try {
    const localProfile = await getSynced<{ role?: Role }>("perfil", userId);
    if (localProfile?.role) return localProfile.role;
    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    const role = (data as { role?: Role } | null)?.role ?? null;
    return role;
  } catch {
    return null;
  }
}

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

export function isOverdueBalanceBlockedError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === "string") return error.includes("OVERDUE_BALANCE_BLOCKED");
  if (error instanceof Error) return error.message.includes("OVERDUE_BALANCE_BLOCKED");
  if (typeof error === "object") {
    const obj = error as Record<string, unknown>;
    return (
      (typeof obj.message === "string" && obj.message.includes("OVERDUE_BALANCE_BLOCKED")) ||
      (typeof obj.details === "string" && obj.details.includes("OVERDUE_BALANCE_BLOCKED"))
    );
  }
  return false;
}

function isRetryableError(error: unknown): boolean {
  if (isOverdueBalanceBlockedError(error)) return false;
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

const SYNC_PAGE_SIZE = 1000;
export const OPERATIONAL_WINDOW_DAYS = 180;

export function getOperationalWindowCutoffIso(days = OPERATIONAL_WINDOW_DAYS): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function applyOperationalWindowFilter<
  Q extends {
    gte?: (col: string, val: string) => Q;
    or?: (filters: string) => Q;
  },
>(entidad: MutationEntity, query: Q, cutoffIso: string): Q {
  if (entidad === "pedido" && typeof query.or === "function") {
    return query.or(`fecha_pedido.gte.${cutoffIso},deuda_estado.neq.pagado`);
  }
  if (entidad === "cobro" && typeof query.gte === "function") {
    return query.gte("fecha_cobro", cutoffIso);
  }
  if (entidad === "flujo_caja" && typeof query.gte === "function") {
    return query.gte("fecha", cutoffIso);
  }
  return query;
}

/**
 * Keyset cursor pagination ordered by `id` ascending.
 * Uses `.gt("id", lastId)` + `.range(0, SYNC_PAGE_SIZE - 1)` to avoid deep offset scans
 * while staying compatible with PostgREST and unit test mocks.
 */
async function fetchCursorPages<T extends { id?: unknown } = Record<string, unknown>>(
  buildQuery: (
    cursorId: string | null,
    limit: number,
  ) => PromiseLike<{ data: unknown[] | null; error: unknown }>,
): Promise<{ data: T[] | null; error: unknown }> {
  const allRows: T[] = [];
  let cursorId: string | null = null;

  for (;;) {
    const { data, error } = await buildQuery(cursorId, SYNC_PAGE_SIZE);
    if (error || !data) {
      return { data: allRows.length > 0 ? allRows : null, error };
    }
    const pageRows = data as T[];
    allRows.push(...pageRows);
    if (pageRows.length < SYNC_PAGE_SIZE) {
      break;
    }
    const lastId = pageRows[pageRows.length - 1]?.id;
    if (typeof lastId !== "string" || lastId === cursorId) {
      break;
    }
    cursorId = lastId;
  }

  return { data: allRows, error: null };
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

  const batch: { id: string; data: Order; version: number }[] = [];
  for (const order of orders) {
    const items = itemsByOrder.get(order.id);
    if (!items || items.length === 0) continue;
    batch.push({ id: order.id, data: { ...order, items }, version: order.version ?? 1 });
  }
  await putSyncedBatch("pedido", batch);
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
      const skippedMutationIds = new Set<string>();
      let touchedEntities = false;

      for (const mutation of pendingMutations) {
        if (skippedMutationIds.has(mutation.id)) {
          continue;
        }
        try {
          const outcome = await retryWithBackoff(
            () => this.flushSingleMutation(supabase, mutation, skippedMutationIds),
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
    skippedMutationIds?: Set<string>,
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
      if (lastError) {
        if (mutation.entidad === "pedido" && isOverdueBalanceBlockedError(lastError)) {
          await removeSynced("pedido", mutation.registroId);
          invalidateCacheForEntity("pedido");
          await dequeuePending(mutation.id);

          // Also purge any queued/synced child pedido_detalle belonging to this rejected order
          const remaining = await listPending();
          for (const pendingItem of remaining) {
            if (
              pendingItem.entidad === "pedido_detalle" &&
              pendingItem.payload &&
              typeof pendingItem.payload === "object" &&
              (pendingItem.payload as Record<string, unknown>).pedido_id === mutation.registroId
            ) {
              await removeSynced("pedido_detalle", pendingItem.registroId);
              await dequeuePending(pendingItem.id);
              skippedMutationIds?.add(pendingItem.id);
            }
          }
          invalidateCacheForEntity("pedido_detalle");
          dispatchDataUpdated("pedido");

          const conflict: SyncConflictInfo = {
            entidad: "pedido",
            registroId: mutation.registroId,
            versionLocal: mutation.version || 1,
            versionServidor: mutation.version || 1,
            mensaje:
              "Pedido descartado: el cliente tiene deuda vencida. Coordina con tu supervisor o administrador para registrar este pedido.",
            timestamp: new Date().toISOString(),
          };
          return { conflict };
        }
        throw lastError;
      }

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
          .select(getSelectColumns("pedido"))
          .eq("id", serverRow.pedido_id)
          .maybeSingle();
        if (parentOrder) {
          const parentRow = parentOrder as unknown as Record<string, unknown>;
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
      .select(getSelectColumns(mutation.entidad))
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

    const serverRow = serverCheck as unknown as Record<string, unknown>;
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

    const userRole = await resolveCurrentUserRole(supabase, sessionData.session.user.id);
    const entitiesToSync = getSyncEntitiesForRole(userRole);
    const coreEntities = entitiesToSync.filter((e) => CORE_SYNC_ENTITIES.has(e));
    const secondaryEntities = entitiesToSync.filter((e) => !CORE_SYNC_ENTITIES.has(e));

    const cutoffIso = getOperationalWindowCutoffIso();
    const pullEntities = async (entities: readonly MutationEntity[]) => {
      await Promise.all(
        entities.map(async (entidad) => {
          const table = ENTITY_TABLE_MAP[entidad];
          const softDeletable = isSoftDeletableEntity(entidad);
          const selectCols = getSelectColumns(entidad);
          const { data, error } = await fetchCursorPages<Record<string, unknown>>(
            (cursorId, limit) => {
              let query = supabase
                .from(table)
                .select(selectCols)
                .order("id", { ascending: true })
                .range(0, limit - 1);
              if (softDeletable) {
                query = query.is("deleted_at", null);
              }
              if (cursorId && typeof query.gt === "function") {
                query = query.gt("id", cursorId);
              }
              query = applyOperationalWindowFilter(entidad, query, cutoffIso);
              return query;
            },
          );
          if (error || !data) return;

          const pendingIds = pendingByEntity.get(entidad) ?? new Set<string>();
          const serverIds = new Set<string>();
          const toPut: { id: string; data: unknown; version: number }[] = [];

          for (const raw of data) {
            const id = String(raw.id);
            serverIds.add(id);
            if (pendingIds.has(id)) continue;
            const mapped = fromPostgresRow(entidad, raw);
            toPut.push({ id, data: mapped, version: extractRowVersion(raw, 1) });
          }

          await putSyncedBatch(entidad, toPut);

          const existingLocal = await listSynced<{ id: string }>(entidad);
          const toRemove = existingLocal
            .filter((local) => !serverIds.has(local.id) && !pendingIds.has(local.id))
            .map((local) => local.id);
          await removeSyncedBatch(entidad, toRemove);
        }),
      );
    };

    // Phase 1: Pull core UI entities first so /pedidos, /cobros, /clientes open rapidly
    await pullEntities(coreEntities);
    await attachOrderItemsToOrdersInSynced();
    await setMeta(LAST_SYNC_META_KEY, syncStartedAt);
    dataCache.clear();
    dispatchDataUpdated("all");

    // Phase 2: Pull secondary modules (cashflow, payroll, stock, audits, prizes) in background
    if (secondaryEntities.length > 0) {
      void pullEntities(secondaryEntities)
        .then(() => {
          dataCache.clear();
          dispatchDataUpdated("all");
        })
        .catch(() => {});
    }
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

    const userRole = await resolveCurrentUserRole(supabase, sessionData.session.user.id);
    const entitiesToSync = getSyncEntitiesForRole(userRole);
    const reconcileForRole = RECONCILE_ENTITIES.filter((e) => entitiesToSync.includes(e));

    let orderOrDetailChanged = false;
    let anyChanged = false;

    await Promise.all(
      entitiesToSync.map(async (entidad) => {
        const table = ENTITY_TABLE_MAP[entidad];
        const selectCols = getSelectColumns(entidad);
        const { data, error } = await fetchCursorPages<Record<string, unknown>>(
          (cursorId, limit) => {
            let query = supabase
              .from(table)
              .select(selectCols)
              .gt("updated_at", lastSyncAt)
              .order("id", { ascending: true })
              .range(0, limit - 1);
            if (cursorId && typeof query.gt === "function") {
              query = query.gt("id", cursorId);
            }
            return query;
          },
        );
        if (error || !data || data.length === 0) return;

        const pendingIds = pendingByEntity.get(entidad) ?? new Set<string>();
        const toRemove: string[] = [];
        const toPut: { id: string; data: unknown; version: number }[] = [];

        for (const raw of data) {
          const id = String(raw.id);
          if (pendingIds.has(id)) continue;

          if (raw.deleted_at) {
            toRemove.push(id);
          } else {
            const mapped = fromPostgresRow<Record<string, unknown>>(entidad, raw);
            if (entidad === "pedido") {
              const prev = await getSynced<Order>("pedido", id);
              if (prev?.items) mapped.items = prev.items;
            }
            toPut.push({ id, data: mapped, version: extractRowVersion(raw, 1) });
          }

          anyChanged = true;
          if (entidad === "pedido" || entidad === "pedido_detalle") {
            orderOrDetailChanged = true;
          }
        }

        if (toRemove.length > 0) await removeSyncedBatch(entidad, toRemove);
        if (toPut.length > 0) await putSyncedBatch(entidad, toPut);
        if (toRemove.length > 0 || toPut.length > 0) {
          invalidateCacheForEntity(entidad);
        }
      }),
    );

    // Paginated visible-ID reconciliation for role-scoped operational entities only
    // (never touches historial_consultado).
    const cutoffIso = getOperationalWindowCutoffIso();
    let needsFullHeal = false;
    await Promise.all(
      reconcileForRole.map(async (entidad) => {
        const table = ENTITY_TABLE_MAP[entidad];
        const { data, error } = await fetchCursorPages<{ id: string }>((cursorId, limit) => {
          let query = supabase
            .from(table)
            .select("id")
            .is("deleted_at", null)
            .order("id", { ascending: true })
            .range(0, limit - 1);
          if (cursorId && typeof query.gt === "function") {
            query = query.gt("id", cursorId);
          }
          query = applyOperationalWindowFilter(entidad, query, cutoffIso);
          return query;
        });
        if (error || !data) return;

        const visibleIds = new Set(data.map((r) => String(r.id)));
        const pendingIds = pendingByEntity.get(entidad) ?? new Set<string>();
        const locals = await listSynced<{ id: string }>(entidad);
        const localIds = new Set(locals.map((l) => l.id));

        for (const serverId of visibleIds) {
          if (!localIds.has(serverId)) {
            needsFullHeal = true;
            break;
          }
        }

        const toRemove = locals
          .filter((local) => !visibleIds.has(local.id) && !pendingIds.has(local.id))
          .map((local) => local.id);

        if (toRemove.length > 0) {
          await removeSyncedBatch(entidad, toRemove);
          invalidateCacheForEntity(entidad);
          anyChanged = true;
        }
      }),
    );

    // Self-heal when the server has visible rows missing from local IndexedDB
    // (e.g., role/assignment changes or historical bulk loads with updated_at <= lastSyncAt)
    if (needsFullHeal) {
      await this.pullAll();
      return;
    }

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
    const softDeletable = isSoftDeletableEntity(entidad);
    const selectCols = getSelectColumns(entidad);
    const cutoffIso = getOperationalWindowCutoffIso();
    const { data, error } = await fetchCursorPages<Record<string, unknown>>((cursorId, limit) => {
      let query = supabase
        .from(table)
        .select(selectCols)
        .order("id", { ascending: true })
        .range(0, limit - 1);
      if (softDeletable) {
        query = query.is("deleted_at", null);
      }
      if (cursorId && typeof query.gt === "function") {
        query = query.gt("id", cursorId);
      }
      query = applyOperationalWindowFilter(entidad, query, cutoffIso);
      return query;
    });
    if (error || !data) return;

    const pendingList = await listPending();
    const pendingIds = new Set(
      pendingList.filter((m) => m.entidad === entidad).map((m) => m.registroId),
    );
    const serverIds = new Set<string>();
    const toPut: { id: string; data: unknown; version: number }[] = [];

    for (const raw of data) {
      const id = String(raw.id);
      serverIds.add(id);
      if (pendingIds.has(id)) continue;
      const mapped = fromPostgresRow<Record<string, unknown>>(entidad, raw);
      if (entidad === "pedido") {
        const prev = await getSynced<Order>("pedido", id);
        if (prev?.items) mapped.items = prev.items;
      }
      toPut.push({ id, data: mapped, version: extractRowVersion(raw, 1) });
    }

    await putSyncedBatch(entidad, toPut);

    const existingLocal = await listSynced<{ id: string }>(entidad);
    const toRemove = existingLocal
      .filter((local) => !serverIds.has(local.id) && !pendingIds.has(local.id))
      .map((local) => local.id);
    await removeSyncedBatch(entidad, toRemove);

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
