import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAllOfflineData,
  countPending,
  enqueuePending,
  getSynced,
  listPending,
  listSynced,
  putSynced,
} from "@/lib/data/offline/db";
import * as supabaseConfig from "@/lib/supabase/config";
import * as supabaseClientModule from "@/lib/supabase/client";
import { SupabaseOfflineProvider } from "@/lib/data/supabase-offline-provider";
import { TOPOLOGICAL_ENTITY_ORDER, syncEngine } from "@/lib/sync/sync-engine";

describe("SupabaseOfflineProvider & SyncEngine (Supabase mode mocked offline)", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearAllOfflineData();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("orders TOPOLOGICAL_ENTITY_ORDER so parent entities precede dependent children", () => {
    const indexOf = (entity: (typeof TOPOLOGICAL_ENTITY_ORDER)[number]) =>
      TOPOLOGICAL_ENTITY_ORDER.indexOf(entity);

    expect(indexOf("estado")).toBeLessThan(indexOf("municipio"));
    expect(indexOf("municipio")).toBeLessThan(indexOf("zona"));
    expect(indexOf("zona")).toBeLessThan(indexOf("cliente"));
    expect(indexOf("cliente")).toBeLessThan(indexOf("pedido"));
    expect(indexOf("producto")).toBeLessThan(indexOf("pedido_detalle"));
    expect(indexOf("pedido")).toBeLessThan(indexOf("pedido_detalle"));
    expect(indexOf("pedido")).toBeLessThan(indexOf("cobro"));
    expect(indexOf("proveedor")).toBeLessThan(indexOf("cuenta_por_pagar"));
    expect(indexOf("cuenta_por_pagar")).toBeLessThan(indexOf("pago_proveedor"));
    expect(indexOf("nomina_periodo")).toBeLessThan(indexOf("nomina_detalle"));
  });

  it("flushes mutations in FK topological order and handles atomic CAS conflict without bumping local version", async () => {
    vi.spyOn(supabaseConfig, "isSupabaseMode").mockReturnValue(true);

    const processedTables: string[] = [];

    const mockSupabase = {
      auth: {
        getSession: vi.fn(async () => ({
          data: { session: { user: { id: "user-owner" } } },
          error: null,
        })),
      },
      from: vi.fn((table: string) => {
        if (table === "clientes") {
          return {
            upsert: vi.fn(() => {
              processedTables.push("clientes:upsert");
              return {
                select: () => ({
                  single: async () => ({
                    data: {
                      id: "cli-top-1",
                      user_id: "user-owner",
                      nombre: "Cliente Nuevo",
                      telefono: "04120001122",
                      cedula_tipo: "V",
                      cedula_numero: "22334455",
                      direccion: "Centro",
                      latitud: 0,
                      longitud: 0,
                      ubicacion_fuente: "manual",
                      limite_credito: 80,
                      saldo_a_favor_usd: 0,
                      consentimiento: true,
                      activo: true,
                      version: 1,
                      created_at: "2026-12-03T10:00:00Z",
                      updated_at: "2026-12-03T10:00:00Z",
                    },
                    error: null,
                  }),
                }),
              };
            }),
          };
        }

        if (table === "pedidos") {
          return {
            update: vi.fn(() => {
              processedTables.push("pedidos:cas-update");
              return {
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      // 0 rows matched CAS -> version conflict on server
                      maybeSingle: async () => ({ data: null, error: null }),
                    }),
                  }),
                }),
              };
            }),
            select: vi.fn((columns?: string) => {
              if (columns === "id") {
                return {
                  is: async () => ({ data: [{ id: "ped-cas-1" }], error: null }),
                };
              }
              return {
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "ped-cas-1",
                      cliente_id: "cli-top-1",
                      producto: "Galletas Trigo de Oro 90g",
                      cantidad: 10,
                      tipo_venta: "credito",
                      precio_unitario_usd: 2,
                      subtotal_usd: 20,
                      descuento_usd: 0,
                      iva_pct: 16,
                      iva_usd: 0,
                      recargo_mora_usd: 0,
                      monto_total_usd: 20,
                      monto_pagado_usd: 0,
                      estado: "evaluado",
                      deuda_estado: "pendiente",
                      promotor_id: "user-owner",
                      tasa_bcv: 42.5,
                      dias_credito: 15,
                      fecha_vencimiento: "2026-12-18",
                      fecha_pedido: "2026-12-03T09:00:00Z",
                      version: 4,
                      created_at: "2026-12-03T09:00:00Z",
                      updated_at: "2026-12-03T11:00:00Z",
                    },
                    error: null,
                  }),
                }),
                is: async () => ({
                  data: [
                    {
                      id: "ped-cas-1",
                      cliente_id: "cli-top-1",
                      producto: "Galletas Trigo de Oro 90g",
                      cantidad: 10,
                      tipo_venta: "credito",
                      precio_unitario_usd: 2,
                      subtotal_usd: 20,
                      descuento_usd: 0,
                      iva_pct: 16,
                      iva_usd: 0,
                      recargo_mora_usd: 0,
                      monto_total_usd: 20,
                      monto_pagado_usd: 0,
                      estado: "evaluado",
                      deuda_estado: "pendiente",
                      promotor_id: "user-owner",
                      tasa_bcv: 42.5,
                      dias_credito: 15,
                      fecha_vencimiento: "2026-12-18",
                      fecha_pedido: "2026-12-03T09:00:00Z",
                      version: 4,
                      created_at: "2026-12-03T09:00:00Z",
                      updated_at: "2026-12-03T11:00:00Z",
                    },
                  ],
                  error: null,
                }),
                order: () => ({
                  range: () => ({
                    is: async () => ({
                      data: [
                        {
                          id: "ped-cas-1",
                          cliente_id: "cli-top-1",
                          producto: "Galletas Trigo de Oro 90g",
                          cantidad: 10,
                          tipo_venta: "credito",
                          precio_unitario_usd: 2,
                          subtotal_usd: 20,
                          descuento_usd: 0,
                          iva_pct: 16,
                          iva_usd: 0,
                          recargo_mora_usd: 0,
                          monto_total_usd: 20,
                          monto_pagado_usd: 0,
                          estado: "evaluado",
                          deuda_estado: "pendiente",
                          promotor_id: "user-owner",
                          tasa_bcv: 42.5,
                          dias_credito: 15,
                          fecha_vencimiento: "2026-12-18",
                          fecha_pedido: "2026-12-03T09:00:00Z",
                          version: 4,
                          created_at: "2026-12-03T09:00:00Z",
                          updated_at: "2026-12-03T11:00:00Z",
                        },
                      ],
                      error: null,
                    }),
                  }),
                }),
              };
            }),
          };
        }

        return {
          select: vi.fn(() => ({
            is: async () => ({ data: [], error: null }),
            order: () => ({
              range: () => ({
                is: async () => ({ data: [], error: null }),
              }),
            }),
          })),
        };
      }),
    };

    vi.spyOn(supabaseClientModule, "createSupabaseBrowserClient").mockReturnValue(
      mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createSupabaseBrowserClient>,
    );

    await putSynced("pedido", "ped-cas-1", {
      id: "ped-cas-1",
      cliente_id: "cli-top-1",
      producto: "Galletas Trigo de Oro 90g",
      cantidad: 5,
      tipo_venta: "credito",
      precio_unitario_usd: 2,
      subtotal_usd: 10,
      descuento_usd: 0,
      iva_pct: 16,
      iva_usd: 0,
      recargo_mora_usd: 0,
      monto_total_usd: 10,
      monto_pagado_usd: 0,
      estado: "captado",
      deuda_estado: "pendiente",
      promotor_id: "user-owner",
      tasa_bcv: 42.5,
      dias_credito: 15,
      fecha_vencimiento: "2026-12-18",
      fecha_pedido: "2026-12-03T09:00:00Z",
      version: 2,
    }, 2);

    // Enqueue child (pedido) BEFORE parent (cliente) intentionally to verify topological sort
    await enqueuePending({
      id: "mut-child-order",
      entidad: "pedido",
      accion: "update",
      registroId: "ped-cas-1",
      payload: { cantidad: 8 },
      version: 2,
      timestamp: "2026-12-03T10:00:00.000Z",
      intentos: 0,
    });

    await enqueuePending({
      id: "mut-parent-client",
      entidad: "cliente",
      accion: "create",
      registroId: "cli-top-1",
      payload: {
        id: "cli-top-1",
        user_id: "user-owner",
        nombre: "Cliente Nuevo",
        telefono: "04120001122",
        cedula_tipo: "V",
        cedula_numero: "22334455",
        direccion: "Centro",
        limite_credito: 80,
        consentimiento: true,
      },
      version: 1,
      timestamp: "2026-12-03T10:01:00.000Z",
      intentos: 0,
    });

    const conflictListener = vi.fn();
    const unsub = syncEngine.onConflicto(conflictListener);

    const result = await syncEngine.sincronizar();
    unsub();

    // Cliente must be flushed before Pedido despite later timestamp
    expect(processedTables).toEqual(["clientes:upsert", "pedidos:cas-update"]);
    expect(result.sincronizados).toBe(1);
    expect(result.conflictos).toBe(1);
    expect(conflictListener).toHaveBeenCalledTimes(1);
    expect(conflictListener.mock.calls[0][0]).toMatchObject({
      entidad: "pedido",
      registroId: "ped-cas-1",
      versionLocal: 2,
      versionServidor: 4,
    });

    // IndexedDB record updated to server's authoritative version (4) and state ("evaluado")
    const syncedOrder = await getSynced<{ version: number; estado: string }>("pedido", "ped-cas-1");
    expect(syncedOrder?.version).toBe(4);
    expect(syncedOrder?.estado).toBe("evaluado");
    expect(await countPending()).toBe(0);
  });

  it("initializes empty without seeding mock data and writes optimistically to IndexedDB without local version bump", async () => {
    vi.spyOn(supabaseConfig, "isSupabaseMode").mockReturnValue(true);
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });

    const mockSupabase = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      },
    };
    vi.spyOn(supabaseClientModule, "createSupabaseBrowserClient").mockReturnValue(
      mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createSupabaseBrowserClient>,
    );

    const provider = new SupabaseOfflineProvider();
    await provider.init();

    // Must NOT seed mock data in Supabase mode
    expect(await provider.listClientes()).toEqual([]);
    expect(await provider.listProductos()).toEqual([]);
    expect(await listSynced("cliente")).toEqual([]);

    const created = await provider.createCliente({
      user_id: "usr-promotor",
      nombre: "Abasto Don Luis",
      cedula_tipo: "V",
      cedula_numero: "19876543",
      telefono: "04141112233",
      direccion: "Calle Sucre",
      zona_id: null,
      latitud: null,
      longitud: null,
      ubicacion_fuente: "manual",
      limite_credito: 120,
      score_crediticio: null,
      consentimiento: true,
      foto_fachada: null,
      foto_cliente: null,
      foto_identidad: null,
    });

    expect(created.version).toBe(1);
    const updated = await provider.updateCliente(created.id, { direccion: "Calle Sucre #12" });
    // Authoritative version remains 1 locally until server CAS confirms bump
    expect(updated.version).toBe(1);

    const stored = await getSynced<{ version: number; direccion: string }>("cliente", created.id);
    expect(stored?.direccion).toBe("Calle Sucre #12");
    expect(stored?.version).toBe(1);

    // Coalesced single pending create mutation in IndexedDB
    const pending = await listPending();
    expect(pending).toHaveLength(1);
    expect(pending[0].entidad).toBe("cliente");
    expect(pending[0].accion).toBe("create");
    expect(pending[0].version).toBe(1);
  });
});
