"use client";

import dynamic from "next/dynamic";
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  HandCoins,
  Plus,
  RefreshCw,
  Sliders,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import { PayrollKpiCards } from "@/components/payroll/payroll-kpi-cards";
import { useSession } from "@/lib/session/session-provider";
import { formatUsd } from "@/lib/utils/format";
import { usePayrollPage, type PayrollTabType } from "@/lib/hooks/use-payroll-page";

export type { PayrollTabType };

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

export default function NominasPage() {
  const { user } = useSession();

  const {
    loading,
    activeTab,
    setActiveTab,
    periods,
    details,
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
    handleCreatePeriod,
    handleCreateAdvance,
    handleSaveCompensation,
    handleUpdateDetail,
    handleApprovePeriod,
    handleDisbursePeriod,
    handleApproveAdvance,
    handleRejectAdvance,
    openPeriodDetail,
  } = usePayrollPage(user);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Spinner className="w-7 h-7 text-blue-600" />
        <p className="text-xs text-slate-700 font-medium">Cargando nóminas e incentivos...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-2xl mx-auto pb-28">
      <div className="flex flex-col gap-2">
        <PageHeader title="Nóminas y Comisiones" />
        <p className="text-xs text-slate-700">
          Compensación híbrida en ruta: salario base, comisiones por venta y cobranza, anticipos y dispersión de caja.
        </p>
      </div>

      <div className="hidden md:flex flex-col sm:flex-row gap-2">
        {isOwnerOrAdmin && (
          <Button
            type="button"
            onClick={() => setShowNewPeriodModal(true)}
            className="w-full sm:w-auto h-11 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Período</span>
          </Button>
        )}

        <div className="grid grid-cols-2 gap-2 flex-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowAdvanceModal(true)}
            className="h-11 text-xs font-semibold rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
          >
            <HandCoins className="w-4 h-4 text-amber-600" />
            <span>Pedir Anticipo</span>
          </Button>

          {isOwnerOrAdmin && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfigModal(true)}
              className="h-11 text-xs font-semibold rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <Sliders className="w-4 h-4 text-purple-600" />
              <span>Esquemas</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => setActiveTab("ciclos")}
          className={`py-2 px-1 text-center rounded-xl text-xs font-semibold transition-all ${
            activeTab === "ciclos"
              ? "bg-white text-blue-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Ciclos ({periods.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("adelantos")}
          className={`py-2 px-1 text-center rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
            activeTab === "adelantos"
              ? "bg-white text-blue-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <span>Anticipos</span>
          {pendingAdvancesCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center font-bold">
              {pendingAdvancesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("esquemas")}
          className={`py-2 px-1 text-center rounded-xl text-xs font-semibold transition-all ${
            activeTab === "esquemas"
              ? "bg-white text-blue-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Esquemas ({profiles.length})
        </button>
      </div>

      {activeTab === "ciclos" && (
        <div className="flex flex-col gap-4">
          <PayrollKpiCards
            currentPeriod={activePeriod}
            totalStaffCount={profiles.length}
            exchangeRate={exchangeRate}
            pendingAdvancesCount={pendingAdvancesCount}
          />

          <div className="flex items-center justify-between pt-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Historial de Períodos
            </h3>
            <button
              type="button"
              onClick={loadData}
              className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1 font-medium"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Actualizar</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {periods.length === 0 ? (
              <Card className="p-8 text-center text-xs text-slate-700">
                No hay períodos de nómina registrados. Cree uno nuevo para liquidar la semana o quincena.
              </Card>
            ) : (
              periods.map((period) => (
                <Card
                  key={period.id}
                  onClick={() => openPeriodDetail(period)}
                  className="p-4 bg-white border border-slate-200/90 rounded-2xl hover:border-blue-400 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                        period.estado === "pagada"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : period.estado === "aprobada"
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      <Calendar className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {period.codigo}
                        </h4>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            period.estado === "pagada"
                              ? "bg-emerald-100 text-emerald-800"
                              : period.estado === "aprobada"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {period.estado}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        {period.fecha_inicio} al {period.fecha_fin} •{" "}
                        <strong className="capitalize">{period.tipo_periodo}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex items-center gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {formatUsd(period.total_pagar_usd)}
                      </p>
                      <p className="text-xs text-slate-700">
                        Comis: +{formatUsd(period.total_comisiones_usd)}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-700" />
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "adelantos" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Anticipos de Sueldo y Préstamos
            </h3>
            <Button
              type="button"
              size="sm"
              onClick={() => setShowAdvanceModal(true)}
              className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Solicitar
            </Button>
          </div>

          <div className="flex flex-col gap-2.5">
            {advances.length === 0 ? (
              <Card className="p-8 text-center text-xs text-slate-700">
                No hay anticipos ni préstamos registrados.
              </Card>
            ) : (
              advances.map((adv) => {
                const prof = profileMap.get(adv.colaborador_id);
                const name = prof ? prof.name : "Colaborador";

                return (
                  <Card
                    key={adv.id}
                    className="p-3.5 bg-white border border-slate-200/90 rounded-2xl flex flex-col gap-2 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900">{name}</h4>
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                              adv.estado === "descontado"
                                ? "bg-slate-100 text-slate-700"
                                : adv.estado === "aprobado"
                                ? "bg-emerald-100 text-emerald-800"
                                : adv.estado === "pendiente"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {adv.estado}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5 font-medium">
                          {adv.motivo}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold text-rose-700">
                          -{formatUsd(adv.monto_usd)}
                        </p>
                        <p className="text-xs text-slate-700">{adv.fecha_solicitud}</p>
                      </div>
                    </div>

                    {isOwnerOrAdmin && adv.estado === "pendiente" && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRejectAdvance(adv.id)}
                          className="h-8 text-xs text-rose-700 hover:bg-rose-50 rounded-lg px-3"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          Rechazar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleApproveAdvance(adv.id)}
                          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Aprobar Anticipo
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeTab === "esquemas" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Esquemas Salariales por Colaborador
            </h3>
            {isOwnerOrAdmin && (
              <Button
                type="button"
                size="sm"
                onClick={() => setShowConfigModal(true)}
                className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3"
              >
                <Sliders className="w-3.5 h-3.5 mr-1" />
                Editar Esquema
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {profiles.map((prof) => {
              const comp = prof.compensation;
              return (
                <Card
                  key={prof.id}
                  className="p-3.5 bg-white border border-slate-200/90 rounded-2xl flex flex-col gap-2 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{prof.name}</h4>
                      <p className="text-xs text-slate-700 capitalize font-medium">
                        Rol: {prof.role} • Tel: {prof.phone}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900">
                        Base: {formatUsd(comp?.baseSalaryUsd ?? 0)}
                      </p>
                      <span className="text-xs text-slate-700 font-medium">por ciclo</span>
                    </div>
                  </div>

                  <div className="text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex flex-col gap-1 text-slate-700">
                    <div className="flex justify-between">
                      <span>Ventas:</span>
                      <strong className="text-slate-800">
                        {comp?.salesCommissionType === "fixed_per_package"
                          ? `$${comp.salesCommissionValue} / paquete entregado`
                          : comp?.salesCommissionType === "percentage"
                          ? `${comp.salesCommissionValue}% de subtotal entregado`
                          : "Sin comisiones de venta"}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Cobranzas:</span>
                      <strong className="text-slate-800">
                        {comp?.collectionsCommissionType === "percentage"
                          ? `${comp.collectionsCommissionValue}% de cobranza verificada`
                          : comp?.collectionsCommissionType === "daily_rate"
                          ? `$${comp.collectionsDailyRateUsd}/día trabajado`
                          : comp?.collectionsCommissionType === "hybrid"
                          ? `${comp.collectionsCommissionValue}% cobrado + $${comp.collectionsDailyRateUsd}/día`
                          : "Sin comisiones de cobro"}
                      </strong>
                    </div>
                    {comp?.bppBonusThreshold != null && comp?.bppBonusUsd != null && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Bono BPP ({comp.bppBonusThreshold}%):</span>
                        <strong>+${comp.bppBonusUsd} USD</strong>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {showNewPeriodModal && (
        <NewPeriodModal
          open={true}
          onClose={() => setShowNewPeriodModal(false)}
          onSubmit={handleCreatePeriod}
          currentUserId={user?.id || ""}
        />
      )}

      {showAdvanceModal && (
        <AdvanceModal
          open={true}
          onClose={() => setShowAdvanceModal(false)}
          onSubmit={handleCreateAdvance}
          profiles={profiles}
          currentUserId={user?.id || ""}
          isApprover={isOwnerOrAdmin}
        />
      )}

      {showConfigModal && (
        <CompensationConfigModal
          open={true}
          onClose={() => setShowConfigModal(false)}
          profiles={profiles}
          onSave={handleSaveCompensation}
        />
      )}

      {selectedPeriod && (
        <PeriodDetailModal
          open={true}
          onClose={() => setSelectedPeriod(null)}
          period={selectedPeriod}
          details={details}
          profiles={profiles}
          accounts={accounts}
          exchangeRate={exchangeRate}
          currentUserId={user?.id || ""}
          isOwnerOrAdmin={isOwnerOrAdmin}
          onUpdateDetail={handleUpdateDetail}
          onApprovePeriod={handleApprovePeriod}
          onDisbursePeriod={handleDisbursePeriod}
        />
      )}
    </div>
  );
}
