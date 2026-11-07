import {
  countPending,
  dequeuePending,
  getSynced,
  listPending,
  putSynced,
} from "@/lib/data/offline/db";
import type { MutationEntity } from "@/lib/data/offline/types";
import { retryWithBackoff } from "@/lib/utils/retry";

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
   * Flushes the pending offline mutation queue using Last-Write-Wins (LWW)
   * primary `version` comparison (ADR-02).
   */
  async sincronizar(): Promise<SyncEngineResult> {
    if (this.isSyncing || typeof window === "undefined") {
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
      const pendingMutations = await listPending();

      for (const mutation of pendingMutations) {
        try {
          await retryWithBackoff(
            async () => {
              const localRecord = await getSynced(mutation.entidad, mutation.registroId);
              const localVersion = mutation.version || 1;
              const serverVersion =
                (localRecord as { _server_version?: number } | null)?._server_version ?? localVersion;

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
          console.error(`[SyncEngine] Error processing mutation ${mutation.id}:`, error);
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
