import "fake-indexeddb/auto";
import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerQuickSelector } from "@/components/orders/customer-quick-selector";
import {
  clearAllOfflineData,
  countPending,
  enqueuePending,
  getSynced,
  putSynced,
} from "@/lib/data/offline/db";
import {
  customerHasOverdueDebt,
  isPromoterBlockedByOverdueDebt,
} from "@/lib/domain/customers";
import * as supabaseClientModule from "@/lib/supabase/client";
import * as supabaseConfig from "@/lib/supabase/config";
import { syncEngine, type SyncConflictInfo } from "@/lib/sync/sync-engine";
import type { Customer, Order } from "@/types";

const MOCK_CUSTOMER: Customer = {
  id: "cli-overdue-1",
  user_id: "usr-promotor",
  nombre: "Bodega La Esperanza",
  telefono: "04141234567",
  cedula_tipo: "V",
  cedula_numero: "12345678",
  direccion: "Av. Bolívar",
  latitud: null,
  longitud: null,
  ubicacion_fuente: null,
  zona_id: "z1",
  limite_credito: 250,
  score_crediticio: 80,
  saldo_a_favor_usd: 0,
  concesion_premio_habitual: false,
  consentimiento: true,
  activo: true,
  foto_fachada: null,
  foto_cliente: null,
  foto_identidad: null,
  version: 1,
  deleted_at: null,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: "ord-1",
    numero_pedido: 1,
    cliente_id: MOCK_CUSTOMER.id,
    producto: "Galletas",
    cantidad: 10,
    tipo_venta: "credito",
    precio_unitario_usd: 2,
    subtotal_usd: 20,
    descuento_usd: 0,
    iva_pct: 16,
    iva_usd: 0,
    recargo_mora_usd: 0,
    monto_total_usd: 20,
    estado: "entregado",
    motivo_rechazo: null,
    supervisor_id: null,
    promotor_id: "usr-promotor",
    cobrador_asignado_id: null,
    tasa_bcv: 40,
    monto_pagado_usd: 0,
    deuda_estado: "vencido",
    dias_credito: 15,
    fecha_vencimiento: "2026-11-01T00:00:00Z",
    fecha_pedido: "2026-10-15T00:00:00Z",
    fecha_entrega: "2026-10-16T00:00:00Z",
    con_premio: false,
    version: 1,
    deleted_at: null,
    created_at: "2026-10-15T00:00:00Z",
    updated_at: "2026-10-15T00:00:00Z",
    ...overrides,
  };
}

describe("Phase 2B Domain Overdue Block Rules", () => {
  it("blocks promoter when customer has active overdue order, but allows supervisor/admin/owner", () => {
    const overdueOrders = [makeOrder({ deuda_estado: "vencido" })];

    expect(customerHasOverdueDebt(MOCK_CUSTOMER.id, overdueOrders)).toBe(true);
    expect(isPromoterBlockedByOverdueDebt("promotor", MOCK_CUSTOMER.id, overdueOrders)).toBe(true);
    expect(isPromoterBlockedByOverdueDebt("supervisor", MOCK_CUSTOMER.id, overdueOrders)).toBe(false);
    expect(isPromoterBlockedByOverdueDebt("admin", MOCK_CUSTOMER.id, overdueOrders)).toBe(false);
    expect(isPromoterBlockedByOverdueDebt("owner", MOCK_CUSTOMER.id, overdueOrders)).toBe(false);

    // Ignores canceled or soft-deleted overdue orders
    const ignoredOrders = [
      makeOrder({ id: "ord-2", estado: "cancelado", deuda_estado: "vencido" }),
      makeOrder({ id: "ord-3", deleted_at: "2026-11-01T00:00:00Z", deuda_estado: "vencido" }),
    ];
    expect(isPromoterBlockedByOverdueDebt("promotor", MOCK_CUSTOMER.id, ignoredOrders)).toBe(false);
  });
});

describe("Phase 2B CustomerQuickSelector Role Segregation & Overdue Alert", () => {
  it("hides USD amounts for promoter while displaying Con deuda vencida badge and block alert", () => {
    const orders = [makeOrder({ deuda_estado: "vencido", monto_total_usd: 45 })];

    render(
      <CustomerQuickSelector
        customers={[MOCK_CUSTOMER]}
        orders={orders}
        selectedCustomer={MOCK_CUSTOMER}
        showAmounts={false}
        blockedByOverdueDebt={true}
      />,
    );

    expect(screen.getAllByText("Con deuda vencida").length).toBeGreaterThan(0);
    expect(screen.getByRole("alert")).toHaveTextContent(/coordina con tu supervisor/i);
    expect(screen.queryByText(/Deuda actual:/i)).toBeNull();
    expect(screen.queryByText(/Límite de crédito:/i)).toBeNull();
  });
});

describe("Phase 2B Offline Sync Rejection on OVERDUE_BALANCE_BLOCKED", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearAllOfflineData();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("discards rejected order and child line items without retrying and emits clear alert", async () => {
    vi.spyOn(supabaseConfig, "isSupabaseMode").mockReturnValue(true);

    const mockSupabase = {
      auth: {
        getSession: vi.fn(async () => ({
          data: { session: { user: { id: "usr-promotor" } } },
          error: null,
        })),
      },
      from: vi.fn(() => ({
        upsert: vi.fn(() => ({
          select: () => ({
            single: async () => ({
              data: null,
              error: {
                code: "P0001",
                message:
                  "OVERDUE_BALANCE_BLOCKED: El cliente tiene deuda vencida y requiere autorización de supervisor o administrador.",
              },
            }),
          }),
        })),
      })),
    };

    vi.spyOn(supabaseClientModule, "createSupabaseBrowserClient").mockReturnValue(
      mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createSupabaseBrowserClient>,
    );

    await putSynced("pedido", "ord-blocked-1", makeOrder({ id: "ord-blocked-1" }), 1);
    await putSynced("pedido_detalle", "det-blocked-1", { id: "det-blocked-1", pedido_id: "ord-blocked-1" }, 1);

    await enqueuePending({
      id: "mut-order-1",
      entidad: "pedido",
      accion: "create",
      registroId: "ord-blocked-1",
      payload: { cliente_id: MOCK_CUSTOMER.id },
      version: 1,
      timestamp: "2026-12-18T10:00:00Z",
      intentos: 0,
    });
    await enqueuePending({
      id: "mut-detail-1",
      entidad: "pedido_detalle",
      accion: "create",
      registroId: "det-blocked-1",
      payload: { pedido_id: "ord-blocked-1" },
      version: 1,
      timestamp: "2026-12-18T10:00:01Z",
      intentos: 0,
    });

    const conflicts: SyncConflictInfo[] = [];
    const unsubscribe = syncEngine.onConflicto((c) => conflicts.push(c));

    const result = await syncEngine.sincronizar();
    unsubscribe();

    expect(result.conflictos).toBe(1);
    expect(result.errores).toBe(0);
    expect(await countPending()).toBe(0);
    expect(await getSynced("pedido", "ord-blocked-1")).toBeNull();
    expect(await getSynced("pedido_detalle", "det-blocked-1")).toBeNull();
    expect(conflicts[0]?.mensaje).toMatch(/deuda vencida/i);
  });
});

describe("Phase 2B SQL Migration 0019 Contract", () => {
  it("defines traspasos_cartera, is_my_supervised_client, RLS extensions, transfer RPC, and OVERDUE_BALANCE_BLOCKED trigger", () => {
    const sqlPath = path.join(
      process.cwd(),
      "supabase/migrations/0019_portfolio_transfers_and_overdue_block.sql",
    );
    const sql = fs.readFileSync(sqlPath, "utf8");

    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.traspasos_cartera");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.is_my_supervised_client");
    expect(sql).toContain('CREATE POLICY "pedidos_read_by_role" ON public.pedidos');
    expect(sql).toContain('CREATE POLICY "cobros_read_by_role" ON public.cobros');
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.rpc_transfer_customer_portfolio");
    expect(sql).toContain("OVERDUE_BALANCE_BLOCKED");
    expect(sql).toContain("CREATE TRIGGER trg_00_guard_promoter_overdue_customer");
  });
});
