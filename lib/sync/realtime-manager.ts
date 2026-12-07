import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getSynced, putSynced, removeSynced } from "@/lib/data/offline/db";
import type { MutationEntity } from "@/lib/data/offline/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";
import type { Order } from "@/types";
import { extractRowVersion, fromPostgresRow, TABLE_ENTITY_MAP } from "./mappers";
import { invalidateCacheForEntity, syncEngine } from "./sync-engine";

export type RealtimeStatus = "connected" | "connecting" | "offline";
type StatusChangeCallback = (status: RealtimeStatus) => void;

const REALTIME_TABLES = [
  "pedidos",
  "cobros",
  "clientes",
  "stock_vehiculo",
  "configuracion",
] as const;

class RealtimeManager {
  private channel: RealtimeChannel | null = null;
  private statusCallback: StatusChangeCallback | null = null;
  private started = false;
  private paused = false;
  private onlineHandler: (() => void) | null = null;
  private offlineHandler: (() => void) | null = null;

  private emitStatus(status: RealtimeStatus): void {
    try {
      this.statusCallback?.(status);
    } catch (err) {
      console.error("[RealtimeManager] Status callback error:", err);
    }
  }

  private async handlePostgresChange(
    table: string,
    payload: RealtimePostgresChangesPayload<Record<string, unknown>>,
  ): Promise<void> {
    const entidad: MutationEntity | undefined = TABLE_ENTITY_MAP[table];
    if (!entidad) return;

    try {
      if (payload.eventType === "DELETE") {
        const oldRow = payload.old as { id?: string } | null;
        if (oldRow?.id) {
          await removeSynced(entidad, String(oldRow.id));
        }
      } else {
        const newRow = payload.new as Record<string, unknown> | null;
        if (!newRow || !newRow.id) return;
        const id = String(newRow.id);

        if (newRow.deleted_at) {
          await removeSynced(entidad, id);
        } else {
          const mapped = fromPostgresRow<Record<string, unknown>>(entidad, newRow);
          if (entidad === "pedido") {
            const existing = await getSynced<Order>("pedido", id);
            if (existing?.items) {
              mapped.items = existing.items;
            }
          }
          await putSynced(entidad, id, mapped, extractRowVersion(newRow, 1));
        }
      }

      invalidateCacheForEntity(entidad);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("briannoel-data-updated", { detail: { entidad } }),
        );
      }
    } catch (err) {
      console.error(`[RealtimeManager] Failed to apply change on ${table}:`, err);
    }
  }

  private subscribeChannel(): void {
    if (typeof window === "undefined" || !isSupabaseMode() || this.paused) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.emitStatus("offline");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (this.channel) {
      void supabase.removeChannel(this.channel);
      this.channel = null;
    }

    this.emitStatus("connecting");
    let ch = supabase.channel("briannoel-live");

    for (const table of REALTIME_TABLES) {
      ch = ch.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (payload) => {
          void this.handlePostgresChange(
            table,
            payload as RealtimePostgresChangesPayload<Record<string, unknown>>,
          );
        },
      );
    }

    this.channel = ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        this.emitStatus("connected");
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        this.emitStatus(
          typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "connecting",
        );
      }
    });
  }

  private unsubscribeChannel(): void {
    if (!this.channel) return;
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.removeChannel(this.channel);
    } catch {
      // Ignore if client cannot be created
    }
    this.channel = null;
  }

  start(onStatusChange?: StatusChangeCallback): void {
    if (typeof window === "undefined") return;
    this.statusCallback = onStatusChange ?? null;

    if (!isSupabaseMode()) {
      this.emitStatus("offline");
      return;
    }

    if (this.started) {
      this.resume();
      return;
    }

    this.started = true;
    this.paused = typeof navigator !== "undefined" && !navigator.onLine;

    this.onlineHandler = () => {
      this.resume();
      void syncEngine.sincronizar().then(() => syncEngine.pullDelta());
    };

    this.offlineHandler = () => {
      this.pause();
    };

    window.addEventListener("online", this.onlineHandler);
    window.addEventListener("offline", this.offlineHandler);

    if (this.paused) {
      this.emitStatus("offline");
    } else {
      this.subscribeChannel();
    }
  }

  pause(): void {
    this.paused = true;
    this.unsubscribeChannel();
    this.emitStatus("offline");
  }

  resume(): void {
    if (!this.started || !isSupabaseMode()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.emitStatus("offline");
      return;
    }
    this.paused = false;
    this.subscribeChannel();
  }

  stop(): void {
    if (typeof window !== "undefined") {
      if (this.onlineHandler) {
        window.removeEventListener("online", this.onlineHandler);
        this.onlineHandler = null;
      }
      if (this.offlineHandler) {
        window.removeEventListener("offline", this.offlineHandler);
        this.offlineHandler = null;
      }
    }
    this.started = false;
    this.paused = false;
    this.unsubscribeChannel();
    this.emitStatus("offline");
    this.statusCallback = null;
  }
}

export const realtimeManager = new RealtimeManager();
