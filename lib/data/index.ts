import { MockDataProvider } from "./mock-provider";
import type { DataProvider } from "./provider";

export type { DataProvider } from "./provider";
export type {
  ClienteInput,
  CobroInput,
  DevolucionInput,
  PedidoInput,
  SyncResult,
} from "./provider";
export { MockDataProvider, saldoDe } from "./mock-provider";
export { dataCache } from "./cache";

let provider: DataProvider | null = null;

export function getDataProvider(): DataProvider {
  if (!provider) {
    provider = new MockDataProvider();
  }
  return provider;
}
