"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  FileText,
  Gift,
  Package,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { Field } from "@/components/ui/field";
import { FilterDateInput } from "@/components/ui/filter-drawer";
import { Input, Textarea } from "@/components/ui/input";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { Spinner } from "@/components/ui/spinner";
import { StatusBanner } from "@/components/ui/status-banner";
import { WarehouseAuditHistory } from "@/components/stock/warehouse-audit-history";
import { recordExportAudit } from "@/lib/security/export-audit";
import type { CreateWarehouseAuditInput } from "@/lib/data/provider";
import {
  computeSupervisorPeriodLedger,
  computeSupervisorPrizeRedemptionsInRange,
  evaluateWarehouseAudit,
} from "@/lib/domain/warehouse-audit";
import {
  buildWarehouseAuditCsv,
  buildWarehouseAuditPdfHtml,
  downloadWarehouseAuditCsv,
  openWarehouseAuditPrintWindow,
  type WarehouseAuditExportPayload,
} from "@/lib/domain/warehouse-audit-export";
import { cn } from "@/lib/utils/cn";
import { getTodayIso, subtractDays } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import {
  WAREHOUSE_AUDIT_REASON_LABELS,
} from "@/lib/utils/labels";
import type {
  Prize,
  PrizeRedemption,
  Profile,
  VehicleStock,
  WarehouseAudit,
  WarehouseAuditDiscrepancyReason,
} from "@/types";

type PeriodPreset = "hoy" | "ayer" | "7d" | "mes" | "custom";

interface PrizeDraftRow {
  premio_id: string;
  premio_nombre: string;
  canjeado_sistema: number;
  despachado_almacen: string;
  retornado_fisico: string;
}

export interface WarehouseAuditPanelProps {
  user: Profile;
  supervisors: Profile[];
  profiles: Profile[];
  movements: VehicleStock[];
  prizes: Prize[];
  prizeRedemptions: PrizeRedemption[];
  audits: WarehouseAudit[];
  onCreateAudit: (input: CreateWarehouseAuditInput) => Promise<WarehouseAudit>;
  onDeleteAudit?: (id: string) => Promise<void>;
  onQuickCreatePrize?: (nombre: string) => Promise<Prize>;
}

const REASON_OPTIONS: { id: WarehouseAuditDiscrepancyReason; label: string }[] = (
  Object.keys(WAREHOUSE_AUDIT_REASON_LABELS) as WarehouseAuditDiscrepancyReason[]
).map((key) => ({
  id: key,
  label: WAREHOUSE_AUDIT_REASON_LABELS[key],
}));

function getMonthStartIso(todayIso: string): string {
  return `${todayIso.slice(0, 7)}-01`;
}

function parseIntSafe(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatSigned(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function WarehouseAuditPanel({
  user,
  supervisors,
  profiles,
  movements,
  prizes,
  prizeRedemptions,
  audits,
  onCreateAudit,
  onDeleteAudit,
  onQuickCreatePrize,
}: WarehouseAuditPanelProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [selectedSupervisorId, setSelectedSupervisorId] = useState<string>(
    () => supervisors[0]?.id ?? "todos",
  );
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("hoy");
  const [startDate, setStartDate] = useState<string>(todayIso);
  const [endDate, setEndDate] = useState<string>(todayIso);

  const [activePopover, setActivePopover] = useState<
    "supervisor" | "reason" | "add_prize" | null
  >(null);
  const [popoverSearch, setPopoverSearch] = useState("");
  const supervisorRef = useRef<HTMLDivElement>(null);
  const reasonRef = useRef<HTMLDivElement>(null);
  const addPrizeRef = useRef<HTMLDivElement>(null);

  const [referenciaExterna, setReferenciaExterna] = useState("");
  const [unidadesDespachadasOverride, setUnidadesDespachadasOverride] = useState<string | null>(
    null,
  );
  const [unidadesFisicasOverride, setUnidadesFisicasOverride] = useState<string | null>(null);
  const [unidadesDeterioradas, setUnidadesDeterioradas] = useState("0");
  const [motivoDiferencia, setMotivoDiferencia] =
    useState<WarehouseAuditDiscrepancyReason>("cuadrado");
  const [notas, setNotas] = useState("");
  const [prizeOverrides, setPrizeOverrides] = useState<
    Record<string, { despachado_almacen?: string; retornado_fisico?: string }>
  >({});
  const [addedPrizes, setAddedPrizes] = useState<{ premio_id: string; premio_nombre: string }[]>(
    [],
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; message: string } | null>(
    null,
  );

  function resetAuditDraft() {
    setUnidadesDespachadasOverride(null);
    setUnidadesFisicasOverride(null);
    setUnidadesDeterioradas("0");
    setMotivoDiferencia("cuadrado");
    setPrizeOverrides({});
    setAddedPrizes([]);
  }

  useEffect(() => {
    if (!activePopover) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        activePopover === "supervisor" &&
        supervisorRef.current &&
        !supervisorRef.current.contains(target)
      ) {
        setActivePopover(null);
      }
      if (activePopover === "reason" && reasonRef.current && !reasonRef.current.contains(target)) {
        setActivePopover(null);
      }
      if (
        activePopover === "add_prize" &&
        addPrizeRef.current &&
        !addPrizeRef.current.contains(target)
      ) {
        setActivePopover(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePopover(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activePopover]);

  const profilesMap = useMemo(() => new Map(profiles.map((p) => [p.id, p.name])), [profiles]);

  const supervisorOptions = useMemo(
    () => [
      { id: "todos", label: "Todos los supervisores" },
      ...supervisors.map((s) => ({ id: s.id, label: s.name })),
    ],
    [supervisors],
  );

  const selectedSupervisorName =
    selectedSupervisorId === "todos"
      ? "Todos los supervisores"
      : (supervisors.find((s) => s.id === selectedSupervisorId)?.name ?? "Supervisor");

  const ledger = useMemo(
    () => computeSupervisorPeriodLedger(movements, selectedSupervisorId, startDate, endDate),
    [movements, selectedSupervisorId, startDate, endDate],
  );

  const systemPrizes = useMemo(
    () =>
      computeSupervisorPrizeRedemptionsInRange(
        prizeRedemptions,
        prizes,
        selectedSupervisorId,
        startDate,
        endDate,
      ),
    [prizeRedemptions, prizes, selectedSupervisorId, startDate, endDate],
  );

  const unidadesDespachadas = unidadesDespachadasOverride ?? String(ledger.cargas);
  const unidadesFisicasCierre = unidadesFisicasOverride ?? String(ledger.stockTeoricoFinal);

  const prizeRows = useMemo<PrizeDraftRow[]>(() => {
    const map = new Map<string, PrizeDraftRow>();
    for (const p of systemPrizes) {
      const veh = ledger.vehiclePrizesById[p.premio_id];
      const ov = prizeOverrides[p.premio_id];
      map.set(p.premio_id, {
        premio_id: p.premio_id,
        premio_nombre: p.premio_nombre,
        canjeado_sistema: p.canjeado_sistema,
        despachado_almacen: ov?.despachado_almacen ?? String(veh?.cargado ?? p.canjeado_sistema),
        retornado_fisico: ov?.retornado_fisico ?? String(veh?.descargado ?? 0),
      });
    }
    for (const veh of Object.values(ledger.vehiclePrizesById)) {
      if (map.has(veh.premio_id)) continue;
      const ov = prizeOverrides[veh.premio_id];
      map.set(veh.premio_id, {
        premio_id: veh.premio_id,
        premio_nombre: veh.premio_nombre,
        canjeado_sistema: 0,
        despachado_almacen: ov?.despachado_almacen ?? String(veh.cargado),
        retornado_fisico: ov?.retornado_fisico ?? String(veh.descargado),
      });
    }
    for (const extra of addedPrizes) {
      if (map.has(extra.premio_id)) continue;
      const ov = prizeOverrides[extra.premio_id];
      map.set(extra.premio_id, {
        premio_id: extra.premio_id,
        premio_nombre: extra.premio_nombre,
        canjeado_sistema: 0,
        despachado_almacen: ov?.despachado_almacen ?? "0",
        retornado_fisico: ov?.retornado_fisico ?? "0",
      });
    }
    return [...map.values()];
  }, [systemPrizes, ledger.vehiclePrizesById, addedPrizes, prizeOverrides]);

  const evaluation = useMemo(
    () =>
      evaluateWarehouseAudit({
        ledger,
        unidadesDespachadasAlmacen: parseIntSafe(unidadesDespachadas),
        unidadesFisicasCierre: parseIntSafe(unidadesFisicasCierre),
        unidadesDeterioradas: Math.max(0, parseIntSafe(unidadesDeterioradas)),
        premios: prizeRows.map((row) => ({
          premio_id: row.premio_id,
          premio_nombre: row.premio_nombre,
          despachado_almacen: Math.max(0, parseIntSafe(row.despachado_almacen)),
          canjeado_sistema: row.canjeado_sistema,
          retornado_fisico: Math.max(0, parseIntSafe(row.retornado_fisico)),
        })),
      }),
    [ledger, unidadesDespachadas, unidadesFisicasCierre, unidadesDeterioradas, prizeRows],
  );

  const availablePrizesToAdd = useMemo(() => {
    const existingIds = new Set(prizeRows.map((r) => r.premio_id));
    return prizes
      .filter((p) => p.activo && p.deleted_at === null && !existingIds.has(p.id))
      .map((p) => ({ id: p.id, label: p.nombre }));
  }, [prizes, prizeRows]);

  const filteredAudits = useMemo(() => {
    if (selectedSupervisorId === "todos") return audits;
    return audits.filter((a) => a.supervisor_id === selectedSupervisorId);
  }, [audits, selectedSupervisorId]);

  function applyPreset(preset: PeriodPreset) {
    setPeriodPreset(preset);
    resetAuditDraft();
    if (preset === "hoy") {
      setStartDate(todayIso);
      setEndDate(todayIso);
    } else if (preset === "ayer") {
      const yesterday = subtractDays(todayIso, 1);
      setStartDate(yesterday);
      setEndDate(yesterday);
    } else if (preset === "7d") {
      setStartDate(subtractDays(todayIso, 6));
      setEndDate(todayIso);
    } else if (preset === "mes") {
      setStartDate(getMonthStartIso(todayIso));
      setEndDate(todayIso);
    }
  }

  function buildCurrentExportPayload(): WarehouseAuditExportPayload {
    return {
      supervisorNombre: selectedSupervisorName,
      auditorNombre: user.name,
      fechaInicio: startDate,
      fechaFin: endDate,
      referenciaExterna: referenciaExterna.trim() || null,
      ledger,
      unidadesDespachadasAlmacen: parseIntSafe(unidadesDespachadas),
      unidadesFisicasCierre: parseIntSafe(unidadesFisicasCierre),
      unidadesDeterioradas: Math.max(0, parseIntSafe(unidadesDeterioradas)),
      diferenciaCarga: evaluation.diferenciaCarga,
      diferenciaCierre: evaluation.diferenciaCierre,
      premiosDetalle: evaluation.premiosDetalle,
      estado: evaluation.estado,
      motivoDiferencia,
      notas: notas.trim() || null,
      profilesMap,
    };
  }

  function buildSavedAuditExportPayload(audit: WarehouseAudit): WarehouseAuditExportPayload {
    const auditLedger = computeSupervisorPeriodLedger(
      movements,
      audit.supervisor_id,
      audit.fecha_inicio,
      audit.fecha_fin,
    );
    return {
      supervisorNombre: profilesMap.get(audit.supervisor_id) ?? "Supervisor",
      auditorNombre: profilesMap.get(audit.registrado_por) ?? user.name,
      fechaInicio: audit.fecha_inicio,
      fechaFin: audit.fecha_fin,
      referenciaExterna: audit.referencia_externa,
      ledger: {
        stockInicial: audit.stock_inicial_sistema,
        cargas: audit.cargas_sistema,
        entregas: audit.entregas_sistema,
        devoluciones: audit.devoluciones_sistema,
        transferenciasNeto: audit.transferencias_neto_sistema,
        descargas: audit.descargas_sistema,
        regalos: audit.regalos_sistema ?? auditLedger.regalos,
        ajustesNeto: audit.ajustes_neto_sistema,
        stockTeoricoFinal: audit.stock_teorico_final,
        periodMovements: auditLedger.periodMovements,
        auditMovements: auditLedger.auditMovements,
        vehiclePrizesById: auditLedger.vehiclePrizesById,
      },
      unidadesDespachadasAlmacen: audit.unidades_despachadas_almacen,
      unidadesFisicasCierre: audit.unidades_fisicas_cierre,
      unidadesDeterioradas: audit.unidades_deterioradas,
      diferenciaCarga: audit.diferencia_carga,
      diferenciaCierre: audit.diferencia_cierre,
      premiosDetalle: audit.premios_detalle,
      estado: audit.estado,
      motivoDiferencia: audit.motivo_diferencia,
      notas: audit.notas,
      profilesMap,
    };
  }

  function handleExportPdf(payload: WarehouseAuditExportPayload) {
    void recordExportAudit({
      exportType: "arqueo_almacen",
      format: "pdf",
      recordCount: payload.premiosDetalle.length,
      filters: {
        fechaInicio: payload.fechaInicio,
        fechaFin: payload.fechaFin,
        supervisorNombre: payload.supervisorNombre,
      },
    });
    const html = buildWarehouseAuditPdfHtml(payload);
    const opened = openWarehouseAuditPrintWindow(html);
    if (!opened) {
      setFeedback({
        tone: "danger",
        message: "No se pudo abrir la vista de impresión del PDF en este navegador.",
      });
    }
  }

  function handleExportCsv(payload: WarehouseAuditExportPayload) {
    void recordExportAudit({
      exportType: "arqueo_almacen",
      format: "csv",
      recordCount: payload.premiosDetalle.length,
      filters: {
        fechaInicio: payload.fechaInicio,
        fechaFin: payload.fechaFin,
        supervisorNombre: payload.supervisorNombre,
      },
    });
    const csv = buildWarehouseAuditCsv(payload);
    const slug = payload.supervisorNombre
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    downloadWarehouseAuditCsv(
      csv,
      `arqueo-almacen-${slug || "general"}-${payload.fechaInicio}_${payload.fechaFin}.csv`,
    );
  }

  async function handleSaveAudit() {
    if (selectedSupervisorId === "todos") {
      setFeedback({
        tone: "danger",
        message: "Selecciona un supervisor específico para guardar un acta de arqueo.",
      });
      return;
    }
    if (endDate < startDate) {
      setFeedback({
        tone: "danger",
        message: "La fecha final debe ser igual o posterior a la fecha inicial.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await onCreateAudit({
        supervisor_id: selectedSupervisorId,
        fecha_inicio: startDate,
        fecha_fin: endDate,
        referencia_externa: referenciaExterna.trim() || null,
        stock_inicial_sistema: ledger.stockInicial,
        cargas_sistema: ledger.cargas,
        entregas_sistema: ledger.entregas,
        devoluciones_sistema: ledger.devoluciones,
        transferencias_neto_sistema: ledger.transferenciasNeto,
        descargas_sistema: ledger.descargas,
        regalos_sistema: ledger.regalos,
        ajustes_neto_sistema: ledger.ajustesNeto,
        stock_teorico_final: ledger.stockTeoricoFinal,
        unidades_despachadas_almacen: parseIntSafe(unidadesDespachadas),
        unidades_fisicas_cierre: parseIntSafe(unidadesFisicasCierre),
        unidades_deterioradas: Math.max(0, parseIntSafe(unidadesDeterioradas)),
        diferencia_carga: evaluation.diferenciaCarga,
        diferencia_cierre: evaluation.diferenciaCierre,
        premios_detalle: evaluation.premiosDetalle,
        estado: evaluation.estado,
        motivo_diferencia: motivoDiferencia,
        notas: notas.trim() || null,
        registrado_por: user.id,
      });
      setReferenciaExterna("");
      setNotas("");
      setFeedback({
        tone: "success",
        message: "Acta de arqueo guardada correctamente en el historial.",
      });
    } catch (err) {
      setFeedback({
        tone: "danger",
        message: err instanceof Error ? err.message : "No se pudo guardar el arqueo.",
      });
    } finally {
      setSaving(false);
    }
  }

  const totalPrizesRedeemed = systemPrizes.reduce((sum, p) => sum + p.canjeado_sistema, 0);
  const totalPrizesLoaded = Object.values(ledger.vehiclePrizesById).reduce(
    (sum, p) => sum + p.cargado,
    0,
  );

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Audit query filters (Supervisor + Period + Quick Export) */}
      <Card className="flex flex-col gap-4 p-4 sm:p-5 overflow-visible">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Consulta y filtros de almacén
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Filtra por supervisor y día/período para cotejar salidas externas y exportar el reporte.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleExportCsv(buildCurrentExportPayload())}
            >
              <Download className="h-4 w-4" aria-hidden />
              CSV
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleExportPdf(buildCurrentExportPayload())}
            >
              <FileText className="h-4 w-4" aria-hidden />
              PDF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div ref={supervisorRef} className="relative min-w-0">
            <CompactFieldRow
              label="Supervisor"
              icon={<User className="h-4 w-4 text-primary" />}
              onClick={() => {
                setPopoverSearch("");
                setActivePopover((prev) => (prev === "supervisor" ? null : "supervisor"));
              }}
            >
              <button
                type="button"
                aria-label="Seleccionar supervisor para arqueo"
                aria-haspopup="listbox"
                aria-expanded={activePopover === "supervisor"}
                onClick={(e) => {
                  e.stopPropagation();
                  setPopoverSearch("");
                  setActivePopover((prev) => (prev === "supervisor" ? null : "supervisor"));
                }}
                className="inline-flex h-8 items-center justify-end gap-1.5 text-xs font-semibold text-foreground min-w-0 max-w-full cursor-pointer"
              >
                <span className="truncate">{selectedSupervisorName}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                    activePopover === "supervisor" && "rotate-180 text-primary",
                  )}
                  aria-hidden="true"
                />
              </button>
            </CompactFieldRow>

            {activePopover === "supervisor" ? (
              <SearchableListPopover
                title="Seleccionar supervisor"
                closeAriaLabel="Cerrar selector de supervisor"
                listboxAriaLabel="Lista de supervisores"
                searchPlaceholder="Buscar supervisor…"
                searchAriaLabel="Buscar supervisor"
                searchValue={popoverSearch}
                onSearchChange={setPopoverSearch}
                options={supervisorOptions}
                selectedId={selectedSupervisorId}
                emptyLabel="No se encontraron supervisores"
                onSelect={(id) => {
                  setSelectedSupervisorId(id);
                  resetAuditDraft();
                  setActivePopover(null);
                }}
                onClose={() => setActivePopover(null)}
                className="left-0 right-0 sm:w-full"
              />
            ) : null}
          </div>

          <div className="flex items-center">
            <CapsuleToggle<PeriodPreset>
              size="xs"
              fullWidth
              ariaLabel="Período de consulta"
              value={periodPreset}
              onChange={applyPreset}
              className="w-full rounded-xl bg-surface-muted/80 p-1 min-h-0 [&>button]:rounded-lg [&>button]:min-h-[34px] [&>button]:h-8.5 [&>button]:py-0 [&>button]:px-2 [&>button]:text-xs"
              options={[
                { value: "hoy", label: "Hoy" },
                { value: "ayer", label: "Ayer" },
                { value: "7d", label: "7 días" },
                { value: "mes", label: "Mes" },
                { value: "custom", label: "Rango" },
              ]}
            />
          </div>
        </div>

        {periodPreset === "custom" ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <FilterDateInput
              id="arqueo-desde"
              label="Desde"
              value={startDate}
              onChange={(iso) => {
                if (!iso) return;
                setStartDate(iso);
                resetAuditDraft();
              }}
              alignPopover="left"
            />
            <FilterDateInput
              id="arqueo-hasta"
              label="Hasta"
              value={endDate}
              onChange={(iso) => {
                if (!iso) return;
                setEndDate(iso);
                resetAuditDraft();
              }}
              alignPopover="right"
            />
          </div>
        ) : (
          <p className="text-xs text-muted flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Período activo:{" "}
            <strong className="text-foreground font-mono tabular-nums">
              {startDate === endDate
                ? formatDate(startDate)
                : `${formatDate(startDate)} — ${formatDate(endDate)}`}
            </strong>
          </p>
        )}

        {/* Summary of the 6 core audit pillars (including delivered order units) */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 pt-1">
          {[
            { label: "Carga", value: `+${ledger.cargas}` },
            { label: "Entregadas", value: `-${ledger.entregas}`, sub: "a clientes" },
            { label: "Descarga", value: `-${ledger.descargas}` },
            { label: "Devoluciones", value: `+${ledger.devoluciones}` },
            { label: "Regaladas", value: `-${ledger.regalos}` },
            {
              label: "Premios",
              value: `${totalPrizesLoaded} / ${totalPrizesRedeemed}`,
              sub: "carg. / canj.",
              highlight: true,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cn(
                "rounded-xl border px-3 py-2.5 flex flex-col gap-0.5",
                stat.highlight
                  ? "border-primary/40 bg-primary-soft/40"
                  : "border-border/60 bg-surface-muted/40",
              )}
            >
              <span className="text-xs font-medium text-muted truncate">{stat.label}</span>
              <span className="text-lg font-bold font-mono tabular-nums text-foreground">
                {stat.value}
              </span>
              {"sub" in stat && stat.sub ? (
                <span className="text-xs text-muted">{stat.sub}</span>
              ) : null}
            </div>
          ))}
        </div>
      </Card>

      {feedback ? (
        <StatusBanner
          tone={feedback.tone}
          icon={feedback.tone === "success" ? CheckCircle2 : AlertTriangle}
        >
          {feedback.message}
        </StatusBanner>
      ) : null}

      {/* 2. External warehouse reconciliation (Audit) */}
      <Card className="flex flex-col gap-4 p-4 sm:p-5 overflow-visible">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden />
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Cotejo externo de almacén (Arqueo)
            </h2>
          </div>
          <Badge tone={evaluation.estado === "cuadrado" ? "success" : "danger"} size="sm">
            {evaluation.estado === "cuadrado" ? "Cuadrado" : "Con diferencia"}
          </Badge>
        </div>

        {selectedSupervisorId === "todos" ? (
          <StatusBanner tone="info" icon={User}>
            Estás viendo el consolidado de todos los supervisores. Puedes exportar el reporte en PDF
            o CSV, o elegir un supervisor específico arriba para registrar un acta de arqueo.
          </StatusBanner>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label="N° Guía / Nota de salida externa (opcional)"
                htmlFor="arqueo-referencia"
              >
                <Input
                  id="arqueo-referencia"
                  value={referenciaExterna}
                  onChange={(e) => setReferenciaExterna(e.target.value)}
                  placeholder="Ej: GUIA-ALM-0245"
                />
              </Field>

              <div ref={reasonRef} className="relative min-w-0 flex flex-col justify-end">
                <span className="text-xs font-semibold text-foreground mb-1.5">
                  Clasificación del arqueo
                </span>
                <CompactFieldRow
                  label="Motivo"
                  onClick={() => {
                    setPopoverSearch("");
                    setActivePopover((prev) => (prev === "reason" ? null : "reason"));
                  }}
                >
                  <button
                    type="button"
                    aria-label="Clasificación del arqueo"
                    aria-haspopup="listbox"
                    aria-expanded={activePopover === "reason"}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPopoverSearch("");
                      setActivePopover((prev) => (prev === "reason" ? null : "reason"));
                    }}
                    className="inline-flex h-8 items-center justify-end gap-1.5 text-xs font-semibold text-foreground min-w-0 max-w-full cursor-pointer"
                  >
                    <span className="truncate">
                      {WAREHOUSE_AUDIT_REASON_LABELS[motivoDiferencia]}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        activePopover === "reason" && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </CompactFieldRow>

                {activePopover === "reason" ? (
                  <SearchableListPopover
                    title="Clasificación del arqueo"
                    closeAriaLabel="Cerrar selector de motivo"
                    listboxAriaLabel="Lista de motivos"
                    searchPlaceholder="Buscar motivo…"
                    searchAriaLabel="Buscar motivo"
                    searchValue={popoverSearch}
                    onSearchChange={setPopoverSearch}
                    options={REASON_OPTIONS}
                    selectedId={motivoDiferencia}
                    emptyLabel="Sin coincidencias"
                    onSelect={(id) => {
                      setMotivoDiferencia(id as WarehouseAuditDiscrepancyReason);
                      setActivePopover(null);
                    }}
                    onClose={() => setActivePopover(null)}
                    className="left-0 right-0 sm:w-full"
                  />
                ) : null}
              </div>
            </div>

            {/* Units block */}
            <div className="rounded-2xl border border-border/70 bg-surface-muted/30 p-3.5 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                <Package className="h-3.5 w-3.5 text-primary" aria-hidden />
                Unidades de producto
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field
                  label="Despachado almacén (externo)"
                  htmlFor="arqueo-despachado"
                  hint={`Cargas en ERP: ${ledger.cargas} · Dif: ${formatSigned(evaluation.diferenciaCarga)}`}
                >
                  <Input
                    id="arqueo-despachado"
                    inputMode="numeric"
                    value={unidadesDespachadas}
                    onChange={(e) => setUnidadesDespachadasOverride(e.target.value)}
                  />
                </Field>
                <Field
                  label="Conteo físico / retorno cierre"
                  htmlFor="arqueo-fisico"
                  hint={`Teórico ERP: ${ledger.stockTeoricoFinal} · Dif: ${formatSigned(evaluation.diferenciaCierre)}`}
                >
                  <Input
                    id="arqueo-fisico"
                    inputMode="numeric"
                    value={unidadesFisicasCierre}
                    onChange={(e) => setUnidadesFisicasOverride(e.target.value)}
                  />
                </Field>
                <Field
                  label="Unidades deterioradas / merma"
                  htmlFor="arqueo-deterioradas"
                  hint="Separa deterioro de faltante"
                >
                  <Input
                    id="arqueo-deterioradas"
                    inputMode="numeric"
                    value={unidadesDeterioradas}
                    onChange={(e) => setUnidadesDeterioradas(e.target.value)}
                  />
                </Field>
              </div>
            </div>

            {/* Prizes by type block */}
            <div className="rounded-2xl border border-border/70 bg-surface-muted/30 p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                  <Gift className="h-3.5 w-3.5 text-warning" aria-hidden />
                  Premios por tipo ({prizeRows.length})
                </div>

                {availablePrizesToAdd.length > 0 || Boolean(onQuickCreatePrize) ? (
                  <div ref={addPrizeRef} className="relative">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setPopoverSearch("");
                        setActivePopover((prev) => (prev === "add_prize" ? null : "add_prize"));
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Agregar premio
                    </Button>

                    {activePopover === "add_prize" ? (
                      <SearchableListPopover
                        title="Agregar premio al arqueo"
                        closeAriaLabel="Cerrar selector de premio"
                        listboxAriaLabel="Premios disponibles"
                        searchPlaceholder="Buscar o crear premio…"
                        searchAriaLabel="Buscar premio"
                        searchValue={popoverSearch}
                        onSearchChange={setPopoverSearch}
                        options={availablePrizesToAdd}
                        selectedId=""
                        emptyLabel="No hay más premios activos"
                        onSelect={(prizeId) => {
                          const found = prizes.find((p) => p.id === prizeId);
                          if (found) {
                            setAddedPrizes((prev) => [
                              ...prev,
                              { premio_id: found.id, premio_nombre: found.nombre },
                            ]);
                          }
                          setActivePopover(null);
                        }}
                        onClose={() => setActivePopover(null)}
                        className="right-0 left-auto w-72"
                        footerAction={
                          onQuickCreatePrize &&
                          popoverSearch.trim() &&
                          !prizes.some(
                            (p) =>
                              p.nombre.trim().toLowerCase() ===
                              popoverSearch.trim().toLowerCase(),
                          ) ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const created = await onQuickCreatePrize(popoverSearch.trim());
                                setAddedPrizes((prev) => [
                                  ...prev,
                                  { premio_id: created.id, premio_nombre: created.nombre },
                                ]);
                                setPopoverSearch("");
                                setActivePopover(null);
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                Agregar premio «{popoverSearch.trim()}»
                              </span>
                            </button>
                          ) : undefined
                        }
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>

              {prizeRows.length === 0 ? (
                <p className="text-xs text-muted">
                  No hubo canjes de premios registrados por este supervisor en el período. Usa
                  «Agregar premio» si salió algún premio del almacén.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {prizeRows.map((row, idx) => {
                    const lineEval = evaluation.premiosDetalle[idx];
                    const diff = lineEval?.diferencia ?? 0;
                    return (
                      <div
                        key={row.premio_id}
                        className="rounded-xl border border-border/70 bg-surface p-3 flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-foreground truncate">
                            {row.premio_nombre}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge
                              tone={diff === 0 ? "success" : diff < 0 ? "danger" : "warning"}
                              size="sm"
                            >
                              {diff === 0 ? "Cuadrado" : `Dif: ${formatSigned(diff)}`}
                            </Badge>
                            {row.canjeado_sistema === 0 ? (
                              <button
                                type="button"
                                aria-label={`Quitar ${row.premio_nombre}`}
                                onClick={() =>
                                  setAddedPrizes((prev) =>
                                    prev.filter((item) => item.premio_id !== row.premio_id),
                                  )
                                }
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <Field label="Salida almacén" htmlFor={`premio-desp-${row.premio_id}`}>
                            <Input
                              id={`premio-desp-${row.premio_id}`}
                              inputMode="numeric"
                              value={row.despachado_almacen}
                              onChange={(e) =>
                                setPrizeOverrides((prev) => ({
                                  ...prev,
                                  [row.premio_id]: {
                                    ...prev[row.premio_id],
                                    despachado_almacen: e.target.value,
                                  },
                                }))
                              }
                            />
                          </Field>
                          <Field label="Canjeado ERP" htmlFor={`premio-canj-${row.premio_id}`}>
                            <Input
                              id={`premio-canj-${row.premio_id}`}
                              value={String(row.canjeado_sistema)}
                              disabled
                            />
                          </Field>
                          <Field label="Retorno físico" htmlFor={`premio-ret-${row.premio_id}`}>
                            <Input
                              id={`premio-ret-${row.premio_id}`}
                              inputMode="numeric"
                              value={row.retornado_fisico}
                              onChange={(e) =>
                                setPrizeOverrides((prev) => ({
                                  ...prev,
                                  [row.premio_id]: {
                                    ...prev[row.premio_id],
                                    retornado_fisico: e.target.value,
                                  },
                                }))
                              }
                            />
                          </Field>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {evaluation.alertas.length > 0 ? (
              <StatusBanner tone="warning" icon={AlertTriangle}>
                <ul className="list-disc pl-4 space-y-0.5 text-xs">
                  {evaluation.alertas.map((alerta) => (
                    <li key={alerta}>{alerta}</li>
                  ))}
                </ul>
              </StatusBanner>
            ) : null}

            <Field label="Observaciones del arqueo" htmlFor="arqueo-notas">
              <Textarea
                id="arqueo-notas"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej: 2 bultos dañados por humedad, supervisor firmó conformidad…"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleExportCsv(buildCurrentExportPayload())}
              >
                <Download className="h-4 w-4" aria-hidden />
                Exportar CSV
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleExportPdf(buildCurrentExportPayload())}
              >
                <FileText className="h-4 w-4" aria-hidden />
                Exportar PDF
              </Button>
              <Button type="button" onClick={handleSaveAudit} disabled={saving}>
                {saving ? <Spinner className="h-4 w-4" /> : null}
                Guardar
              </Button>
            </div>
          </>
        )}
      </Card>

      {/* 3. Period movements and 4. Audit history */}
      <WarehouseAuditHistory
        user={user}
        auditMovements={ledger.auditMovements}
        filteredAudits={filteredAudits}
        profilesMap={profilesMap}
        buildSavedAuditExportPayload={buildSavedAuditExportPayload}
        onExportPdf={handleExportPdf}
        onExportCsv={handleExportCsv}
        onDeleteAudit={onDeleteAudit}
      />
    </div>
  );
}
