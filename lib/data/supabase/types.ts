import type { MutationAction, MutationEntity } from "@/lib/data/offline/types";
import type { MockStateContext } from "@/lib/data/mock/state";
import type {
  Configuracion,
  Estado,
  Municipio,
  TasaCambio,
} from "@/types";

/**
 * Internal host contract shared by modular Supabase provider domain handlers.
 * Extends MockStateContext so pure state reducers operate directly on hydrated IndexedDB state.
 */
export interface SupabaseProviderHost extends MockStateContext {
  estados: Estado[];
  municipios: Municipio[];
  tasas: TasaCambio[];
  configuracion: Configuracion[];
  ensureInitialized(): Promise<void>;
  persistAndEnqueue<T extends { id: string; version?: number }>(
    entity: MutationEntity,
    action: MutationAction,
    record: T,
    payload: unknown,
    authoritativeVersion?: number,
  ): Promise<void>;
  syncRuntimeConfigAndRates(): void;
}
