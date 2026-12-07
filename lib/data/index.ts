import { isSupabaseMode } from "@/lib/supabase/config";
import type { Role } from "@/types";
import { dataCache } from "./cache";
import { MockDataProvider } from "./mock-provider";
import { IndexedDbDataProvider } from "./offline-provider";
import type { DataProvider } from "./provider";
import { SupabaseOfflineProvider } from "./supabase/provider";

export type { DataProvider } from "./provider";
export type {
  ClienteInput,
  CobroInput,
  DevolucionInput,
  PedidoInput,
  SyncResult,
} from "./provider";
export { SupabaseOfflineProvider } from "./supabase/provider";
export { dataCache } from "./cache";

let provider: DataProvider | null = null;
let warmupRoleKey: string | null = null;

/**
 * Returns the singleton DataProvider instance for the active data mode.
 * Mock providers are gated behind `NEXT_PUBLIC_DATA_MODE !== "supabase"` so
 * production Supabase bundles completely exclude seed datasets.
 */
export function getDataProvider(): DataProvider {
  if (!provider) {
    if (isSupabaseMode()) {
      provider = new SupabaseOfflineProvider();
    } else if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") {
      if (typeof window !== "undefined" && typeof window.indexedDB !== "undefined") {
        provider = new IndexedDbDataProvider();
      } else {
        provider = new MockDataProvider();
      }
    } else {
      provider = new SupabaseOfflineProvider();
    }
  }
  return provider;
}

/**
 * Role-aware background cache warmup so tab navigation responds instantaneously (0ms)
 * without prefetching restricted or irrelevant stores.
 */
export function warmUpDataCache(role?: Role): void {
  if (typeof window === "undefined") return;
  const roleKey = role ?? "default";
  if (
    warmupRoleKey === roleKey &&
    dataCache.get("config") !== null &&
    (role === "almacen" ? dataCache.get("stock") !== null : dataCache.get("pedidos") !== null)
  ) {
    return;
  }
  warmupRoleKey = roleKey;

  const executeWarmup = () => {
    const p = getDataProvider();
    const tasks: Promise<unknown>[] = [
      p.getConfig(),
      p.listProfiles(),
      p.listProductos(),
      p.getTasaActual("USD"),
      p.getTasaActual("EUR"),
    ];

    if (role === "almacen") {
      tasks.push(p.listStock(), p.listPremios(), p.listArqueosAlmacen());
    } else if (role === "promotor") {
      tasks.push(p.listPedidos(), p.listClientes(), p.listZonas(), p.listEstados(), p.listMunicipios());
    } else if (role === "cobrador") {
      tasks.push(p.listPedidos(), p.listClientes(), p.listCobros(), p.listZonas());
    } else {
      tasks.push(
        p.listPedidos(),
        p.listClientes(),
        p.listCobros(),
        p.listZonas(),
        p.listEstados(),
        p.listMunicipios(),
        p.listStock(),
      );
    }

    void Promise.allSettled(tasks);
  };

  if ("requestIdleCallback" in window) {
    (
      window as Window & {
        requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback(executeWarmup, { timeout: 600 });
  } else {
    setTimeout(executeWarmup, 80);
  }
}
