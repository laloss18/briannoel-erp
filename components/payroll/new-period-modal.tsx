"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, Check, Sparkles, Users, X } from "lucide-react";
import { AttributeChipRow, type AttributeChip } from "@/components/ui/attribute-chip-row";
import { Badge } from "@/components/ui/badge";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { Input } from "@/components/ui/input";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { getTodayIso, subtractDays, toDateOnly } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";
import type { CreatePayrollPeriodInput } from "@/lib/data/provider";
import type { PayrollPeriodType, Profile, Role } from "@/types";

interface NewPeriodModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreatePayrollPeriodInput) => Promise<void>;
  profiles?: Profile[];
  currentUserId: string;
}

type DatePopoverKey = "start" | "end";
type GroupPreset = "todos" | "promotor" | "cobrador" | "supervisor" | "admin" | "manual";

const ROLE_LABEL: Record<Role, string> = {
  owner: "Dueño",
  admin: "Admin",
  almacen: "Almacenista",
  supervisor: "Supervisor",
  cobrador: "Cobrador",
  promotor: "Promotor",
};

function getPresetRanges(todayIso: string) {
  const [y, m, d] = todayIso.split("-").map(Number);
  const lastWeekEnd = subtractDays(todayIso, 7);
  const lastWeekStart = subtractDays(todayIso, 14);
  const thisWeekStart = subtractDays(todayIso, 6);

  const monthStr = String(m).padStart(2, "0");
  const isFirstHalf = d <= 15;
  const lastDayOfMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const quincenaStart = `${y}-${monthStr}-${isFirstHalf ? "01" : "16"}`;
  const quincenaEnd = `${y}-${monthStr}-${isFirstHalf ? "15" : String(lastDayOfMonth).padStart(2, "0")}`;
  const monthStart = `${y}-${monthStr}-01`;
  const monthEnd = `${y}-${monthStr}-${String(lastDayOfMonth).padStart(2, "0")}`;

  return [
    {
      id: "esta-semana",
      label: "Esta semana",
      tipo: "semanal" as PayrollPeriodType,
      inicio: thisWeekStart,
      fin: todayIso,
    },
    {
      id: "semana-pasada",
      label: "Semana pasada",
      tipo: "semanal" as PayrollPeriodType,
      inicio: lastWeekStart,
      fin: lastWeekEnd,
    },
    {
      id: "quincena",
      label: "Quincena actual",
      tipo: "quincenal" as PayrollPeriodType,
      inicio: quincenaStart,
      fin: quincenaEnd,
    },
    {
      id: "mes",
      label: "Mes actual",
      tipo: "mensual" as PayrollPeriodType,
      inicio: monthStart,
      fin: monthEnd,
    },
  ];
}

export function NewPeriodModal({
  open,
  onClose,
  onSubmit,
  profiles = [],
  currentUserId,
}: NewPeriodModalProps) {
  const todayIso = getTodayIso();
  const presets = getPresetRanges(todayIso);

  const eligibleProfiles = useMemo(
    () => profiles.filter((p) => Boolean(p.compensation)),
    [profiles],
  );

  const [tipoPeriodo, setTipoPeriodo] = useState<PayrollPeriodType>("semanal");
  const [fechaInicio, setFechaInicio] = useState(presets[0].inicio);
  const [fechaFin, setFechaFin] = useState(presets[0].fin);
  const [activePreset, setActivePreset] = useState<string>("esta-semana");
  const [activePopover, setActivePopover] = useState<DatePopoverKey | null>(null);
  const [groupPreset, setGroupPreset] = useState<GroupPreset>("todos");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    eligibleProfiles.map((p) => p.id),
  );
  const [staffSearch, setStaffSearch] = useState("");
  const [notas, setNotas] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activePopover) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-popover-container]")) return;
      setActivePopover(null);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [activePopover]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return eligibleProfiles;
    return eligibleProfiles.filter(
      (p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q),
    );
  }, [eligibleProfiles, staffSearch]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  function applyGroupPreset(next: GroupPreset) {
    setGroupPreset(next);
    setError(null);
    if (next === "todos") {
      setSelectedIds(eligibleProfiles.map((p) => p.id));
    } else if (next === "admin") {
      setSelectedIds(
        eligibleProfiles
          .filter((p) => p.role === "admin" || p.role === "owner")
          .map((p) => p.id),
      );
    } else if (next !== "manual") {
      setSelectedIds(eligibleProfiles.filter((p) => p.role === next).map((p) => p.id));
    }
  }

  function toggleProfileId(id: string) {
    setGroupPreset("manual");
    setError(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handlePeriodTypeChange(newType: PayrollPeriodType) {
    setTipoPeriodo(newType);
    setActivePreset("");
    const d = new Date(fechaInicio);
    if (newType === "semanal") {
      d.setDate(d.getDate() + 6);
    } else if (newType === "quincenal") {
      d.setDate(d.getDate() + 14);
    } else {
      d.setMonth(d.getMonth() + 1);
    }
    setFechaFin(toDateOnly(d.toISOString()));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fechaInicio || !fechaFin) {
      setError("Indica las fechas de inicio y cierre.");
      return;
    }
    if (fechaInicio > fechaFin) {
      setError("La fecha de inicio no puede ser posterior al cierre.");
      return;
    }
    if (eligibleProfiles.length > 0 && selectedIds.length === 0) {
      setError("Selecciona al menos un colaborador para incluir en el pago.");
      return;
    }

    const isAllSelected =
      eligibleProfiles.length > 0 && selectedIds.length === eligibleProfiles.length;

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        tipo_periodo: tipoPeriodo,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        colaborador_ids: isAllSelected || eligibleProfiles.length === 0 ? undefined : selectedIds,
        notas: notas.trim() || undefined,
        creada_por: currentUserId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al crear el pago de nómina");
    } finally {
      setSubmitting(false);
    }
  }

  const dateChips: AttributeChip[] = [
    {
      id: "start",
      label: `Inicio: ${formatDate(fechaInicio)}`,
      icon: <Calendar className="h-3.5 w-3.5" />,
      active: activePopover === "start",
      onClick: () => setActivePopover((prev) => (prev === "start" ? null : "start")),
    },
    {
      id: "end",
      label: `Cierre: ${formatDate(fechaFin)}`,
      icon: <Calendar className="h-3.5 w-3.5" />,
      active: activePopover === "end",
      onClick: () => setActivePopover((prev) => (prev === "end" ? null : "end")),
    },
  ];

  return (
    <SheetDrawer open={open} onClose={onClose} title="Nuevo Pago de Nómina" className="max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[82vh]">
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3.5 p-4 sm:p-5">
          {error && (
            <div className="p-3 bg-danger-soft border border-danger-border text-danger text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          {/* Presets rápidos de rango */}
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Rango rápido
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setActivePreset(preset.id);
                    setTipoPeriodo(preset.tipo);
                    setFechaInicio(preset.inicio);
                    setFechaFin(preset.fin);
                    setError(null);
                  }}
                  className={cn(
                    "min-h-[42px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer active:scale-95",
                    activePreset === preset.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-surface-muted/60 text-foreground border-border/70 hover:bg-surface-muted",
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Periodicidad */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted">
              Periodicidad
            </label>
            <CapsuleToggle<PayrollPeriodType>
              size="sm"
              fullWidth
              value={tipoPeriodo}
              onChange={handlePeriodTypeChange}
              ariaLabel="Periodicidad del período"
              options={[
                { value: "semanal", label: "Semanal" },
                { value: "quincenal", label: "Quincenal" },
                { value: "mensual", label: "Mensual" },
              ]}
            />
          </div>

          {/* Date Chips + InlineCalendar */}
          <div data-popover-container className="relative w-full">
            <AttributeChipRow chips={dateChips} />

            {activePopover && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-full mt-1.5 z-40 w-[296px] max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
              >
                <div className="flex items-center justify-between pb-2 border-b border-border/50">
                  <span className="font-bold text-xs text-foreground">
                    {activePopover === "start" ? "Fecha de inicio" : "Fecha de cierre"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                    aria-label="Cerrar calendario"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="pt-2">
                  <InlineCalendar
                    value={activePopover === "start" ? fechaInicio : fechaFin}
                    onSelectDate={(nextIso) => {
                      if (activePopover === "start") setFechaInicio(nextIso);
                      else setFechaFin(nextIso);
                      setActivePreset("");
                      setActivePopover(null);
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Personal incluido (granularidad por conjunto/rol/persona) */}
          {eligibleProfiles.length > 0 && (
            <div className="p-3.5 rounded-2xl border border-border/80 bg-surface flex flex-col gap-2.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Users className="w-4 h-4 text-primary shrink-0" aria-hidden />
                  <span className="text-xs font-bold uppercase tracking-wider text-muted truncate">
                    Personal incluido
                  </span>
                </div>
                <Badge tone="primary" size="sm" className="font-mono tabular-nums shrink-0">
                  {selectedIds.length} / {eligibleProfiles.length}
                </Badge>
              </div>

              <div className="scroll-fade-x -mx-1 px-1">
                <CapsuleToggle<GroupPreset>
                  size="sm"
                  value={groupPreset}
                  onChange={applyGroupPreset}
                  ariaLabel="Conjunto de colaboradores"
                  className="w-max min-w-full"
                  options={[
                    { value: "todos", label: "Todos" },
                    { value: "promotor", label: "Promotores" },
                    { value: "cobrador", label: "Cobradores" },
                    { value: "supervisor", label: "Supervisores" },
                    { value: "admin", label: "Admin" },
                  ]}
                />
              </div>

              {eligibleProfiles.length > 4 && (
                <FilterSearchBar
                  value={staffSearch}
                  onChange={setStaffSearch}
                  placeholder="Filtrar persona..."
                  searchAriaLabel="Filtrar personal incluido en el pago"
                />
              )}

              <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                {filteredStaff.map((p) => {
                  const checked = selectedSet.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleProfileId(p.id)}
                      className={cn(
                        "w-full min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer active:scale-[0.99]",
                        checked
                          ? "bg-primary-soft/50 border-primary/40 text-foreground"
                          : "bg-surface-muted/40 border-border/60 text-muted",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">{p.name}</p>
                        <p className="text-xs text-muted">{ROLE_LABEL[p.role] ?? p.role}</p>
                      </div>
                      <div
                        className={cn(
                          "w-5 h-5 rounded-md border flex items-center justify-center shrink-0",
                          checked
                            ? "bg-primary border-primary text-primary-foreground"
                            : "bg-surface border-border-strong",
                        )}
                      >
                        {checked && <Check className="w-3.5 h-3.5" aria-hidden />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Info Banner */}
          <div className="p-3 bg-primary-soft/70 border border-primary-border/60 rounded-xl flex items-start gap-2 text-xs text-primary-dark/90">
            <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
            <p>
              Calcularemos automáticamente las entregas, cobros y anticipos del rango para los
              colaboradores seleccionados.
            </p>
          </div>

          {/* Notas Opcionales */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1">
              Nota (Opcional)
            </label>
            <Input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Cierre de ruta primera semana"
              className="min-h-[44px] h-11 px-3 bg-surface border border-border rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Actions (35% / 65%) */}
        <div className="shrink-0 p-4 sm:p-5 pt-3 border-t border-border/60 bg-surface">
          <FormActionBar
            cancelLabel="Cancelar"
            submitLabel="Guardar"
            loading={submitting}
            onCancel={onClose}
            submitIcon={<Check className="h-4 w-4 shrink-0" aria-hidden />}
          />
        </div>
      </form>
    </SheetDrawer>
  );
}
