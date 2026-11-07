import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAllOfflineData,
  countPending,
  enqueuePending,
  getSynced,
  putSynced,
} from "@/lib/data/offline/db";
import { syncEngine, type SyncConflictInfo } from "@/lib/sync/sync-engine";

describe("SyncEngine (sync-engine.ts)", () => {
  beforeEach(async () => {
    await clearAllOfflineData();
  });

  it("processes queued mutations and applies them under LWW", async () => {
    await putSynced("pedido", "ped-101", { id: "ped-101", total: 100, version: 1 }, 1);

    await enqueuePending({
      id: "mut-101",
      entidad: "pedido",
      accion: "update",
      registroId: "ped-101",
      payload: { total: 120 },
      version: 1,
      timestamp: new Date().toISOString(),
      intentos: 0,
    });

    expect(await countPending()).toBe(1);

    const result = await syncEngine.sincronizar();
    expect(result.sincronizados).toBe(1);
    expect(result.conflictos).toBe(0);

    expect(await countPending()).toBe(0);
    const updated = await getSynced<{ id: string; total: number; version: number }>("pedido", "ped-101");
    expect(updated?.version).toBe(2);
  });

  it("detects and notifies 409 conflict when server has a higher version", async () => {
    await putSynced(
      "pedido",
      "ped-202",
      { id: "ped-202", total: 100, version: 1, _server_version: 3 },
      1,
    );

    await enqueuePending({
      id: "mut-202",
      entidad: "pedido",
      accion: "update",
      registroId: "ped-202",
      payload: { total: 110 },
      version: 1,
      timestamp: new Date().toISOString(),
      intentos: 0,
    });

    const conflictListener = vi.fn();
    const unsubscribe = syncEngine.onConflicto(conflictListener);

    const result = await syncEngine.sincronizar();
    expect(result.conflictos).toBe(1);
    expect(result.sincronizados).toBe(0);

    expect(conflictListener).toHaveBeenCalledTimes(1);
    const info: SyncConflictInfo = conflictListener.mock.calls[0][0];
    expect(info.entidad).toBe("pedido");
    expect(info.versionLocal).toBe(1);
    expect(info.versionServidor).toBe(3);

    expect(await countPending()).toBe(0);

    unsubscribe();
  });
});
