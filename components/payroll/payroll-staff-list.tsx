"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Edit2,
  MessageCircle,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import {
  DataLedgerTable,
  type DataLedgerColumn,
} from "@/components/ui/data-ledger-table";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { Input } from "@/components/ui/input";
import {
  ViewModeToggle,
  useResponsiveViewMode,
} from "@/components/ui/view-mode-toggle";
import { generateDigitalPayStubText } from "@/lib/domain/payroll";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import type { PayrollDetail, PayrollPeriod, Profile, Role } from "@/types";

export interface PayrollStaffListProps {
  period: PayrollPeriod;
  details: PayrollDetail[];
  profileMap: Map<string, Profile>;
  canEdit: boolean;
  collapsibleOnMobile?: boolean;
  onSelectPaystub: (detail: PayrollDetail, collaboratorName: string) => void;
  onUpdateDetail?: (detailId: string, patch: Partial<PayrollDetail>) => Promise<void>;
}

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  almacen: "Almacenista",
  supervisor: "Supervisor",
  cobrador: "Cobrador",
  promotor: "Promotor",
};

const ROLE_TONE: Record<Role, "primary" | "info" | "success" | "warning" | "neutral"> = {
  owner: "primary",
  admin: "primary",
  almacen: "neutral",
  supervisor: "info",
  cobrador: "success",
  promotor: "warning",
};

type RoleFilter = "todos" | "promotor" | "cobrador" | "supervisor" | "admin";

const ROLE_FILTER_LABEL: Record<RoleFilter, string> = {
  todos: "Todo el equipo",
  promotor: "Promotores",
  cobrador: "Cobradores",
  supervisor: "Supervisores",
  admin: "Administración",
};

export function PayrollStaffList({
  period,
  details,
  profileMap,
  canEdit,
  collapsibleOnMobile = false,
  onSelectPaystub,
  onUpdateDetail,
}: PayrollStaffListProps) {
  const { formatRef } = useCurrencyRef();
  const [mobileExpanded, setMobileExpanded] = useState(!collapsibleOnMobile);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("todos");
  const [editingDetailId, setEditingDetailId] = useState<string | null>(null);
  const [editBonos, setEditBonos] = useState("");
  const [editDeducciones, setEditDeducciones] = useState("");
  const [editAdelantos, setEditAdelantos] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("table");

  const filteredDetails = useMemo(() => {
    const q = search.trim().toLowerCase();
    return details.filter((detail) => {
      if (roleFilter !== "todos") {
        if (roleFilter === "admin") {
          if (detail.rol !== "admin" && detail.rol !== "owner") return false;
        } else if (detail.rol !== roleFilter) {
          return false;
        }
      }
      if (!q) return true;
      const name = profileMap.get(detail.colaborador_id)?.name.toLowerCase() ?? "";
      return name.includes(q) || detail.rol.toLowerCase().includes(q);
    });
  }, [details, profileMap, roleFilter, search]);

  const distribution = useMemo(() => {
    return filteredDetails.reduce(
      (acc, d) => {
        acc.baseUsd += d.salario_base_usd || 0;
        acc.salesUsd += d.comisiones_ventas_usd || 0;
        acc.collectionsUsd += d.comisiones_cobranza_usd || 0;
        acc.bonosUsd += d.bonos_usd || 0;
        acc.advancesUsd += (d.adelantos_usd || 0) + (d.deducciones_usd || 0);
        acc.netUsd += d.neto_pagar_usd || 0;
        return acc;
      },
      { baseUsd: 0, salesUsd: 0, collectionsUsd: 0, bonosUsd: 0, advancesUsd: 0, netUsd: 0 },
    );
  }, [filteredDetails]);

  function startEdit(detail: PayrollDetail) {
    setEditingDetailId(detail.id);
    setEditBonos(detail.bonos_usd.toString());
    setEditDeducciones(detail.deducciones_usd.toString());
    setEditAdelantos(detail.adelantos_usd.toString());
  }

  async function handleSaveEdit(detailId: string) {
    if (!onUpdateDetail) return;
    try {
      setSavingEdit(true);
      const currentDetail = details.find((d) => d.id === detailId);
      const parsedAdelantos = Math.max(0, parseFloat(editAdelantos) || 0);
      const advanceChanged =
        !currentDetail || Math.abs(parsedAdelantos - currentDetail.adelantos_usd) >= 0.01;
      await onUpdateDetail(detailId, {
        bonos_usd: Math.max(0, parseFloat(editBonos) || 0),
        deducciones_usd: Math.max(0, parseFloat(editDeducciones) || 0),
        ...(advanceChanged
          ? {
              adelantos_usd: parsedAdelantos,
              adelantos_override_usd: parsedAdelantos,
            }
          : {}),
      });
      setEditingDetailId(null);
    } finally {
      setSavingEdit(false);
    }
  }

  function handleQuickWhatsApp(detail: PayrollDetail, name: string) {
    const text = generateDigitalPayStubText(period, detail, name);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  const columns: DataLedgerColumn<PayrollDetail>[] = [
    {
      key: "staff",
      header: "Colaborador",
      render: (detail) => {
        const name = profileMap.get(detail.colaborador_id)?.name ?? "Colaborador";
        return (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-foreground truncate">{name}</span>
            <Badge tone={ROLE_TONE[detail.rol] ?? "neutral"} size="sm" className="shrink-0">
              {ROLE_LABEL[detail.rol] ?? detail.rol}
            </Badge>
          </div>
        );
      },
    },
    {
      key: "base",
      header: "Base",
      align: "right",
      render: (detail) => (
        <span className="font-mono tabular-nums font-medium text-foreground">
          {formatRef(detail.salario_base_usd)}
        </span>
      ),
    },
    {
      key: "commissions",
      header: "Comisiones",
      align: "right",
      render: (detail) => {
        const comm = detail.comisiones_ventas_usd + detail.comisiones_cobranza_usd;
        return (
          <span
            className={cn(
              "font-mono tabular-nums font-semibold",
              comm > 0 ? "text-success" : "text-muted",
            )}
          >
            {comm > 0 ? `+${formatRef(comm)}` : formatRef(0)}
          </span>
        );
      },
    },
    {
      key: "advances",
      header: "Anticipos",
      align: "right",
      render: (detail) => (
        <span
          className={cn(
            "font-mono tabular-nums font-semibold",
            detail.adelantos_usd > 0 ? "text-danger" : "text-muted",
          )}
        >
          {detail.adelantos_usd > 0 ? `-${formatRef(detail.adelantos_usd)}` : formatRef(0)}
        </span>
      ),
    },
    {
      key: "net",
      header: "Neto a pagar",
      align: "right",
      render: (detail) => (
        <span className="font-mono tabular-nums text-sm font-extrabold text-foreground">
          {formatRef(detail.neto_pagar_usd)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Acciones",
      align: "right",
      render: (detail) => {
        const name = profileMap.get(detail.colaborador_id)?.name ?? "Colaborador";
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={() => handleQuickWhatsApp(detail, name)}
              aria-label={`Enviar recibo de ${name} por WhatsApp`}
              title="Enviar por WhatsApp"
              className="min-h-[36px] min-w-[36px] px-2 text-success hover:bg-success-soft/60"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
            </Button>
            {canEdit && onUpdateDetail && (
              <Button
                type="button"
                variant="ghost"
                size="compact"
                onClick={() => startEdit(detail)}
                aria-label={`Ajustar bonos o deducciones de ${name}`}
                title="Ajustar bonos o deducciones"
                className="min-h-[36px] min-w-[36px] px-2 text-muted hover:text-foreground"
              >
                <Edit2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => onSelectPaystub(detail, name)}
              className="min-h-[36px] px-2.5 text-xs"
            >
              Recibo
            </Button>
          </div>
        );
      },
    },
  ];

  const editingDetail = editingDetailId
    ? details.find((d) => d.id === editingDetailId) ?? null
    : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Mobile collapsible disclosure header */}
      {collapsibleOnMobile ? (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            className="md:hidden w-full min-h-[48px] px-4 py-3 rounded-2xl bg-surface border border-border/80 shadow-card flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground truncate">
                  Equipo en este pago ({details.length})
                </p>
                <p className="text-xs text-muted truncate">
                  {mobileExpanded ? "Ocultar lista de colaboradores" : "Ver desglose y enviar recibos"}
                </p>
              </div>
            </div>
            <ChevronDown
              className={cn(
                "w-4 h-4 text-muted shrink-0 transition-transform duration-150",
                mobileExpanded && "rotate-180",
              )}
              aria-hidden
            />
          </button>

          <div className="hidden md:flex items-center justify-between w-full gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Equipo en este pago ({details.length})
            </h3>
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
            Colaboradores ({details.length})
          </h4>
          <ViewModeToggle value={viewMode} onChange={setViewMode} />
        </div>
      )}

      {/* Body: always visible on md+, controlled by mobileExpanded on < md */}
      <div className={cn("flex-col gap-2.5", mobileExpanded ? "flex" : "hidden md:flex")}>
        {details.length > 0 && (
          <div className="flex flex-col gap-2">
            {details.length > 3 && (
              <FilterSearchBar
                value={search}
                onChange={setSearch}
                placeholder="Buscar colaborador..."
                searchAriaLabel="Buscar colaborador en nómina"
              />
            )}
            <div className="scroll-fade-x -mx-1 px-1">
              <CapsuleToggle<RoleFilter>
                size="sm"
                value={roleFilter}
                onChange={setRoleFilter}
                ariaLabel="Filtrar colaboradores por rol"
                className="w-max min-w-full"
                options={[
                  { value: "todos", label: "Todos" },
                  { value: "promotor", label: "Promotor" },
                  { value: "cobrador", label: "Cobrador" },
                  { value: "supervisor", label: "Supervisor" },
                  { value: "admin", label: "Admin" },
                ]}
              />
            </div>

            {/* Role-filtered distribution breakdown */}
            <Card className="p-3.5 bg-surface-muted/40 border border-border/80 rounded-2xl flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted truncate">
                  Distribución · {ROLE_FILTER_LABEL[roleFilter]} ({filteredDetails.length})
                </span>
                <span className="text-sm font-extrabold font-mono tabular-nums text-foreground shrink-0">
                  {formatRef(distribution.netUsd)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-border/60 text-xs">
                <div className="min-w-0">
                  <span className="text-muted block truncate">Base</span>
                  <span className="font-bold font-mono tabular-nums text-foreground">
                    {formatRef(distribution.baseUsd)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-muted block truncate">Comis. Ventas</span>
                  <span className="font-bold font-mono tabular-nums text-success">
                    +{formatRef(distribution.salesUsd)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-muted block truncate">Comis. Cobranza</span>
                  <span className="font-bold font-mono tabular-nums text-success">
                    +{formatRef(distribution.collectionsUsd)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-muted block truncate">Bonos</span>
                  <span className="font-bold font-mono tabular-nums text-primary">
                    +{formatRef(distribution.bonosUsd)}
                  </span>
                </div>
                <div className="min-w-0 col-span-2 sm:col-span-1">
                  <span className="text-muted block truncate">Anticipos / Desc.</span>
                  <span className="font-bold font-mono tabular-nums text-danger">
                    {distribution.advancesUsd > 0 ? `-${formatRef(distribution.advancesUsd)}` : formatRef(0)}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Inline edit panel for table mode (desktop) */}
        {editingDetail && effectiveMode === "table" && (
          <Card className="p-3.5 bg-primary-soft/50 border border-primary-border/80 rounded-2xl flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-primary-dark">
                Ajustar bonos y deducciones ·{" "}
                {profileMap.get(editingDetail.colaborador_id)?.name ?? "Colaborador"}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
              <div>
                <label className="text-xs text-muted block mb-1">Bonos (USD)</label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editBonos}
                  onChange={(e) => setEditBonos(e.target.value)}
                  className="min-h-[44px] h-11 px-3 text-xs font-mono tabular-nums bg-surface border border-border rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs text-muted block mb-1">Deducciones (USD)</label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editDeducciones}
                  onChange={(e) => setEditDeducciones(e.target.value)}
                  className="min-h-[44px] h-11 px-3 text-xs font-mono tabular-nums bg-surface border border-border rounded-xl"
                />
              </div>
              <div>
                <label className="text-xs text-muted block mb-1">Anticipo en corte (USD)</label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editAdelantos}
                  onChange={(e) => setEditAdelantos(e.target.value)}
                  className="min-h-[44px] h-11 px-3 text-xs font-mono tabular-nums bg-surface border border-border rounded-xl"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditingDetailId(null)}
                className="min-h-[44px]"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={savingEdit}
                onClick={() => handleSaveEdit(editingDetail.id)}
                className="min-h-[44px]"
              >
                {savingEdit ? "Guardando..." : "Aplicar ajuste"}
              </Button>
            </div>
          </Card>
        )}

        {filteredDetails.length === 0 ? (
          <Card className="p-6 text-center text-xs text-muted rounded-2xl">
            No se encontraron colaboradores con ese filtro.
          </Card>
        ) : effectiveMode === "table" ? (
          <DataLedgerTable
            columns={columns}
            rows={filteredDetails}
            getRowKey={(d) => d.id}
            ariaLabel={`Colaboradores del período ${period.codigo}`}
            onRowClick={(detail) => {
              const name = profileMap.get(detail.colaborador_id)?.name ?? "Colaborador";
              onSelectPaystub(detail, name);
            }}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredDetails.map((detail) => {
              const name = profileMap.get(detail.colaborador_id)?.name ?? "Colaborador";
              const isEditing = editingDetailId === detail.id;
              const totalComm = detail.comisiones_ventas_usd + detail.comisiones_cobranza_usd;

              return (
                <Card
                  key={detail.id}
                  onClick={() => {
                    if (!isEditing) onSelectPaystub(detail, name);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (!isEditing && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onSelectPaystub(detail, name);
                    }
                  }}
                  className="p-3.5 bg-surface border border-border/80 rounded-2xl shadow-card flex flex-col gap-2.5 transition-colors hover:border-border-strong active:scale-[0.99] cursor-pointer"
                >
                  {/* 2-line clean header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5 className="text-sm font-bold text-foreground truncate">{name}</h5>
                        <Badge tone={ROLE_TONE[detail.rol] ?? "neutral"} size="sm">
                          {ROLE_LABEL[detail.rol] ?? detail.rol}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted mt-0.5">Toca para ver recibo completo</p>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-1.5">
                      <span className="text-base font-extrabold font-mono tabular-nums text-foreground">
                        {formatRef(detail.neto_pagar_usd)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-muted" aria-hidden />
                    </div>
                  </div>

                  {/* Compact breakdown strip */}
                  <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-border/50">
                    <div>
                      <span className="text-muted block">Base</span>
                      <span className="font-semibold font-mono tabular-nums text-foreground">
                        {formatRef(detail.salario_base_usd)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted block">Comisiones</span>
                      <span className="font-semibold font-mono tabular-nums text-success">
                        {totalComm > 0 ? `+${formatRef(totalComm)}` : formatRef(0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted block">Anticipos</span>
                      <span className="font-semibold font-mono tabular-nums text-danger">
                        {detail.adelantos_usd > 0 ? `-${formatRef(detail.adelantos_usd)}` : formatRef(0)}
                      </span>
                    </div>
                  </div>

                  {/* Quick 1-tap street actions */}
                  {!isEditing && (
                    <div
                      className="flex items-center gap-2 pt-2 border-t border-border/50"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleQuickWhatsApp(detail, name)}
                        className="min-h-[44px] flex-1 text-xs text-success gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden />
                        <span>WhatsApp</span>
                      </Button>

                      {canEdit && onUpdateDetail && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => startEdit(detail)}
                          aria-label={`Ajustar bonos o deducciones de ${name}`}
                          className="min-h-[44px] flex-1 text-xs gap-1.5"
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden />
                          <span>Ajustar</span>
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Inline edit panel for card mode */}
                  {isEditing && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="p-3 bg-primary-soft/50 border border-primary-border/80 rounded-xl flex flex-col gap-2 mt-1"
                    >
                      <p className="text-xs font-semibold text-primary-dark">
                        Ajustar bonos, deducciones y anticipo en corte
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-muted block mb-0.5">Bonos</label>
                          <Input
                            type="number"
                            step="0.5"
                            min="0"
                            value={editBonos}
                            onChange={(e) => setEditBonos(e.target.value)}
                            className="min-h-[44px] h-11 px-2.5 text-xs font-mono tabular-nums bg-surface border border-border rounded-xl"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-muted block mb-0.5">Deducc.</label>
                          <Input
                            type="number"
                            step="0.5"
                            min="0"
                            value={editDeducciones}
                            onChange={(e) => setEditDeducciones(e.target.value)}
                            className="min-h-[44px] h-11 px-2.5 text-xs font-mono tabular-nums bg-surface border border-border rounded-xl"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-muted block mb-0.5">Anticipo</label>
                          <Input
                            type="number"
                            step="0.5"
                            min="0"
                            value={editAdelantos}
                            onChange={(e) => setEditAdelantos(e.target.value)}
                            className="min-h-[44px] h-11 px-2.5 text-xs font-mono tabular-nums bg-surface border border-border rounded-xl"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setEditingDetailId(null)}
                          className="min-h-[44px]"
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(detail.id)}
                          className="min-h-[44px]"
                        >
                          {savingEdit ? "Guardando..." : "Aplicar"}
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
