"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  Trash2,
  TrendingUp,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { AttributeChipRow } from "@/components/ui/attribute-chip-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { Input } from "@/components/ui/input";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { cn } from "@/lib/utils/cn";
import type {
  CollectionsCommissionType,
  Profile,
  ProfileCompensationConfig,
  Role,
  SalesCommissionType,
} from "@/types";

interface CompensationConfigModalProps {
  open: boolean;
  onClose: () => void;
  profiles: Profile[];
  onSave: (profileId: string, config: ProfileCompensationConfig) => Promise<void>;
  onDelete?: (profileId: string) => Promise<void>;
  initialProfileId?: string;
}

const ROLE_META: Record<
  Role,
  { label: string; tone: "primary" | "info" | "success" | "warning" | "neutral" }
> = {
  owner: { label: "Dueño", tone: "primary" },
  admin: { label: "Admin", tone: "primary" },
  almacen: { label: "Almacenista", tone: "neutral" },
  supervisor: { label: "Supervisor", tone: "info" },
  cobrador: { label: "Cobrador", tone: "success" },
  promotor: { label: "Promotor", tone: "warning" },
};

function formatBaseForKeypad(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "";
  return Number.isInteger(value) ? value.toString() : value.toFixed(2).replace(".", ",");
}

interface CompensationDraft {
  baseSalaryStr: string;
  salesType: SalesCommissionType;
  salesValue: string;
  collType: CollectionsCommissionType;
  collValue: string;
  newClientEnabled: boolean;
  newClientBonus: string;
  reactivatedEnabled: boolean;
  reactivatedBonus: string;
  closedOrderEnabled: boolean;
  closedOrderBonus: string;
  volumeEnabled: boolean;
  volumeThreshold: string;
  volumeBonus: string;
  bppEnabled: boolean;
  bppThreshold: string;
  bppBonus: string;
}

function buildDraftFromProfile(profile?: Profile): CompensationDraft {
  const c = profile?.compensation;
  const role = profile?.role ?? "promotor";

  if (c) {
    const normalizedCollType: CollectionsCommissionType =
      c.collectionsCommissionType === "hybrid"
        ? "percentage"
        : c.collectionsCommissionType === "daily_rate"
          ? "none"
          : c.collectionsCommissionType;
    return {
      baseSalaryStr: formatBaseForKeypad(c.baseSalaryUsd),
      salesType: c.salesCommissionType,
      salesValue: c.salesCommissionValue.toString(),
      collType: normalizedCollType,
      collValue: c.collectionsCommissionValue.toString(),
      newClientEnabled: Boolean(c.newClientBonusUsd && c.newClientBonusUsd > 0),
      newClientBonus: (c.newClientBonusUsd ?? 3).toString(),
      reactivatedEnabled: Boolean(c.reactivatedClientBonusUsd && c.reactivatedClientBonusUsd > 0),
      reactivatedBonus: (c.reactivatedClientBonusUsd ?? 5).toString(),
      closedOrderEnabled: Boolean(c.closedOrderBonusUsd && c.closedOrderBonusUsd > 0),
      closedOrderBonus: (c.closedOrderBonusUsd ?? 2).toString(),
      volumeEnabled: Boolean(
        c.collectionVolumeThresholdUsd &&
          c.collectionVolumeThresholdUsd > 0 &&
          c.collectionVolumeBonusUsd &&
          c.collectionVolumeBonusUsd > 0,
      ),
      volumeThreshold: (c.collectionVolumeThresholdUsd ?? 1500).toString(),
      volumeBonus: (c.collectionVolumeBonusUsd ?? 25).toString(),
      bppEnabled: Boolean(
        c.bppBonusThreshold && c.bppBonusThreshold > 0 && c.bppBonusUsd && c.bppBonusUsd > 0,
      ),
      bppThreshold: (c.bppBonusThreshold ?? 85).toString(),
      bppBonus: (c.bppBonusUsd ?? 20).toString(),
    };
  }

  return {
    baseSalaryStr: "40",
    salesType: role === "promotor" ? "fixed_per_package" : "none",
    salesValue: "0.04",
    collType: role === "cobrador" ? "percentage" : "none",
    collValue: "5",
    newClientEnabled: false,
    newClientBonus: "3",
    reactivatedEnabled: false,
    reactivatedBonus: "5",
    closedOrderEnabled: false,
    closedOrderBonus: "2",
    volumeEnabled: false,
    volumeThreshold: "1500",
    volumeBonus: "25",
    bppEnabled: role === "cobrador",
    bppThreshold: "85",
    bppBonus: "20",
  };
}

interface BonusToggleRowProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  toggleAriaLabel: string;
  enabled: boolean;
  onChange: (next: boolean) => void;
  children?: ReactNode;
}

function BonusToggleRow({
  icon,
  title,
  subtitle,
  toggleAriaLabel,
  enabled,
  onChange,
  children,
}: BonusToggleRowProps) {
  return (
    <div className="flex flex-col gap-2.5 py-3 border-t border-border/40 first:border-t-0 first:pt-1 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="shrink-0">{icon}</span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground">{title}</p>
            <p className="text-xs text-muted leading-snug">{subtitle}</p>
          </div>
        </div>
        <CapsuleToggle<"off" | "on">
          size="sm"
          value={enabled ? "on" : "off"}
          onChange={(val) => onChange(val === "on")}
          ariaLabel={toggleAriaLabel}
          options={[
            { value: "off", label: "No" },
            { value: "on", label: "Sí" },
          ]}
          className="shrink-0"
        />
      </div>
      {enabled && children}
    </div>
  );
}

interface MoneyFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  prefix?: string;
  suffix: string;
  step?: string;
  max?: string;
  accentSuccess?: boolean;
}

function MoneyField({
  id,
  label,
  value,
  onChange,
  prefix,
  suffix,
  step = "0.5",
  max,
  accentSuccess = false,
}: MoneyFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-foreground">
        {label}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <span
            className={cn(
              "absolute left-3.5 text-sm font-bold font-mono pointer-events-none",
              accentSuccess ? "text-success" : "text-muted",
            )}
          >
            {prefix}
          </span>
        )}
        <Input
          id={id}
          type="number"
          step={step}
          min="0"
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "min-h-[48px] h-12 w-full bg-surface-muted/40 border border-border rounded-xl text-base font-bold font-mono tabular-nums pr-14",
            prefix ? (prefix.length > 1 ? "pl-10" : "pl-8") : "pl-4",
            accentSuccess && "text-success",
          )}
        />
        <span className="absolute right-3.5 text-xs font-bold text-muted pointer-events-none">
          {suffix}
        </span>
      </div>
    </div>
  );
}

export function CompensationConfigModal({
  open,
  onClose,
  profiles,
  onSave,
  onDelete,
  initialProfileId,
}: CompensationConfigModalProps) {
  const initialProfile = profiles.find((p) => p.id === (initialProfileId || profiles[0]?.id));

  const [selectedProfileId, setSelectedProfileId] = useState(
    initialProfileId || profiles[0]?.id || "",
  );
  const [draft, setDraft] = useState<CompensationDraft>(() =>
    buildDraftFromProfile(initialProfile),
  );
  const [bonusesExpanded, setBonusesExpanded] = useState(() => {
    const c = initialProfile?.compensation;
    if (!c) return false;
    return Boolean(
      (c.newClientBonusUsd ?? 0) > 0 ||
        (c.reactivatedClientBonusUsd ?? 0) > 0 ||
        (c.closedOrderBonusUsd ?? 0) > 0 ||
        ((c.collectionVolumeThresholdUsd ?? 0) > 0 && (c.collectionVolumeBonusUsd ?? 0) > 0) ||
        ((c.bppBonusThreshold ?? 0) > 0 && (c.bppBonusUsd ?? 0) > 0),
    );
  });
  const [staffPopoverOpen, setStaffPopoverOpen] = useState(false);
  const [staffSearch, setStaffSearch] = useState("");
  const [showKeypad, setShowKeypad] = useState(false);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId);
  const canDelete = Boolean(onDelete && selectedProfile?.compensation);
  const role: Role = selectedProfile?.role ?? "promotor";
  const roleMeta = ROLE_META[role] ?? ROLE_META.promotor;
  const parsedBaseSalary = parseVenezuelanNumber(draft.baseSalaryStr);

  const patchDraft = (patch: Partial<CompensationDraft>) =>
    setDraft((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    if (!staffPopoverOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-popover-container]")) return;
      setStaffPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [staffPopoverOpen]);

  const filteredProfiles = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q),
    );
  }, [profiles, staffSearch]);

  const handleDigit = (digit: string) => {
    setError(null);
    setDraft((prev) => {
      const cur = prev.baseSalaryStr;
      if (!cur || cur === "0") {
        return { ...prev, baseSalaryStr: digit === "," ? "0," : digit };
      }
      if (digit === "," && cur.includes(",")) return prev;
      if (cur.includes(",")) {
        const [, dec] = cur.split(",");
        if (dec && dec.length >= 2) return prev;
      }
      return { ...prev, baseSalaryStr: cur + digit };
    });
  };

  const handleBackspace = () => {
    setError(null);
    setDraft((prev) => ({
      ...prev,
      baseSalaryStr: prev.baseSalaryStr.length <= 1 ? "" : prev.baseSalaryStr.slice(0, -1),
    }));
  };

  const handleClear = () => {
    setError(null);
    patchDraft({ baseSalaryStr: "" });
  };

  const handleSelectProfile = (id: string) => {
    setSelectedProfileId(id);
    setConfirmDelete(false);
    setStaffPopoverOpen(false);
    const target = profiles.find((p) => p.id === id);
    const nextDraft = buildDraftFromProfile(target);
    setDraft(nextDraft);
    setBonusesExpanded(
      nextDraft.newClientEnabled ||
        nextDraft.reactivatedEnabled ||
        nextDraft.closedOrderEnabled ||
        nextDraft.volumeEnabled ||
        nextDraft.bppEnabled,
    );
  };

  async function handleConfirmDelete() {
    if (!onDelete || !selectedProfileId) return;
    try {
      setDeleting(true);
      setError(null);
      await onDelete(selectedProfileId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar el esquema de pago");
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProfileId) return;

    try {
      setSaving(true);
      setError(null);

      const parsePositive = (v: string): number | undefined => {
        const n = parseFloat(v);
        return Number.isFinite(n) && n > 0 ? n : undefined;
      };

      const config: ProfileCompensationConfig = {
        baseSalaryUsd: parsedBaseSalary,
        salesCommissionType: draft.salesType,
        salesCommissionValue:
          draft.salesType === "none" ? 0 : parseFloat(draft.salesValue) || 0,
        collectionsCommissionType: draft.collType,
        collectionsCommissionValue:
          draft.collType === "percentage" ? parseFloat(draft.collValue) || 0 : 0,
        collectionsDailyRateUsd: undefined,
        newClientBonusUsd: draft.newClientEnabled
          ? parsePositive(draft.newClientBonus)
          : undefined,
        reactivatedClientBonusUsd: draft.reactivatedEnabled
          ? parsePositive(draft.reactivatedBonus)
          : undefined,
        closedOrderBonusUsd: draft.closedOrderEnabled
          ? parsePositive(draft.closedOrderBonus)
          : undefined,
        collectionVolumeThresholdUsd: draft.volumeEnabled
          ? parsePositive(draft.volumeThreshold)
          : undefined,
        collectionVolumeBonusUsd: draft.volumeEnabled
          ? parsePositive(draft.volumeBonus)
          : undefined,
        bppBonusThreshold: draft.bppEnabled ? parsePositive(draft.bppThreshold) : undefined,
        bppBonusUsd: draft.bppEnabled ? parsePositive(draft.bppBonus) : undefined,
      };

      await onSave(selectedProfileId, config);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar el esquema de pago");
    } finally {
      setSaving(false);
    }
  }

  const activeBonusesCount = [
    draft.newClientEnabled,
    draft.reactivatedEnabled,
    draft.closedOrderEnabled,
    draft.volumeEnabled,
    draft.bppEnabled,
  ].filter(Boolean).length;

  const floatingKeypadNode = showKeypad ? (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/25 backdrop-blur-[1px] animate-in fade-in duration-150"
      role="dialog"
      aria-label="Teclado numérico de sueldo base"
      onClick={() => setShowKeypad(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] md:rounded-3xl md:mb-4 bg-surface border border-border/80 shadow-float p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-4 duration-200"
      >
        <div className="flex items-center justify-between gap-2 px-2 pb-2 mb-1 border-b border-border/50">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-muted">Sueldo base:</span>
            <span className="font-mono text-base font-extrabold text-foreground truncate">
              $ {draft.baseSalaryStr || "0,00"}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowKeypad(false)}
            className="h-11 w-11 min-w-[44px] px-0 rounded-full"
            aria-label="Cerrar teclado"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <NumericKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onSubmit={() => setShowKeypad(false)}
          submitLabel="Listo"
        />
      </div>
    </div>
  ) : null;

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title="Esquema de Pago"
      className="max-w-md"
      headerExtra={
        <div className="flex items-center gap-1.5">
          {selectedProfile && (
            <Badge tone={roleMeta.tone} size="sm">
              {roleMeta.label}
            </Badge>
          )}
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete((prev) => !prev)}
              disabled={saving || deleting}
              aria-label="Eliminar esquema de pago"
              title="Eliminar esquema de pago"
              className="h-11 w-11 min-w-[44px] px-0 rounded-full text-muted hover:text-danger hover:bg-danger-soft"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-0.5 sm:px-1 pb-2">
        {confirmDelete && canDelete && (
          <div className="p-3.5 bg-danger-soft border border-danger-border rounded-2xl flex flex-col gap-2.5 text-xs">
            <p className="font-semibold text-danger">
              ¿Quitar el esquema de pago de {selectedProfile?.name}?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? "Eliminando..." : "Eliminar"}
              </Button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 bg-danger-soft border border-danger-border text-danger text-xs rounded-xl font-semibold">
            {error}
          </div>
        )}

        {/* Hero Amount Display: Sueldo Base (identical to AdvanceModal) */}
        <button
          type="button"
          onClick={() => {
            setStaffPopoverOpen(false);
            setShowKeypad((prev) => !prev);
          }}
          aria-expanded={showKeypad}
          aria-label="Editar sueldo base por período"
          className={cn(
            "w-full rounded-2xl transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer select-none border",
            showKeypad
              ? "border-primary/40 bg-primary-soft/20"
              : "border-transparent hover:bg-surface-muted/50",
          )}
        >
          <HeroAmountDisplay
            size="compact"
            currencySymbol="$"
            amount={draft.baseSalaryStr || "0,00"}
            subtitle={
              <span className="text-muted">
                Sueldo base por período ·{" "}
                <strong className="text-primary">Toca para editar</strong>
              </span>
            }
          />
        </button>

        {/* Collaborator selector chip (identical to AdvanceModal) */}
        <div data-popover-container className="relative w-full">
          <AttributeChipRow
            chips={[
              {
                id: "staff",
                label: selectedProfile ? selectedProfile.name : "Seleccionar colaborador",
                ariaLabel: `Colaborador: ${selectedProfile?.name ?? "Seleccionar"}`,
                icon: <User className="h-3.5 w-3.5" />,
                active: staffPopoverOpen,
                onClick: () => {
                  setShowKeypad(false);
                  setStaffSearch("");
                  setStaffPopoverOpen((prev) => !prev);
                },
              },
            ]}
          />

          {staffPopoverOpen && (
            <SearchableListPopover
              title="Seleccionar colaborador"
              closeAriaLabel="Cerrar selector de colaborador"
              searchAriaLabel="Buscar colaborador"
              listboxAriaLabel="Lista de colaboradores"
              emptyLabel="No se encontraron colaboradores"
              searchPlaceholder="Buscar por nombre o rol..."
              searchValue={staffSearch}
              onSearchChange={setStaffSearch}
              options={filteredProfiles.map((p) => ({
                id: p.id,
                label: `${p.name} · ${ROLE_META[p.role]?.label ?? p.role}`,
              }))}
              selectedId={selectedProfileId}
              onSelect={handleSelectProfile}
              onClose={() => setStaffPopoverOpen(false)}
            />
          )}
        </div>

        {/* 1. VENTAS (open section, no enclosing box) */}
        <div className="pt-3.5 border-t border-border/50 flex flex-col gap-3">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            Incentivo por ventas entregadas
          </p>

          <CapsuleToggle<SalesCommissionType>
            size="sm"
            fullWidth
            value={draft.salesType}
            onChange={(v) => patchDraft({ salesType: v })}
            ariaLabel="Modalidad de incentivo por ventas"
            options={[
              { value: "fixed_per_package", label: "Por unidad" },
              { value: "percentage", label: "% de venta" },
              { value: "none", label: "Ninguno" },
            ]}
          />

          {draft.salesType !== "none" && (
            <MoneyField
              id="comp-sales-value"
              label={
                draft.salesType === "fixed_per_package"
                  ? "Pago por cada unidad entregada"
                  : "Porcentaje sobre ventas entregadas"
              }
              value={draft.salesValue}
              onChange={(v) => patchDraft({ salesValue: v })}
              prefix={draft.salesType === "fixed_per_package" ? "$" : undefined}
              suffix={draft.salesType === "fixed_per_package" ? "USD" : "%"}
              step="0.01"
            />
          )}
        </div>

        {/* 2. COBRANZA (open section, no enclosing box) */}
        <div className="pt-3.5 border-t border-border/50 flex flex-col gap-3">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            Incentivo por cobranza verificada
          </p>

          <CapsuleToggle<CollectionsCommissionType>
            size="sm"
            fullWidth
            value={draft.collType}
            onChange={(v) => patchDraft({ collType: v })}
            ariaLabel="Modalidad de incentivo por cobranza"
            options={[
              { value: "percentage", label: "% cobrado" },
              { value: "none", label: "Ninguno" },
            ]}
          />

          {draft.collType === "percentage" && (
            <MoneyField
              id="comp-coll-pct"
              label="Porcentaje sobre cobros verificados"
              value={draft.collValue}
              onChange={(v) => patchDraft({ collValue: v })}
              suffix="%"
            />
          )}
        </div>

        {/* 3. BONOS (collapsible open section, no enclosing box or overflow-hidden) */}
        <div className="pt-2.5 border-t border-border/50 flex flex-col">
          <button
            type="button"
            onClick={() => setBonusesExpanded((prev) => !prev)}
            aria-expanded={bonusesExpanded}
            aria-controls="comp-bonuses-panel"
            className="w-full min-h-[44px] py-1.5 flex items-center justify-between gap-3 text-left hover:opacity-80 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-4 h-4 text-success shrink-0" aria-hidden />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Bonos adicionales
              </span>
              <Badge tone={activeBonusesCount > 0 ? "success" : "neutral"} size="sm">
                {activeBonusesCount > 0 ? `${activeBonusesCount} activos` : "Opcional"}
              </Badge>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted transition-transform duration-150 shrink-0",
                bonusesExpanded && "rotate-180",
              )}
              aria-hidden
            />
          </button>

          {bonusesExpanded && (
            <div id="comp-bonuses-panel" className="flex flex-col pt-1">
              {(role === "promotor" || role === "admin" || role === "owner" || draft.newClientEnabled) && (
                <BonusToggleRow
                  icon={<UserPlus className="w-4 h-4 text-primary" aria-hidden />}
                  title="Bono por cliente nuevo"
                  subtitle="Monto fijo por cada cliente con primer pedido entregado."
                  toggleAriaLabel="Activar bono por cliente nuevo"
                  enabled={draft.newClientEnabled}
                  onChange={(next) => patchDraft({ newClientEnabled: next })}
                >
                  <MoneyField
                    id="comp-new-client-bonus"
                    label="Pago por cada cliente nuevo"
                    value={draft.newClientBonus}
                    onChange={(v) => patchDraft({ newClientBonus: v })}
                    prefix="+$"
                    suffix="USD"
                    accentSuccess
                  />
                </BonusToggleRow>
              )}

              {(role === "supervisor" || role === "admin" || role === "owner" || draft.reactivatedEnabled) && (
                <BonusToggleRow
                  icon={<RefreshCw className="w-4 h-4 text-primary" aria-hidden />}
                  title="Bono por cliente reactivado"
                  subtitle="Pago fijo por cada cliente que vuelve a pedir en el período."
                  toggleAriaLabel="Activar bono por cliente reactivado"
                  enabled={draft.reactivatedEnabled}
                  onChange={(next) => patchDraft({ reactivatedEnabled: next })}
                >
                  <MoneyField
                    id="comp-reactivated-bonus"
                    label="Pago por cada cliente reactivado"
                    value={draft.reactivatedBonus}
                    onChange={(v) => patchDraft({ reactivatedBonus: v })}
                    prefix="+$"
                    suffix="USD"
                    accentSuccess
                  />
                </BonusToggleRow>
              )}

              {(role === "supervisor" ||
                role === "cobrador" ||
                role === "admin" ||
                role === "owner" ||
                draft.closedOrderEnabled) && (
                <BonusToggleRow
                  icon={<CheckCircle2 className="w-4 h-4 text-success" aria-hidden />}
                  title={role === "cobrador" ? "Bono por cuenta cerrada" : "Bono por pedido cerrado"}
                  subtitle={
                    role === "cobrador"
                      ? "Pago fijo por cada cuenta cobrada y cerrada."
                      : "Pago fijo por cada pedido liquidado y cerrado."
                  }
                  toggleAriaLabel={
                    role === "cobrador"
                      ? "Activar bono por cuenta cerrada"
                      : "Activar bono por pedido cerrado"
                  }
                  enabled={draft.closedOrderEnabled}
                  onChange={(next) => patchDraft({ closedOrderEnabled: next })}
                >
                  <MoneyField
                    id="comp-closed-order-bonus"
                    label={
                      role === "cobrador"
                        ? "Pago por cada cuenta cerrada"
                        : "Pago por cada pedido cerrado"
                    }
                    value={draft.closedOrderBonus}
                    onChange={(v) => patchDraft({ closedOrderBonus: v })}
                    prefix="+$"
                    suffix="USD"
                    accentSuccess
                  />
                </BonusToggleRow>
              )}

              {(role === "cobrador" ||
                role === "supervisor" ||
                role === "admin" ||
                role === "owner" ||
                draft.volumeEnabled) && (
                <BonusToggleRow
                  icon={<TrendingUp className="w-4 h-4 text-primary" aria-hidden />}
                  title="Bono por volumen de cobranza"
                  subtitle="Premio fijo al alcanzar una meta de cobro verificado."
                  toggleAriaLabel="Activar bono por volumen de cobranza"
                  enabled={draft.volumeEnabled}
                  onChange={(next) => patchDraft({ volumeEnabled: next })}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <MoneyField
                      id="comp-volume-threshold"
                      label="Meta de cobro"
                      value={draft.volumeThreshold}
                      onChange={(v) => patchDraft({ volumeThreshold: v })}
                      prefix="$"
                      suffix="USD"
                      step="50"
                    />
                    <MoneyField
                      id="comp-volume-bonus"
                      label="Premio al cumplir"
                      value={draft.volumeBonus}
                      onChange={(v) => patchDraft({ volumeBonus: v })}
                      prefix="+$"
                      suffix="USD"
                      step="1"
                      accentSuccess
                    />
                  </div>
                </BonusToggleRow>
              )}

              <BonusToggleRow
                icon={<Award className="w-4 h-4 text-success" aria-hidden />}
                title="Bono por cobro puntual (BPP)"
                subtitle="Premio extra al superar la meta de puntualidad."
                toggleAriaLabel="Activar bono por cobro puntual"
                enabled={draft.bppEnabled}
                onChange={(next) => patchDraft({ bppEnabled: next })}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <MoneyField
                    id="comp-bpp-threshold"
                    label="Meta mínima de cobro puntual"
                    value={draft.bppThreshold}
                    onChange={(v) => patchDraft({ bppThreshold: v })}
                    suffix="%"
                    step="1"
                    max="100"
                  />
                  <MoneyField
                    id="comp-bpp-bonus"
                    label="Premio al cumplir la meta"
                    value={draft.bppBonus}
                    onChange={(v) => patchDraft({ bppBonus: v })}
                    prefix="+$"
                    suffix="USD"
                    step="1"
                    accentSuccess
                  />
                </div>
              </BonusToggleRow>
            </div>
          )}
        </div>

        {/* Standard homogeneous footer at flow end (35% / 65%) */}
        <FormActionBar
          cancelLabel="Cancelar"
          submitLabel="Guardar"
          loading={saving}
          onCancel={onClose}
          submitIcon={<Check className="h-4 w-4 shrink-0" aria-hidden />}
          className="pt-3 border-t border-border/60"
        />

        {typeof document !== "undefined" && floatingKeypadNode
          ? createPortal(floatingKeypadNode, document.body)
          : floatingKeypadNode}
      </form>
    </SheetDrawer>
  );
}
