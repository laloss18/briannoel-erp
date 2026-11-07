"use client";

import { useMemo, useState } from "react";
import { Edit2, FileText, UserCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PaystubModal } from "@/components/payroll/paystub-modal";
import { PayoutModal } from "@/components/payroll/payout-modal";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { DisbursePayrollInput } from "@/lib/data/provider";
import type { CashAccount, PayrollDetail, PayrollPeriod, Profile } from "@/types";

interface PeriodDetailModalProps {
  open: boolean;
  onClose: () => void;
  period: PayrollPeriod;
  details: PayrollDetail[];
  profiles: Profile[];
  accounts: CashAccount[];
  exchangeRate: number;
  currentUserId: string;
  isOwnerOrAdmin: boolean;
  onUpdateDetail: (id: string, patch: Partial<PayrollDetail>) => Promise<void>;
  onApprovePeriod: (id: string) => Promise<void>;
  onDisbursePeriod: (input: DisbursePayrollInput) => Promise<void>;
}

export function PeriodDetailModal({
  open,
  onClose,
  period,
  details,
  profiles,
  accounts,
  exchangeRate,
  currentUserId,
  isOwnerOrAdmin,
  onUpdateDetail,
  onApprovePeriod,
  onDisbursePeriod,
}: PeriodDetailModalProps) {
  const [selectedPaystub, setSelectedPaystub] = useState<{
    detail: PayrollDetail;
    name: string;
  } | null>(null);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [editingDetailId, setEditingDetailId] = useState<string | null>(null);
  const [editBonos, setEditBonos] = useState("");
  const [editDeducciones, setEditDeducciones] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [approving, setApproving] = useState(false);

  const profileMap = useMemo(() => {
    return new Map(profiles.map((p) => [p.id, p]));
  }, [profiles]);

  function startEdit(detail: PayrollDetail) {
    setEditingDetailId(detail.id);
    setEditBonos(detail.bonos_usd.toString());
    setEditDeducciones(detail.deducciones_usd.toString());
  }

  async function handleSaveEdit(detailId: string) {
    try {
      setSavingEdit(true);
      await onUpdateDetail(detailId, {
        bonos_usd: parseFloat(editBonos) || 0,
        deducciones_usd: parseFloat(editDeducciones) || 0,
      });
      setEditingDetailId(null);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleApprove() {
    try {
      setApproving(true);
      await onApprovePeriod(period.id);
    } finally {
      setApproving(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={`Liquidación ${period.codigo} (${period.tipo_periodo})`}
        className="max-w-2xl"
      >
        <div className="flex flex-col gap-4 max-h-[75vh] overflow-y-auto pr-1">
          {/* Header Summary */}
          <div className="p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50/50 border border-blue-200/80 rounded-2xl flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-900/80">
                Total a Pagar del Período
              </p>
              <h3 className="text-2xl font-bold text-slate-900">
                {formatUsd(period.total_pagar_usd)}
              </h3>
              <p className="text-xs text-slate-700 font-medium">
                ≈ {formatVes(period.total_pagar_usd * exchangeRate)} (@ Bs {exchangeRate.toFixed(2)})
              </p>
            </div>
            <div className="text-right flex flex-col items-end gap-1.5">
              <span
                className={`text-[10px] font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                  period.estado === "pagada"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                    : period.estado === "aprobada"
                    ? "bg-blue-100 text-blue-800 border border-blue-200"
                    : "bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                {period.estado}
              </span>
              <p className="text-[11px] text-slate-700">
                {period.fecha_inicio} al {period.fecha_fin}
              </p>
            </div>
          </div>

          {/* Collaborators List */}
          <div className="flex flex-col gap-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Desglose por Colaborador ({details.length})
            </h4>

            {details.map((detail) => {
              const prof = profileMap.get(detail.colaborador_id);
              const name = prof ? prof.name : "Colaborador";
              const isEditing = editingDetailId === detail.id;

              return (
                <div
                  key={detail.id}
                  className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col gap-2.5 transition-all hover:border-slate-300"
                >
                  {/* Top line: Name, role badge, paystub button */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h5 className="text-xs font-bold text-slate-900 truncate">{name}</h5>
                        <span className="text-[10px] text-slate-700 capitalize font-medium">
                          {detail.rol}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedPaystub({ detail, name })}
                        className="h-8 px-2.5 text-[11px] text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Recibo</span>
                      </Button>

                      {isOwnerOrAdmin && period.estado !== "pagada" && !isEditing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(detail)}
                          className="h-8 w-8 p-0 text-slate-600 hover:text-slate-800 rounded-lg"
                          title="Ajustar bonos o retenciones"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Financial breakdown row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-700 block">Base:</span>
                      <span className="font-medium text-slate-900">
                        {formatUsd(detail.salario_base_usd)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-700 block">Comisiones:</span>
                      <span className="font-medium text-emerald-700">
                        +{formatUsd(detail.comisiones_ventas_usd + detail.comisiones_cobranza_usd)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-700 block">Anticipos:</span>
                      <span className="font-medium text-rose-700">
                        {detail.adelantos_usd > 0 ? `-${formatUsd(detail.adelantos_usd)}` : "$0.00"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-blue-900/80 block">
                        Neto a Cobrar:
                      </span>
                      <span className="font-bold text-slate-900 text-sm">
                        {formatUsd(detail.neto_pagar_usd)}
                      </span>
                    </div>
                  </div>

                  {/* Inline edit mode for bonos / retenciones */}
                  {isEditing && (
                    <div className="p-3 bg-blue-50/50 border border-blue-200/80 rounded-xl flex flex-col gap-2 mt-1">
                      <p className="text-[11px] font-semibold text-blue-900">
                        Ajustar Bonificaciones y Deducciones
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-700 block mb-0.5">
                            Bonos ($ USD)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            value={editBonos}
                            onChange={(e) => setEditBonos(e.target.value)}
                            className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-700 block mb-0.5">
                            Deducciones ($ USD)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            value={editDeducciones}
                            onChange={(e) => setEditDeducciones(e.target.value)}
                            className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-1.5 pt-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingDetailId(null)}
                          className="h-7 text-[11px] px-2.5"
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(detail.id)}
                          className="h-7 text-[11px] px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                        >
                          {savingEdit ? "Guardando..." : "Aplicar"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Actions Bar */}
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-10 text-xs px-4 rounded-xl border-slate-200"
            >
              Cerrar
            </Button>

            <div className="flex items-center gap-2">
              {isOwnerOrAdmin && period.estado === "borrador" && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={approving}
                  onClick={handleApprove}
                  className="h-10 text-xs px-4 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{approving ? "Aprobando..." : "Aprobar Período"}</span>
                </Button>
              )}

              {isOwnerOrAdmin && period.estado !== "pagada" && (
                <Button
                  type="button"
                  onClick={() => setShowPayoutModal(true)}
                  className="h-10 text-xs px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shadow-xs"
                >
                  <Wallet className="w-4 h-4" />
                  <span>Pagar y Dispersar</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* Nested Paystub Modal */}
      {selectedPaystub && (
        <PaystubModal
          open={true}
          onClose={() => setSelectedPaystub(null)}
          period={period}
          detail={selectedPaystub.detail}
          collaboratorName={selectedPaystub.name}
        />
      )}

      {/* Nested Payout Modal */}
      {showPayoutModal && (
        <PayoutModal
          open={true}
          onClose={() => setShowPayoutModal(false)}
          onSubmit={async (input) => {
            await onDisbursePeriod(input);
            setShowPayoutModal(false);
            onClose();
          }}
          period={period}
          accounts={accounts}
          exchangeRate={exchangeRate}
          currentUserId={currentUserId}
        />
      )}
    </>
  );
}
