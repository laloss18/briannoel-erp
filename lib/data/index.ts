import { MockDataProvider } from "./mock-provider";
import { IndexedDbDataProvider } from "./offline-provider";
import { dataCache } from "./cache";
import type { DataProvider } from "./provider";

export type { DataProvider } from "./provider";
export type {
  ClienteInput,
  CobroInput,
  DevolucionInput,
  PedidoInput,
  SyncResult,
} from "./provider";
export { MockDataProvider } from "./mock-provider";
export { IndexedDbDataProvider } from "./offline-provider";
export { dataCache } from "./cache";

let provider: DataProvider | null = null;
let warmupTriggered = false;

export function getDataProvider(): DataProvider {
  if (!provider) {
    if (typeof window !== "undefined" && typeof window.indexedDB !== "undefined") {
      provider = new IndexedDbDataProvider();
    } else {
      provider = new MockDataProvider();
    }
  }
  return provider;
}

/**
 * Precalienta los almacenes principales en segundo plano para que la navegación
 * entre pestañas (Pedidos, Cobros, Clientes, KPIs, Stock) sea instantánea (0ms).
 */
export function warmUpDataCache(): void {
  if (typeof window === "undefined") return;
  if (
    warmupTriggered &&
    dataCache.get("pedidos") !== null &&
    dataCache.get("clientes") !== null &&
    dataCache.get("cobros") !== null
  ) {
    return;
  }
  warmupTriggered = true;

  const ejecutar = () => {
    const p = getDataProvider();
    void Promise.allSettled([
      p.listPedidos(),
      p.listClientes(),
      p.listCobros(),
      p.listZonas(),
      p.listEstados(),
      p.listMunicipios(),
      p.listProfiles(),
      p.listStock(),
      p.getConfig(),
    ]);
  };

  if ("requestIdleCallback" in window) {
    (
      window as Window & {
        requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback(ejecutar, { timeout: 600 });
  } else {
    setTimeout(ejecutar, 80);
  }
}
