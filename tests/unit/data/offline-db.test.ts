import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllOfflineData,
  countPending,
  dequeuePending,
  enqueuePending,
  getSynced,
  listPending,
  listSynced,
  putSynced,
  seedIfEmpty,
} from "@/lib/data/offline/db";
import type { PendingMutation } from "@/lib/data/offline/types";

describe("IndexedDB Offline Engine (db.ts)", () => {
  beforeEach(async () => {
    await clearAllOfflineData();
  });

  it("stores and retrieves records in the synced store", async () => {
    const mockCustomer = { id: "c-100", nombre: "Bodega La Fe", version: 1 };
    await putSynced("cliente", mockCustomer.id, mockCustomer, 1);

    const retrieved = await getSynced("cliente", "c-100");
    expect(retrieved).toEqual(mockCustomer);

    const list = await listSynced<{ id: string; nombre: string; version: number }>("cliente");
    expect(list).toHaveLength(1);
    expect(list[0].nombre).toBe("Bodega La Fe");
  });

  it("manages the FIFO queue of pending mutations", async () => {
    const mutation1: PendingMutation = {
      id: "mut-1",
      entidad: "pedido",
      accion: "create",
      registroId: "ped-001",
      payload: { monto_total_usd: 50 },
      version: 1,
      timestamp: "2026-10-29T10:00:00Z",
      intentos: 0,
    };
    const mutation2: PendingMutation = {
      id: "mut-2",
      entidad: "cobro",
      accion: "create",
      registroId: "cob-001",
      payload: { monto_usd: 25 },
      version: 1,
      timestamp: "2026-10-29T10:05:00Z",
      intentos: 0,
    };

    await enqueuePending(mutation1);
    await enqueuePending(mutation2);

    expect(await countPending()).toBe(2);

    const pending = await listPending();
    expect(pending[0].id).toBe("mut-1");
    expect(pending[1].id).toBe("mut-2");

    await dequeuePending("mut-1");
    expect(await countPending()).toBe(1);

    const remaining = await listPending();
    expect(remaining[0].id).toBe("mut-2");
  });

  it("automatically seeds initial data with seedIfEmpty", async () => {
    const initialData = {
      clientes: [{ id: "c-1", nombre: "Abasto Central", version: 1 }],
      pedidos: [{ id: "p-1", total: 100, version: 1 }],
      cobros: [],
      zonas: [{ id: "z-1", nombre: "Centro", version: 1 }],
      productos: [{ id: "prod-1", nombre: "Galletas Trigo de Oro", version: 1 }],
      stock: [],
      profiles: [],
      tasas: [],
      configuracion: [],
    };

    const wasSeeded = await seedIfEmpty(initialData);
    expect(wasSeeded).toBe(true);

    const customers = await listSynced<{ id: string; nombre: string; version: number }>("cliente");
    expect(customers).toHaveLength(1);
    expect(customers[0].nombre).toBe("Abasto Central");

    const secondCall = await seedIfEmpty(initialData);
    expect(secondCall).toBe(false);
  });
});
