import { getMeta, setMeta } from "@/lib/data/offline/db";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";

export interface ServerKpiSummary {
  desde: string;
  hasta: string;
  generated_at: string;
  pedidos_count: number;
  ventas_usd: number;
  cobros_usd: number;
  cartera_vencida_usd: number;
  clientes_activos: number;
}

export interface KpiSummarySnapshotResult {
  summary: ServerKpiSummary | null;
  fetchedAt: string | null;
  isOfflineSnapshot: boolean;
}

const KPI_SNAPSHOT_META_KEY = "kpi_summary_snapshot";

function buildSnapshotKey(desde: string, hasta: string, zonaId?: string | null): string {
  return `${KPI_SNAPSHOT_META_KEY}:${desde}:${hasta}:${zonaId ?? "all"}`;
}

export async function fetchKpiSummaryWithOfflineFallback(params: {
  desde: string;
  hasta: string;
  zonaId?: string | null;
}): Promise<KpiSummarySnapshotResult> {
  const cacheKey = buildSnapshotKey(params.desde, params.hasta, params.zonaId);
  const readCached = async (): Promise<KpiSummarySnapshotResult> => {
    try {
      const cached = await getMeta<{ summary: ServerKpiSummary; fetchedAt: string }>(cacheKey);
      if (cached?.summary) {
        return {
          summary: cached.summary,
          fetchedAt: cached.fetchedAt,
          isOfflineSnapshot: true,
        };
      }
    } catch {
      // Ignore IndexedDB read failures
    }
    return { summary: null, fetchedAt: null, isOfflineSnapshot: true };
  };

  if (!isSupabaseMode() || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return readCached();
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("rpc_kpi_summary", {
      p_desde: params.desde,
      p_hasta: params.hasta,
      p_zona_id: params.zonaId ?? null,
    });

    if (error || !data) {
      return readCached();
    }

    const summary = data as ServerKpiSummary;
    const fetchedAt = new Date().toISOString();
    try {
      await setMeta(cacheKey, { summary, fetchedAt });
    } catch {
      // Best-effort snapshot persistence
    }

    return {
      summary,
      fetchedAt,
      isOfflineSnapshot: false,
    };
  } catch {
    return readCached();
  }
}
