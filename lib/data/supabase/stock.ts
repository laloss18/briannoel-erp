import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  Devolucion,
  KpiDiario,
  Nomina,
  Recompensa,
  StockVehiculo,
  WarehouseAudit,
} from "@/types";
import { dataCache } from "../cache";
import {
  createArqueoAlmacenInState,
  createDevolucionInState,
  createStockMovimientoInState,
  deleteArqueoAlmacenInState,
  deleteStockMovimientoInState,
  listArqueosAlmacenInState,
  listDevolucionesInState,
  listStockInState,
  updateStockMovimientoInState,
} from "../mock/stock";
import { putSynced } from "../offline/db";
import type {
  CreateWarehouseAuditInput,
  DevolucionInput,
  StockMovimientoInput,
} from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function listReturnsOp(
  host: SupabaseProviderHost,
  pedidoId?: string,
): Promise<Devolucion[]> {
  await host.ensureInitialized();
  return listDevolucionesInState(host, pedidoId);
}

export async function createReturnOp(
  host: SupabaseProviderHost,
  input: DevolucionInput,
): Promise<Devolucion> {
  await host.ensureInitialized();
  const prevStockCount = host.stock.length;
  const prevHistoryCount = host.historial.length;
  const prevFlowCount = host.flujoCaja.length;
  const prevCustomer = host.clientes.find((c) => c.id === input.cliente_id);
  const prevCustomerVersion = prevCustomer?.version ?? 1;
  const prevCustomerWallet = prevCustomer?.saldo_a_favor_usd ?? 0;

  const dev = await createDevolucionInState(host, input);
  await host.persistAndEnqueue("devolucion", "create", dev, input, 1);

  const order = host.pedidos.find((p) => p.id === input.pedido_id);
  if (order) await putSynced("pedido", order.id, order, order.version).catch(() => {});

  const updatedCustomer = host.clientes.find((c) => c.id === input.cliente_id);
  if (updatedCustomer && (updatedCustomer.saldo_a_favor_usd ?? 0) !== prevCustomerWallet) {
    await host.persistAndEnqueue(
      "cliente",
      "update",
      updatedCustomer,
      { saldo_a_favor_usd: updatedCustomer.saldo_a_favor_usd },
      prevCustomerVersion,
    );
  }

  if (host.flujoCaja.length > prevFlowCount) {
    const createdMov = host.flujoCaja[0];
    if (createdMov) {
      await host.persistAndEnqueue("flujo_caja", "create", createdMov, createdMov, 1);
    }
  }

  if (host.stock.length > prevStockCount) {
    const newStock = host.stock.slice(prevStockCount);
    for (const mov of newStock) {
      await host.persistAndEnqueue("stock", "create", mov, mov, 1);
    }
  }

  if (host.historial.length > prevHistoryCount) {
    const newHistory = host.historial.slice(prevHistoryCount);
    for (const entry of newHistory) {
      await host.persistAndEnqueue("pedido_historial", "create", entry, entry, 1);
    }
  }

  return dev;
}

export async function listStockOp(host: SupabaseProviderHost): Promise<StockVehiculo[]> {
  await host.ensureInitialized();
  return listStockInState(host);
}

export async function createStockMovementOp(
  host: SupabaseProviderHost,
  input: StockMovimientoInput,
): Promise<StockVehiculo> {
  await host.ensureInitialized();
  const movement = await createStockMovimientoInState(host, input);
  await host.persistAndEnqueue("stock", "create", movement, input, 1);
  return movement;
}

export async function updateStockMovementOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<Pick<StockVehiculo, "tipo_movimiento" | "cantidad" | "notas">>,
): Promise<StockVehiculo> {
  await host.ensureInitialized();
  const prevVersion = host.stock.find((m) => m.id === id)?.version ?? 1;
  const movement = await updateStockMovimientoInState(host, id, patch);
  await host.persistAndEnqueue("stock", "update", movement, patch, prevVersion);
  return movement;
}

export async function deleteStockMovementOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<void> {
  await host.ensureInitialized();
  const prevVersion = host.stock.find((m) => m.id === id)?.version ?? 1;
  await deleteStockMovimientoInState(host, id);
  const movement = host.stock.find((m) => m.id === id);
  if (movement) {
    await host.persistAndEnqueue(
      "stock",
      "delete",
      movement,
      { deleted_at: movement.deleted_at },
      prevVersion,
    );
  }
}

export async function listWarehouseAuditsOp(
  host: SupabaseProviderHost,
  supervisorId?: string,
): Promise<WarehouseAudit[]> {
  await host.ensureInitialized();
  return listArqueosAlmacenInState(host, supervisorId);
}

export async function createWarehouseAuditOp(
  host: SupabaseProviderHost,
  input: CreateWarehouseAuditInput,
): Promise<WarehouseAudit> {
  await host.ensureInitialized();
  const record = await createArqueoAlmacenInState(host, input);
  await host.persistAndEnqueue("arqueo_almacen", "create", record, record);
  return record;
}

export async function deleteWarehouseAuditOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<void> {
  await host.ensureInitialized();
  await deleteArqueoAlmacenInState(host, id);
  const updated = host.arqueosAlmacen.find((a) => a.id === id);
  if (updated) {
    await host.persistAndEnqueue("arqueo_almacen", "delete", updated, {
      deleted_at: updated.deleted_at,
    });
  }
}

export async function listRewardsOp(host: SupabaseProviderHost): Promise<Recompensa[]> {
  await host.ensureInitialized();
  return dataCache.fetchOr("recompensas", async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return [];
    try {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.from("recompensas").select("*");
      return (data as Recompensa[] | null) ?? [];
    } catch {
      return [];
    }
  });
}

export async function listKpisOp(host: SupabaseProviderHost): Promise<KpiDiario[]> {
  await host.ensureInitialized();
  return dataCache.fetchOr("kpis_diarios", async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return [];
    try {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.from("kpis_diarios").select("*");
      return (data as KpiDiario[] | null) ?? [];
    } catch {
      return [];
    }
  });
}

export async function listLegacyPayrollOp(host: SupabaseProviderHost): Promise<Nomina[]> {
  await host.ensureInitialized();
  return dataCache.fetchOr("nominas_legacy", async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return [];
    try {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.from("nominas").select("*");
      return (data as Nomina[] | null) ?? [];
    } catch {
      return [];
    }
  });
}
