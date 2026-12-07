"use client";

import {
  ClipboardCheck,
  Download,
  FileText,
  History,
  Package,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { WarehouseAuditExportPayload } from "@/lib/domain/warehouse-audit-export";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";
import {
  GIFT_RECIPIENT_LABELS,
  TIPO_MOVIMIENTO_STOCK_LABELS,
  TIPO_MOVIMIENTO_STOCK_TONE,
} from "@/lib/utils/labels";
import type { Profile, VehicleStock, WarehouseAudit } from "@/types";

function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export interface WarehouseAuditHistoryProps {
  user: Profile;
  auditMovements: VehicleStock[];
  filteredAudits: WarehouseAudit[];
  profilesMap: Map<string, string>;
  buildSavedAuditExportPayload: (audit: WarehouseAudit) => WarehouseAuditExportPayload;
  onExportPdf: (payload: WarehouseAuditExportPayload) => void;
  onExportCsv: (payload: WarehouseAuditExportPayload) => void;
  onDeleteAudit?: (id: string) => Promise<void>;
}

/**
 * Displays period stock audit movements and historical reconciliation records
 * with per-record CSV/PDF export and owner-only soft-delete controls.
 */
export function WarehouseAuditHistory({
  user,
  auditMovements,
  filteredAudits,
  profilesMap,
  buildSavedAuditExportPayload,
  onExportPdf,
  onExportCsv,
  onDeleteAudit,
}: WarehouseAuditHistoryProps) {
  return (
    <>
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
          Movimientos de arqueo ({auditMovements.length})
        </h2>
        {auditMovements.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Sin movimientos en este período"
            description="No hay cargas, descargas, devoluciones, cortesías ni premios en el rango seleccionado."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {auditMovements.slice(0, 20).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-muted/30 px-3 py-2.5"
              >
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={TIPO_MOVIMIENTO_STOCK_TONE[m.tipo_movimiento]} size="sm">
                      {TIPO_MOVIMIENTO_STOCK_LABELS[m.tipo_movimiento]}
                    </Badge>
                    {m.premio_id ? (
                      <Badge tone="warning" size="sm">
                        Premio: {m.producto}
                      </Badge>
                    ) : null}
                    {m.tipo_movimiento === "regalo" && m.destinatario_tipo ? (
                      <Badge tone="neutral" size="sm">
                        {GIFT_RECIPIENT_LABELS[m.destinatario_tipo]}
                      </Badge>
                    ) : null}
                    <span className="text-xs font-semibold text-foreground truncate">
                      {profilesMap.get(m.supervisor_id) ?? "Supervisor"}
                    </span>
                    <span className="text-xs text-muted font-mono tabular-nums">
                      {formatDate(m.created_at)}
                    </span>
                  </div>
                  {m.notas ? <p className="text-xs text-muted truncate mt-1">{m.notas}</p> : null}
                </div>
                <span
                  className={cn(
                    "text-sm font-extrabold font-mono tabular-nums shrink-0",
                    m.cantidad >= 0 ? "text-success" : "text-danger",
                  )}
                >
                  {formatSigned(m.cantidad)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" aria-hidden />
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            Historial de actas de arqueo ({filteredAudits.length})
          </h2>
        </div>

        {filteredAudits.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="Aún no hay actas de arqueo"
            description="Guarda un arqueo arriba para mantener un historial auditable por supervisor y período."
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredAudits.map((audit) => {
              const supName = profilesMap.get(audit.supervisor_id) ?? "Supervisor";
              const prizeDiff = audit.premios_detalle.reduce((sum, p) => sum + p.diferencia, 0);
              return (
                <div
                  key={audit.id}
                  className="rounded-2xl border border-border/70 bg-surface-muted/30 p-3.5 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        tone={audit.estado === "cuadrado" ? "success" : "danger"}
                        size="sm"
                      >
                        {audit.estado === "cuadrado" ? "Cuadrado" : "Con diferencia"}
                      </Badge>
                      <span className="text-sm font-bold text-foreground">{supName}</span>
                      <span className="text-xs text-muted font-mono tabular-nums">
                        {audit.fecha_inicio === audit.fecha_fin
                          ? formatDate(audit.fecha_inicio)
                          : `${formatDate(audit.fecha_inicio)} — ${formatDate(audit.fecha_fin)}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onExportPdf(buildSavedAuditExportPayload(audit))}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden />
                        PDF
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onExportCsv(buildSavedAuditExportPayload(audit))}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                        CSV
                      </Button>
                      {user.role === "owner" && onDeleteAudit ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label="Eliminar acta de arqueo"
                          onClick={() => void onDeleteAudit(audit.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      Teórico:{" "}
                      <strong className="text-foreground">{audit.stock_teorico_final}</strong>
                    </span>
                    <span>
                      Físico:{" "}
                      <strong className="text-foreground">{audit.unidades_fisicas_cierre}</strong>
                    </span>
                    <span>
                      Dif. cierre:{" "}
                      <strong
                        className={cn(
                          audit.diferencia_cierre < 0
                            ? "text-danger"
                            : audit.diferencia_cierre > 0
                              ? "text-warning"
                              : "text-success",
                        )}
                      >
                        {formatSigned(audit.diferencia_cierre)}
                      </strong>
                    </span>
                    {audit.unidades_deterioradas > 0 ? (
                      <span>
                        Deterioro:{" "}
                        <strong className="text-warning">{audit.unidades_deterioradas}</strong>
                      </span>
                    ) : null}
                    {audit.premios_detalle.length > 0 ? (
                      <span>
                        Dif. premios:{" "}
                        <strong className={prizeDiff === 0 ? "text-success" : "text-danger"}>
                          {formatSigned(prizeDiff)}
                        </strong>
                      </span>
                    ) : null}
                    {audit.referencia_externa ? (
                      <span>
                        Ref: <strong className="text-foreground">{audit.referencia_externa}</strong>
                      </span>
                    ) : null}
                  </div>
                  {audit.notas ? <p className="text-xs text-muted">{audit.notas}</p> : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}
