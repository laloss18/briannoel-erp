"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Calendar,
  ChevronRight,
  Edit2,
  HandCoins,
  Plus,
  RefreshCw,
  Trash2,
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
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import {
  ViewModeToggle,
  useResponsiveViewMode,
} from "@/components/ui/view-mode-toggle";
import { AdvanceCard } from "@/components/payroll/advance-card";
import { PayrollKpiCards } from "@/components/payroll/payroll-kpi-cards";
import { PayrollStaffList } from "@/components/payroll/payroll-staff-list";
import { SelfServicePayrollView } from "@/components/payroll/self-service-payroll-view";
import { StaffCompensationCard } from "@/components/payroll/staff-compensation-card";
import { useSession } from "@/lib/session/session-provider";
import { buildCompensationBreakdownRows } from "@/lib/domain/payroll";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { usePayrollPage, type PayrollTabType } from "@/lib/hooks/use-payroll-page";
import type { PayrollAdvance, PayrollDetail, PayrollPeriod, Profile, Role } from "@/types";

export type { PayrollTabType };

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);

const NewPeriodModal = dynamic(
  () => import("@/components/payroll/new-period-modal").then((m) => m.NewPeriodModal),
  { ssr: false },
);
const PeriodDetailModal = dynamic(
  () => import("@/components/payroll/period-detail-modal").then((m) => m.PeriodDetailModal),
  { ssr: false },
);
const AdvanceModal = dynamic(
  () => import("@/components/payroll/advance-modal").then((m) => m.AdvanceModal),
  { ssr: false },
);
const CompensationConfigModal = dynamic(
  () => import("@/components/payroll/compensation-config-modal").then((m) => m.CompensationConfigModal),
  { ssr: false },
);
const PayoutModal = dynamic(
  () => import("@/components/payroll/payout-modal").then((m) => m.PayoutModal),
  { ssr: false },
);
const PaystubModal = dynamic(
  () => import("@/components/payroll/paystub-modal").then((m) => m.PaystubModal),
  { ssr: false },
);

const PERIOD_STATUS_LABEL = {
  borrador: "Borrador",
  aprobada: "Aprobada",
  pagada: "Pagada",
  anulada: "Anulada",
} as const;

const ADVANCE_STATUS_LABEL = {
  pendiente: "Pendiente",
  aprobado: "Aprobado",
  descontado: "Descontado",
  rechazado: "Rechazado",
} as const;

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

export default function NominasPage() {
  const { user } = useSession();
  const { formatRef } = useCurrencyRef();
  const [schemaSearch, setSchemaSearch] = useState("");
  const [schemaRoleFilter, setSchemaRoleFilter] = useState<
    "todos" | "promotor" | "cobrador" | "supervisor" | "admin"
  >("todos");
  const [advanceSearch, setAdvanceSearch] = useState("");
  const [advanceFilter, setAdvanceFilter] = useState<
    "todos" | "pendiente" | "aprobado" | "descontado"
  >("todos");
  const [advanceAccountOverrides, setAdvanceAccountOverrides] = useState<Record<string, string>>({});
  const [editingAdvance, setEditingAdvance] = useState<PayrollAdvance | null>(null);
  const [confirmDeleteAdvance, setConfirmDeleteAdvance] = useState<PayrollAdvance | null>(null);
  const [deletingAdvance, setDeletingAdvance] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [payingPeriod, setPayingPeriod] = useState<PayrollPeriod | null>(null);
  const [activePaystub, setActivePaystub] = useState<{
    period: PayrollPeriod;
    detail: PayrollDetail;
    name: string;
    returnToPeriod?: PayrollPeriod;
  } | null>(null);
  const [kpiBusy, setKpiBusy] = useState(false);

  const {
    viewMode: sueldosViewMode,
    effectiveMode: sueldosEffectiveMode,
    setViewMode: setSueldosViewMode,
  } = useResponsiveViewMode("cards");
  const {
    viewMode: advancesViewMode,
    effectiveMode: advancesEffectiveMode,
    setViewMode: setAdvancesViewMode,
  } = useResponsiveViewMode("cards");

  const {
    loading,
    activeTab,
    setActiveTab,
    periods,
    activePeriodDetails,
    selectedPeriodDetails,
    myDetailsByPeriod,
    advances,
    profiles,
    accounts,
    exchangeRate,
    showNewPeriodModal,
    setShowNewPeriodModal,
    showAdvanceModal,
    setShowAdvanceModal,
    showConfigModal,
    setShowConfigModal,
    selectedPeriod,
    setSelectedPeriod,
    loadData,
    activePeriod,
    profileMap,
    pendingAdvancesCount,
    isOwnerOrAdmin,
    isSelfService,
    handleCreatePeriod,
    handleRecalculatePeriod,
    handleCreateAdvance,
    handleSaveCompensation,
    handleDeleteCompensation,
    handleUpdateDetail,
    handleApprovePeriod,
    handleDeletePeriod,
    handleDisbursePeriod,
    handleUpdateAdvance,
    handleApproveAdvance,
    handleRejectAdvance,
    handleDeleteAdvance,
    openPeriodDetail,
  } = usePayrollPage(user);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.activo),
    [accounts],
  );
  const defaultAccount = useMemo(
    () => activeAccounts.find((a) => a.es_predeterminada) ?? activeAccounts[0] ?? null,
    [activeAccounts],
  );

  const historicalPeriods = useMemo(() => {
    if (!activePeriod) return periods;
    return periods.filter((p) => p.id !== activePeriod.id);
  }, [activePeriod, periods]);

  const filteredProfiles = useMemo(() => {
    return profiles.filter((p) => {
      if (schemaRoleFilter !== "todos") {
        if (schemaRoleFilter === "admin") {
          if (p.role !== "admin" && p.role !== "owner") return false;
        } else if (p.role !== schemaRoleFilter) {
          return false;
        }
      }
      const q = schemaSearch.trim().toLowerCase();
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q);
    });
  }, [profiles, schemaRoleFilter, schemaSearch]);

  const sueldosColumns: DataLedgerColumn<Profile>[] = [
    {
      key: "name",
      header: "Colaborador",
      render: (prof) => {
        const meta = ROLE_META[prof.role] ?? ROLE_META.promotor;
        return (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-foreground truncate">{prof.name}</span>
            <Badge tone={meta.tone} size="sm" className="shrink-0">
              {meta.label}
            </Badge>
          </div>
        );
      },
    },
    {
      key: "base",
      header: "Base",
      align: "right",
      render: (prof) => (
        <span className="font-mono tabular-nums font-bold text-foreground">
          {prof.compensation ? formatRef(prof.compensation.baseSalaryUsd) : "—"}
        </span>
      ),
    },
    {
      key: "sales",
      header: "Ventas",
      render: (prof) => {
        const salesRows = buildCompensationBreakdownRows(
          prof.role,
          prof.compensation,
          formatRef,
        ).filter((r) => r.category === "ventas");
        if (salesRows.length === 0) return <span className="text-subtle">—</span>;
        return (
          <span className="font-mono tabular-nums font-semibold text-foreground">
            {salesRows.map((r) => r.tableText).join(" · ")}
          </span>
        );
      },
    },
    {
      key: "collections",
      header: "Cobranza",
      render: (prof) => {
        const collectionRows = buildCompensationBreakdownRows(
          prof.role,
          prof.compensation,
          formatRef,
        ).filter((r) => r.category === "cobranza");
        if (collectionRows.length === 0) return <span className="text-subtle">—</span>;
        return (
          <span className="font-mono tabular-nums font-semibold text-foreground">
            {collectionRows.map((r) => r.tableText).join(" · ")}
          </span>
        );
      },
    },
    {
      key: "bonuses",
      header: "Bonos",
      align: "right",
      render: (prof) => {
        const bonusRows = buildCompensationBreakdownRows(
          prof.role,
          prof.compensation,
          formatRef,
        ).filter((r) => r.category === "bono");
        if (bonusRows.length === 0) return <span className="text-subtle">—</span>;
        return (
          <span className="font-mono tabular-nums font-bold text-success">
            {bonusRows.map((r) => r.tableText).join(" · ")}
          </span>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Spinner className="w-7 h-7 text-primary" />
        <p className="text-xs text-muted font-medium">Cargando nóminas e incentivos...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-5xl mx-auto pb-36 sm:pb-28">
      <PageHeader
        title="Nómina"
        subtitle={
          isSelfService
            ? "Tus recibos de pago y solicitud de anticipos"
            : "Pagos, comisiones y anticipos del equipo"
        }
        actions={
          isOwnerOrAdmin ? (
            <div className="hidden md:flex items-center gap-2">
              {activeTab === "ciclos" && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setShowNewPeriodModal(true)}
                  className="min-h-[40px] px-4 gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden />
                  <span>Nuevo Pago</span>
                </Button>
              )}
              {activeTab === "adelantos" && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setShowAdvanceModal(true)}
                  className="min-h-[40px] px-4 gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden />
                  <span>Nuevo Anticipo</span>
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      <div className="scroll-fade-x -mx-1 px-1">
        <CapsuleToggle<PayrollTabType>
          size="sm"
          fullWidth
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel="Secciones de nómina"
          options={
            isSelfService
              ? [
                  { value: "ciclos", label: "Mis Pagos" },
                  {
                    value: "adelantos",
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <span>Mis Anticipos</span>
                        {pendingAdvancesCount > 0 && (
                          <Badge tone="warning" size="micro" className="font-mono tabular-nums">
                            {pendingAdvancesCount}
                          </Badge>
                        )}
                      </span>
                    ),
                  },
                  { value: "esquemas", label: "Mi Sueldo" },
                ]
              : [
                  { value: "ciclos", label: `Pagos (${periods.length})` },
                  {
                    value: "adelantos",
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <span>Anticipos</span>
                        {pendingAdvancesCount > 0 && (
                          <Badge tone="warning" size="micro" className="font-mono tabular-nums">
                            {pendingAdvancesCount}
                          </Badge>
                        )}
                      </span>
                    ),
                  },
                  { value: "esquemas", label: `Sueldos (${profiles.length})` },
                ]
          }
        />
      </div>

      {activeTab === "ciclos" && (
        <div className="flex flex-col gap-4">
          {isSelfService ? (
            <SelfServicePayrollView
              collaboratorName={user?.name ?? "Colaborador"}
              periods={periods}
              myDetailsByPeriod={myDetailsByPeriod}
              exchangeRate={exchangeRate}
              onOpenPaystub={(period, detail) =>
                setActivePaystub({
                  period,
                  detail,
                  name: user?.name ?? "Colaborador",
                })
              }
              onRequestAdvance={() => setShowAdvanceModal(true)}
            />
          ) : (
            <>
              <PayrollKpiCards
                currentPeriod={activePeriod}
                activeDetails={activePeriodDetails}
                totalStaffCount={profiles.length}
                exchangeRate={exchangeRate}
                pendingAdvancesCount={pendingAdvancesCount}
                isOwnerOrAdmin={isOwnerOrAdmin}
                isBusy={kpiBusy}
                onNewPeriod={() => setShowNewPeriodModal(true)}
                onApprove={async (periodId) => {
                  try {
                    setKpiBusy(true);
                    await handleApprovePeriod(periodId);
                  } finally {
                    setKpiBusy(false);
                  }
                }}
                onRecalculate={async (periodId) => {
                  try {
                    setKpiBusy(true);
                    await handleRecalculatePeriod(periodId);
                  } finally {
                    setKpiBusy(false);
                  }
                }}
                onDelete={async (periodId) => {
                  try {
                    setKpiBusy(true);
                    await handleDeletePeriod(periodId);
                  } finally {
                    setKpiBusy(false);
                  }
                }}
                onPay={(period) => setPayingPeriod(period)}
                onViewReceipts={(period) => openPeriodDetail(period)}
              />

              {activePeriod && (
                <PayrollStaffList
                  period={activePeriod}
                  details={activePeriodDetails}
                  profileMap={profileMap}
                  canEdit={isOwnerOrAdmin && activePeriod.estado === "borrador"}
                  collapsibleOnMobile={true}
                  onSelectPaystub={(detail, name) =>
                    setActivePaystub({ period: activePeriod, detail, name })
                  }
                  onUpdateDetail={handleUpdateDetail}
                />
              )}

              <div className="flex items-center justify-between pt-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Historial de Pagos
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={loadData}
                  className="min-h-[44px] sm:min-h-[36px] text-xs text-primary hover:bg-primary-soft/60 gap-1.5 font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden />
                  <span>Actualizar</span>
                </Button>
              </div>

              <div className="flex flex-col gap-2.5">
                {historicalPeriods.length === 0 ? (
                  <Card className="p-6 text-center text-xs text-muted rounded-2xl">
                    {activePeriod
                      ? "No hay pagos anteriores registrados fuera del período actual."
                      : "No hay períodos de nómina registrados. Crea uno nuevo para liquidar la semana o quincena."}
                  </Card>
                ) : (
                  historicalPeriods.map((period) => (
                    <Card
                      key={period.id}
                      onClick={() => openPeriodDetail(period)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openPeriodDetail(period);
                        }
                      }}
                      className="p-4 bg-surface border border-border/80 rounded-2xl shadow-card hover:border-border-strong transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                            period.estado === "pagada"
                              ? "bg-success-soft text-success border border-success-border"
                              : period.estado === "aprobada"
                                ? "bg-primary-soft text-primary border border-primary-border"
                                : "bg-warning-soft text-warning border border-warning-border"
                          }`}
                        >
                          <Calendar className="w-5 h-5" aria-hidden />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <h4 className="text-sm font-bold text-foreground shrink-0 font-mono tabular-nums truncate">
                              {period.codigo}
                            </h4>
                            <Badge
                              tone={
                                period.estado === "pagada"
                                  ? "success"
                                  : period.estado === "aprobada"
                                    ? "primary"
                                    : "warning"
                              }
                              size="sm"
                              className="shrink-0"
                            >
                              {PERIOD_STATUS_LABEL[period.estado] ?? period.estado}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted font-mono tabular-nums whitespace-nowrap truncate mt-0.5">
                            {period.fecha_inicio} al {period.fecha_fin} ·{" "}
                            <strong className="capitalize font-sans text-foreground/90">
                              {period.tipo_periodo}
                            </strong>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-2">
                        <div>
                          <p className="text-sm font-bold text-foreground font-mono tabular-nums">
                            {formatRef(period.total_pagar_usd)}
                          </p>
                          {period.total_comisiones_usd > 0 && (
                            <p className="text-xs text-success font-mono tabular-nums font-medium">
                              +{formatRef(period.total_comisiones_usd)} comis.
                            </p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted" aria-hidden />
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "adelantos" && (() => {
        const qAdv = advanceSearch.trim().toLowerCase();
        const filteredAdvances = advances.filter((a) => {
          if (advanceFilter !== "todos" && a.estado !== advanceFilter) return false;
          if (!qAdv) return true;
          const profName = profileMap.get(a.colaborador_id)?.name.toLowerCase() ?? "";
          return profName.includes(qAdv) || a.motivo.toLowerCase().includes(qAdv);
        });
        const pendingTotalUsd = advances
          .filter((a) => a.estado === "pendiente")
          .reduce((s, a) => s + a.monto_usd, 0);
        const approvedTotalUsd = advances
          .filter((a) => a.estado === "aprobado")
          .reduce((s, a) => s + (a.saldo_restante_usd ?? a.monto_usd), 0);

        const advanceColumns: DataLedgerColumn<PayrollAdvance>[] = [
          {
            key: "staff",
            header: "Colaborador",
            render: (adv) => (
              <span className="font-bold text-foreground">
                {profileMap.get(adv.colaborador_id)?.name ?? "Colaborador"}
              </span>
            ),
          },
          {
            key: "reason",
            header: "Motivo",
            render: (adv) => <span className="text-muted truncate">{adv.motivo}</span>,
          },
          {
            key: "date",
            header: "Fecha",
            render: (adv) => (
              <span className="font-mono tabular-nums text-muted">{adv.fecha_solicitud}</span>
            ),
          },
          {
            key: "status",
            header: "Estado",
            render: (adv) => (
              <Badge
                tone={
                  adv.estado === "descontado"
                    ? "neutral"
                    : adv.estado === "aprobado"
                      ? "success"
                      : adv.estado === "pendiente"
                        ? "warning"
                        : "danger"
                }
                size="sm"
              >
                {ADVANCE_STATUS_LABEL[adv.estado] ?? adv.estado}
              </Badge>
            ),
          },
          {
            key: "amount",
            header: "Monto / Restante",
            align: "right",
            render: (adv) => {
              const rem = adv.saldo_restante_usd ?? adv.monto_usd;
              const isPartial = adv.estado === "aprobado" && rem < adv.monto_usd - 0.01;
              return (
                <div className="text-right">
                  <span className="font-mono tabular-nums font-bold text-danger block">
                    -{formatRef(adv.monto_usd)}
                  </span>
                  {isPartial && (
                    <span className="text-xs font-mono tabular-nums text-muted">
                      Rest. {formatRef(rem)}
                    </span>
                  )}
                </div>
              );
            },
          },
          ...(isOwnerOrAdmin
            ? [
                {
                  key: "actions",
                  header: "Acciones",
                  align: "right" as const,
                  render: (adv: PayrollAdvance) => {
                    const staffName = profileMap.get(adv.colaborador_id)?.name ?? "Colaborador";
                    if (adv.estado === "pendiente") {
                      return (
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="secondary"
                            size="compact"
                            onClick={() => handleRejectAdvance(adv.id)}
                            className="text-danger"
                          >
                            Rechazar
                          </Button>
                          <Button
                            type="button"
                            variant="success"
                            size="compact"
                            onClick={() => handleApproveAdvance(adv.id, defaultAccount?.id)}
                          >
                            Aprobar
                          </Button>
                          <button
                            type="button"
                            onClick={() => setEditingAdvance(adv)}
                            aria-label={`Editar anticipo de ${staffName}`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-primary-soft/60 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAdvance(adv)}
                            aria-label={`Eliminar anticipo de ${staffName}`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-danger hover:bg-danger-soft/70 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden />
                          </button>
                        </div>
                      );
                    }
                    if (adv.estado === "aprobado") {
                      return (
                        <div className="inline-flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingAdvance(adv)}
                            aria-label={`Editar anticipo de ${staffName}`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-primary-soft/60 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden />
                          </button>
                        </div>
                      );
                    }
                    if (adv.estado === "rechazado") {
                      return (
                        <div className="inline-flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAdvance(adv)}
                            aria-label={`Eliminar anticipo de ${staffName}`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-danger hover:bg-danger-soft/70 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden />
                          </button>
                        </div>
                      );
                    }
                    return <span className="text-subtle">—</span>;
                  },
                },
              ]
            : []),
        ];

        return (
          <div className="flex flex-col gap-3.5">
            {/* Hero Summary Card (homogenized with Pagos tab) */}
            <Card className="p-4 sm:p-5 bg-surface border border-border/80 shadow-card rounded-2xl flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-warning-soft text-warning flex items-center justify-center shrink-0">
                    <HandCoins className="w-5 h-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted truncate">
                      {isSelfService ? "Mis Anticipos" : "Resumen de Anticipos"}
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      {advances.length} registros en total
                    </p>
                  </div>
                </div>
                {isSelfService && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => setShowAdvanceModal(true)}
                    className="min-h-[40px] px-3.5 gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" aria-hidden />
                    <span>Pedir Anticipo</span>
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border/50 text-xs">
                <div className="min-w-0">
                  <p className="text-muted font-medium truncate">Pendientes por aprobar</p>
                  <p className="mt-0.5 text-xl font-extrabold text-warning font-mono tabular-nums">
                    {formatRef(pendingTotalUsd)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-muted font-medium truncate">Aprobados por descontar</p>
                  <p className="mt-0.5 text-xl font-extrabold text-foreground font-mono tabular-nums">
                    {formatRef(approvedTotalUsd)}
                  </p>
                </div>
              </div>
            </Card>

            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Listado de Anticipos ({filteredAdvances.length})
              </h3>
              <ViewModeToggle value={advancesViewMode} onChange={setAdvancesViewMode} />
            </div>

            <div className="flex flex-col gap-2">
              <FilterSearchBar
                value={advanceSearch}
                onChange={setAdvanceSearch}
                placeholder="Buscar por colaborador o motivo..."
                searchAriaLabel="Buscar anticipos"
              />
              <div className="scroll-fade-x -mx-1 px-1">
                <CapsuleToggle<"todos" | "pendiente" | "aprobado" | "descontado">
                  size="sm"
                  value={advanceFilter}
                  onChange={setAdvanceFilter}
                  ariaLabel="Filtrar anticipos"
                  className="w-max min-w-full"
                  options={[
                    { value: "todos", label: `Todos (${advances.length})` },
                    {
                      value: "pendiente",
                      label: `Pendientes (${advances.filter((a) => a.estado === "pendiente").length})`,
                    },
                    {
                      value: "aprobado",
                      label: `Aprobados (${advances.filter((a) => a.estado === "aprobado").length})`,
                    },
                    {
                      value: "descontado",
                      label: `Descontados (${advances.filter((a) => a.estado === "descontado").length})`,
                    },
                  ]}
                />
              </div>
            </div>

            {filteredAdvances.length === 0 ? (
              <Card className="p-8 text-center text-xs text-muted rounded-2xl">
                No hay anticipos en esta vista.
              </Card>
            ) : advancesEffectiveMode === "table" ? (
              <DataLedgerTable
                columns={advanceColumns}
                rows={filteredAdvances}
                getRowKey={(a) => a.id}
                ariaLabel="Tabla de anticipos de nómina"
              />
            ) : (
              <div className="flex flex-col gap-2.5">
                {filteredAdvances.map((adv) => {
                  const prof = profileMap.get(adv.colaborador_id);
                  const name = prof ? prof.name : "Colaborador";
                  const chosenAccountId =
                    advanceAccountOverrides[adv.id] ?? defaultAccount?.id ?? "";
                  const chosenAccount =
                    activeAccounts.find((a) => a.id === chosenAccountId) ?? defaultAccount;

                  return (
                    <AdvanceCard
                      key={adv.id}
                      advance={adv}
                      collaboratorName={name}
                      isOwnerOrAdmin={isOwnerOrAdmin}
                      chosenAccount={chosenAccount}
                      canCycleAccount={activeAccounts.length > 1}
                      onCycleAccount={() => {
                        if (!chosenAccount) return;
                        const currentIdx = activeAccounts.findIndex(
                          (a) => a.id === chosenAccount.id,
                        );
                        const next = activeAccounts[(currentIdx + 1) % activeAccounts.length];
                        if (next) {
                          setAdvanceAccountOverrides((prev) => ({
                            ...prev,
                            [adv.id]: next.id,
                          }));
                        }
                      }}
                      onEdit={(target) => setEditingAdvance(target)}
                      onDelete={(target) => setConfirmDeleteAdvance(target)}
                      onApprove={(advanceId, accountId) =>
                        handleApproveAdvance(advanceId, accountId)
                      }
                      onReject={(advanceId) => handleRejectAdvance(advanceId)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {activeTab === "esquemas" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              {isSelfService
                ? "Mi Esquema de Sueldo"
                : `Sueldos y Comisiones (${profiles.length})`}
            </h3>
            <div className="flex items-center gap-2">
              {!isSelfService && (
                <ViewModeToggle value={sueldosViewMode} onChange={setSueldosViewMode} />
              )}
            </div>
          </div>

          {!isSelfService && (
            <div className="flex flex-col gap-2">
              <FilterSearchBar
                value={schemaSearch}
                onChange={setSchemaSearch}
                placeholder="Buscar colaborador o rol..."
                searchAriaLabel="Buscar colaborador en sueldos"
              />
              <div className="scroll-fade-x -mx-1 px-1">
                <CapsuleToggle<"todos" | "promotor" | "cobrador" | "supervisor" | "admin">
                  size="sm"
                  value={schemaRoleFilter}
                  onChange={setSchemaRoleFilter}
                  ariaLabel="Filtrar sueldos por rol"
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
            </div>
          )}

          {!isSelfService && sueldosEffectiveMode === "table" ? (
            <DataLedgerTable
              columns={sueldosColumns}
              rows={filteredProfiles}
              getRowKey={(p) => p.id}
              ariaLabel="Tabla de sueldos y comisiones del equipo"
              onRowClick={
                isOwnerOrAdmin
                  ? (prof) => {
                      setEditingProfileId(prof.id);
                      setShowConfigModal(true);
                    }
                  : undefined
              }
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredProfiles.map((prof) => (
                <StaffCompensationCard
                  key={prof.id}
                  profile={prof}
                  onEdit={
                    isOwnerOrAdmin
                      ? (profileId) => {
                          setEditingProfileId(profileId);
                          setShowConfigModal(true);
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {showNewPeriodModal && (
        <NewPeriodModal
          open={true}
          onClose={() => setShowNewPeriodModal(false)}
          onSubmit={handleCreatePeriod}
          profiles={profiles}
          currentUserId={user?.id || ""}
        />
      )}

      {(showAdvanceModal || editingAdvance) && (
        <AdvanceModal
          key={editingAdvance?.id ?? "new-advance"}
          open={true}
          onClose={() => {
            setShowAdvanceModal(false);
            setEditingAdvance(null);
          }}
          onSubmit={handleCreateAdvance}
          onUpdate={handleUpdateAdvance}
          editingAdvance={editingAdvance}
          profiles={profiles}
          accounts={accounts}
          exchangeRate={exchangeRate}
          currentUserId={user?.id || ""}
          isApprover={isOwnerOrAdmin}
        />
      )}

      {showConfigModal && (
        <CompensationConfigModal
          key={editingProfileId ?? "default"}
          open={true}
          onClose={() => {
            setShowConfigModal(false);
            setEditingProfileId(null);
          }}
          profiles={profiles}
          initialProfileId={editingProfileId ?? undefined}
          onSave={handleSaveCompensation}
          onDelete={isOwnerOrAdmin ? handleDeleteCompensation : undefined}
        />
      )}

      {selectedPeriod && (
        <PeriodDetailModal
          open={true}
          onClose={() => setSelectedPeriod(null)}
          period={selectedPeriod}
          details={selectedPeriodDetails}
          profileMap={profileMap}
          exchangeRate={exchangeRate}
          isOwnerOrAdmin={isOwnerOrAdmin}
          onUpdateDetail={handleUpdateDetail}
          onRecalculatePeriod={handleRecalculatePeriod}
          onApprovePeriod={handleApprovePeriod}
          onDeletePeriod={handleDeletePeriod}
          onRequestPay={(period) => {
            setSelectedPeriod(null);
            setPayingPeriod(period);
          }}
          onSelectPaystub={(detail, name) => {
            const origin = selectedPeriod;
            setSelectedPeriod(null);
            setActivePaystub({
              period: origin,
              detail,
              name,
              returnToPeriod: origin,
            });
          }}
        />
      )}

      {activePaystub && (
        <PaystubModal
          open={true}
          onClose={() => setActivePaystub(null)}
          onBack={
            activePaystub.returnToPeriod
              ? () => {
                  const backPeriod = activePaystub.returnToPeriod!;
                  setActivePaystub(null);
                  openPeriodDetail(backPeriod);
                }
              : undefined
          }
          period={activePaystub.period}
          detail={activePaystub.detail}
          collaboratorName={activePaystub.name}
        />
      )}

      {payingPeriod && (
        <PayoutModal
          open={true}
          onClose={() => setPayingPeriod(null)}
          onSubmit={async (input) => {
            await handleDisbursePeriod(input);
            setPayingPeriod(null);
          }}
          period={payingPeriod}
          accounts={accounts}
          exchangeRate={exchangeRate}
          currentUserId={user?.id || ""}
        />
      )}

      <Modal
        open={Boolean(confirmDeleteAdvance)}
        onClose={() => {
          if (!deletingAdvance) setConfirmDeleteAdvance(null);
        }}
        title="Eliminar anticipo"
      >
        {confirmDeleteAdvance && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted leading-relaxed">
              ¿Eliminar el anticipo de{" "}
              <strong className="text-foreground">
                {profileMap.get(confirmDeleteAdvance.colaborador_id)?.name ?? "este colaborador"}
              </strong>{" "}
              por{" "}
              <strong className="font-mono tabular-nums text-danger">
                {formatRef(confirmDeleteAdvance.monto_usd)}
              </strong>
              ? Esta acción no afecta el saldo de ninguna caja.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/60">
              <Button
                type="button"
                variant="secondary"
                size="md"
                className="min-h-[44px]"
                disabled={deletingAdvance}
                onClick={() => setConfirmDeleteAdvance(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                className="min-h-[44px]"
                disabled={deletingAdvance}
                onClick={async () => {
                  try {
                    setDeletingAdvance(true);
                    await handleDeleteAdvance(confirmDeleteAdvance.id);
                    setConfirmDeleteAdvance(null);
                  } finally {
                    setDeletingAdvance(false);
                  }
                }}
              >
                {deletingAdvance ? "Eliminando..." : "Eliminar"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
