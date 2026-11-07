"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type {
  CollectionsCommissionType,
  Profile,
  ProfileCompensationConfig,
  SalesCommissionType,
} from "@/types";

interface CompensationConfigModalProps {
  open: boolean;
  onClose: () => void;
  profiles: Profile[];
  onSave: (profileId: string, config: ProfileCompensationConfig) => Promise<void>;
  initialProfileId?: string;
}

export function CompensationConfigModal({
  open,
  onClose,
  profiles,
  onSave,
  initialProfileId,
}: CompensationConfigModalProps) {
  const initialProfile = profiles.find((p) => p.id === (initialProfileId || profiles[0]?.id));
  const initialComp = initialProfile?.compensation;

  const [selectedProfileId, setSelectedProfileId] = useState(
    initialProfileId || profiles[0]?.id || ""
  );

  // Form states initialized with selected profile config
  const [baseSalary, setBaseSalary] = useState(
    (initialComp?.baseSalaryUsd ?? 40).toString()
  );
  const [salesType, setSalesType] = useState<SalesCommissionType>(
    initialComp?.salesCommissionType ?? "fixed_per_package"
  );
  const [salesValue, setSalesValue] = useState(
    (initialComp?.salesCommissionValue ?? 0.04).toString()
  );
  const [collType, setCollType] = useState<CollectionsCommissionType>(
    initialComp?.collectionsCommissionType ?? "none"
  );
  const [collValue, setCollValue] = useState(
    (initialComp?.collectionsCommissionValue ?? 5.0).toString()
  );
  const [dailyRate, setDailyRate] = useState(
    (initialComp?.collectionsDailyRateUsd ?? 10).toString()
  );
  const [bppThreshold, setBppThreshold] = useState(
    (initialComp?.bppBonusThreshold ?? 85).toString()
  );
  const [bppBonus, setBppBonus] = useState(
    (initialComp?.bppBonusUsd ?? 20).toString()
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectProfile = (id: string) => {
    setSelectedProfileId(id);
    const target = profiles.find((p) => p.id === id);
    if (target?.compensation) {
      const c = target.compensation;
      setBaseSalary(c.baseSalaryUsd.toString());
      setSalesType(c.salesCommissionType);
      setSalesValue(c.salesCommissionValue.toString());
      setCollType(c.collectionsCommissionType);
      setCollValue(c.collectionsCommissionValue.toString());
      setDailyRate((c.collectionsDailyRateUsd || 10).toString());
      setBppThreshold((c.bppBonusThreshold || 85).toString());
      setBppBonus((c.bppBonusUsd || 20).toString());
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProfileId) return;

    try {
      setSaving(true);
      setError(null);
      const config: ProfileCompensationConfig = {
        baseSalaryUsd: parseFloat(baseSalary) || 0,
        salesCommissionType: salesType,
        salesCommissionValue: parseFloat(salesValue) || 0,
        collectionsCommissionType: collType,
        collectionsCommissionValue: parseFloat(collValue) || 0,
        collectionsDailyRateUsd:
          collType === "daily_rate" || collType === "hybrid"
            ? parseFloat(dailyRate) || 0
            : undefined,
        bppBonusThreshold: parseFloat(bppThreshold) || undefined,
        bppBonusUsd: parseFloat(bppBonus) || undefined,
      };

      await onSave(selectedProfileId, config);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar el esquema");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Configurar Esquema de Compensación"
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        {/* Profile Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
            Colaborador *
          </label>
          <select
            value={selectedProfileId}
            onChange={(e) => handleSelectProfile(e.target.value)}
            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-600"
            required
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {/* Salario Base */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
            Salario Base por Ciclo (USD $) *
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 text-xs font-bold">
              $
            </span>
            <input
              type="number"
              step="0.5"
              min="0"
              value={baseSalary}
              onChange={(e) => setBaseSalary(e.target.value)}
              className="w-full h-10 pl-8 pr-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              required
            />
          </div>
        </div>

        {/* Sección: Comisiones de Ventas */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-2.5">
          <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Comisiones de Ventas (Promotores)
          </p>

          <div>
            <label className="block text-[11px] text-slate-700 mb-1">Tipo de Comisión</label>
            <select
              value={salesType}
              onChange={(e) => setSalesType(e.target.value as SalesCommissionType)}
              className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800"
            >
              <option value="fixed_per_package">Monto Fijo por Paquete/Bulto Entregado ($)</option>
              <option value="percentage">Porcentaje sobre Subtotal de Venta (%)</option>
              <option value="none">Sin comisión de ventas</option>
            </select>
          </div>

          {salesType !== "none" && (
            <div>
              <label className="block text-[11px] text-slate-700 mb-1">
                {salesType === "fixed_per_package"
                  ? "Tasa fija por paquete ($ USD)"
                  : "Porcentaje de comisión (%)"}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={salesValue}
                onChange={(e) => setSalesValue(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 font-semibold"
              />
            </div>
          )}
        </div>

        {/* Sección: Comisiones de Cobranzas */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-2.5">
          <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Incentivos de Cobranza (Cobradores)
          </p>

          <div>
            <label className="block text-[11px] text-slate-700 mb-1">Modelo de Cobranza</label>
            <select
              value={collType}
              onChange={(e) => setCollType(e.target.value as CollectionsCommissionType)}
              className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800"
            >
              <option value="percentage">Porcentaje sobre Monto Recuperado (%)</option>
              <option value="daily_rate">Tabulador Diario (Sueldo por Día Trabajado)</option>
              <option value="hybrid">Régimen Mixto (% de Recaudo + Sueldo Diario)</option>
              <option value="none">Sin comisión de cobranza</option>
            </select>
          </div>

          {(collType === "percentage" || collType === "hybrid") && (
            <div>
              <label className="block text-[11px] text-slate-700 mb-1">
                Porcentaje sobre cobros verificados (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={collValue}
                onChange={(e) => setCollValue(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 font-semibold"
              />
            </div>
          )}

          {(collType === "daily_rate" || collType === "hybrid") && (
            <div>
              <label className="block text-[11px] text-slate-700 mb-1">
                Tarifa fija por día de ruta ($ USD)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={dailyRate}
                onChange={(e) => setDailyRate(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 font-semibold"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/60">
            <div>
              <label className="block text-[11px] text-slate-700 mb-1">Umbral BPP Meta (%)</label>
              <input
                type="number"
                step="1"
                value={bppThreshold}
                onChange={(e) => setBppThreshold(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-700 mb-1">Bono por Meta ($)</label>
              <input
                type="number"
                step="1"
                value={bppBonus}
                onChange={(e) => setBppBonus(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={saving}
            className="text-xs h-10 px-4"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold h-10 px-5 rounded-xl shadow-xs"
          >
            {saving ? "Guardando..." : "Guardar Esquema"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
