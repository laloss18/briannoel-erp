import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";

export interface ExportAuditPayload {
  exportType: string;
  format: "csv" | "pdf" | "txt";
  recordCount: number;
  filters?: Record<string, unknown>;
}

/**
 * Records a user-initiated data export into `public.audit_logs` via RPC.
 * Best-effort so offline exports remain functional.
 */
export async function recordExportAudit(payload: ExportAuditPayload): Promise<void> {
  if (!isSupabaseMode()) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;

  try {
    const supabase = createSupabaseBrowserClient();
    await supabase.rpc("rpc_log_export_audit", {
      p_export_type: payload.exportType,
      p_format: payload.format,
      p_record_count: payload.recordCount,
      p_filters: payload.filters ?? {},
    });
  } catch {
    // Non-blocking audit telemetry
  }
}
