import { buildAppConfig } from "@/lib/domain/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { fromPostgresRow } from "@/lib/sync/mappers";
import type { Pedido, PedidoHistorial } from "@/types";
import { dataCache } from "../cache";
import {
  cambiarEstadoPedidoInState,
  cerrarPedidoManualInState,
  createPedidoInState,
  deletePedidoInState,
  updatePedidoInState,
} from "../mock/orders";
import type {
  CambioEstadoPedidoInput,
  CerrarPedidoManualInput,
  PedidoInput,
} from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function listOrdersOp(host: SupabaseProviderHost): Promise<Pedido[]> {
  await host.ensureInitialized();
  // In Supabase mode, PostgreSQL triggers are server-authority for totals/mora/debt;
  // avoid running the mock O(N) full-recalculation sweep across 10k+ orders on every view load.
  return dataCache.fetchOr("pedidos", async () =>
    host.pedidos.filter((p) => p.deleted_at === null),
  );
}

export async function createOrderOp(
  host: SupabaseProviderHost,
  input: PedidoInput,
): Promise<Pedido> {
  await host.ensureInitialized();
  const prevCustomer = host.clientes.find((c) => c.id === input.cliente_id);
  const prevCustomerActive = prevCustomer?.activo;
  const prevCustomerVersion = prevCustomer?.version ?? 1;

  const cfg = buildAppConfig(host.configuracion);
  const enrichedInput: PedidoInput = {
    ...input,
    iva_pct: input.iva_pct ?? cfg.ivaPct,
    dias_credito:
      input.dias_credito ??
      (input.tipo_venta === "contado" ? cfg.ventanaContadoDias : cfg.plazoCreditoDefault),
  };

  const order = await createPedidoInState(host, enrichedInput);
  await host.persistAndEnqueue("pedido", "create", order, order, 1);

  if (order.items && order.items.length > 0) {
    for (const item of order.items) {
      await host.persistAndEnqueue("pedido_detalle", "create", item, item, 1);
    }
  }

  const updatedCustomer = host.clientes.find((c) => c.id === order.cliente_id);
  if (updatedCustomer && updatedCustomer.activo !== prevCustomerActive) {
    await host.persistAndEnqueue(
      "cliente",
      "update",
      updatedCustomer,
      { activo: updatedCustomer.activo },
      prevCustomerVersion,
    );
  }

  return order;
}

export async function updateOrderOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<Pedido>,
): Promise<Pedido> {
  await host.ensureInitialized();
  const prevVersion = host.pedidos.find((p) => p.id === id)?.version ?? 1;
  const prevHistoryCount = host.historial.length;

  const order = await updatePedidoInState(host, id, patch);
  await host.persistAndEnqueue("pedido", "update", order, patch, prevVersion);

  if (
    order.items &&
    order.items.length > 0 &&
    (patch.items !== undefined ||
      patch.con_premio !== undefined ||
      patch.precio_unitario_usd !== undefined ||
      patch.cantidad !== undefined)
  ) {
    for (const item of order.items) {
      await host.persistAndEnqueue("pedido_detalle", "update", item, item, 1);
    }
  }

  if (host.historial.length > prevHistoryCount) {
    const newEntries = host.historial.slice(prevHistoryCount);
    for (const entry of newEntries) {
      await host.persistAndEnqueue("pedido_historial", "create", entry, entry, 1);
    }
  }

  return order;
}

export async function changeOrderStatusOp(
  host: SupabaseProviderHost,
  input: CambioEstadoPedidoInput,
): Promise<Pedido> {
  await host.ensureInitialized();
  const prevVersion = host.pedidos.find((p) => p.id === input.pedido_id)?.version ?? 1;
  const prevStockCount = host.stock.length;
  const prevHistoryCount = host.historial.length;

  const order = await cambiarEstadoPedidoInState(host, input);
  await host.persistAndEnqueue("pedido", "update", order, input, prevVersion);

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

  return order;
}

export async function manualCloseOrderOp(
  host: SupabaseProviderHost,
  input: CerrarPedidoManualInput,
): Promise<Pedido> {
  await host.ensureInitialized();
  const prevOrder = host.pedidos.find((p) => p.id === input.pedido_id);
  const prevVersion = prevOrder?.version ?? 1;
  const prevCustomer = prevOrder
    ? host.clientes.find((c) => c.id === prevOrder.cliente_id)
    : undefined;
  const prevCustomerActive = prevCustomer?.activo;
  const prevCustomerVersion = prevCustomer?.version ?? 1;
  const prevHistoryCount = host.historial.length;

  const order = await cerrarPedidoManualInState(host, input);
  await host.persistAndEnqueue("pedido", "update", order, input, prevVersion);

  if (host.historial.length > prevHistoryCount) {
    const newHistory = host.historial.slice(prevHistoryCount);
    for (const entry of newHistory) {
      await host.persistAndEnqueue("pedido_historial", "create", entry, entry, 1);
    }
  }

  const updatedCustomer = host.clientes.find((c) => c.id === order.cliente_id);
  if (updatedCustomer && updatedCustomer.activo !== prevCustomerActive) {
    await host.persistAndEnqueue(
      "cliente",
      "update",
      updatedCustomer,
      { activo: updatedCustomer.activo },
      prevCustomerVersion,
    );
  }

  return order;
}

export async function deleteOrderOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const prevVersion = host.pedidos.find((p) => p.id === id)?.version ?? 1;
  await deletePedidoInState(host, id);
  const order = host.pedidos.find((p) => p.id === id);
  if (order) {
    await host.persistAndEnqueue("pedido", "delete", order, { id }, prevVersion);
  }
}

export async function listOrderHistoryOp(
  host: SupabaseProviderHost,
  pedidoId?: string,
): Promise<PedidoHistorial[]> {
  await host.ensureInitialized();
  if (pedidoId) {
    const local = host.historial.filter((h) => h.pedido_id === pedidoId);
    if (local.length > 0) return local;
    // Lazy-load order history on demand from Supabase (avoids pulling 25k+ rows at startup)
    if (typeof navigator === "undefined" || navigator.onLine) {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("pedidos_historial")
          .select("*")
          .eq("pedido_id", pedidoId)
          .order("created_at", { ascending: true });
        if (!error && data && data.length > 0) {
          const mapped = (data as Record<string, unknown>[]).map((row) =>
            fromPostgresRow<PedidoHistorial>("pedido_historial", row),
          );
          host.historial.push(...mapped);
          return mapped;
        }
      } catch {
        // Offline or network error: return local entries
      }
    }
    return local;
  }
  return [...host.historial];
}
