"use client";

import { useMemo, useState } from "react";
import { Landmark, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { DisbursePayrollInput } from "@/lib/data/provider";
import type { CashAccount, PayrollPeriod } from "@/types";

interface PayoutModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: DisbursePayrollInput) => Promise<void>;
  period: PayrollPeriod;
  accounts: CashAccount[];
  exchangeRate: number;
  currentUserId: string;
}

export function PayoutModal({
  open,
  onClose,
  onSubmit,
  period,
  accounts,
  exchangeRate,
  currentUserId,
}: PayoutModalProps) {
  const [moneda, setMoneda] = useState<"USD" | "VES">("USD");

  // Filter accounts by currency preference
  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (!a.activo) return false;
      if (moneda === "USD") {
        return a.tipo === "efectivo_usd" || a.tipo === "cuenta_usd";
      }
      return a.tipo === "banco_ves" || a.tipo === "efectivo_ves";
    });
  }, [accounts, moneda]);

  const [cajaOrigenId, setCajaOrigenId] = useState(
    filteredAccounts[0]?.id || accounts[0]?.id || ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalUsd = period.total_pagar_usd;
  const totalVes = totalUsd * (exchangeRate > 0 ? exchangeRate : 40.0);

  const selectedAccount = accounts.find((a) => a.id === cajaOrigenId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cajaOrigenId) {
      setError("Seleccione la cuenta o caja de tesorería pagadora");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        periodId: period.id,
        cajaOrigenId,
        moneda,
        tasa: exchangeRate,
        operadorId: currentUserId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al dispersar el pago de nómina");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Dispersar Pago de Nómina">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        {/* Hero Settlement Summary */}
        <div className="p-3.5 bg-blue-50/70 border border-blue-200/60 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-900/80">
              Total a Dispersar ({period.codigo})
            </p>
            <h3 className="text-2xl font-bold text-slate-900">{formatUsd(totalUsd)}</h3>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-700">Contravalor en Bs</p>
            <p className="text-xs font-bold text-slate-800">{formatVes(totalVes)}</p>
            <p className="text-[9px] text-slate-700 font-mono">@ Bs {exchangeRate.toFixed(2)}</p>
          </div>
        </div>

        {/* Moneda de Dispersión */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
            Moneda de Salida
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMoneda("USD");
                const usdAcc = accounts.find(
                  (a) => a.tipo === "efectivo_usd" || a.tipo === "cuenta_usd"
                );
                if (usdAcc) setCajaOrigenId(usdAcc.id);
              }}
              className={`py-2 px-3 rounded-xl border text-center transition-all ${
                moneda === "USD"
                  ? "border-blue-600 bg-blue-50 text-blue-900 font-semibold shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs">Dólares (USD $)</p>
              <p className="text-[10px] text-slate-700">Efectivo Bóveda / Zelle</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoneda("VES");
                const vesAcc = accounts.find(
                  (a) => a.tipo === "banco_ves" || a.tipo === "efectivo_ves"
                );
                if (vesAcc) setCajaOrigenId(vesAcc.id);
              }}
              className={`py-2 px-3 rounded-xl border text-center transition-all ${
                moneda === "VES"
                  ? "border-blue-600 bg-blue-50 text-blue-900 font-semibold shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs">Bolívares (VES Bs)</p>
              <p className="text-[10px] text-slate-700">Pago Móvil / Transferencia</p>
            </button>
          </div>
        </div>

        {/* Cuenta Pagadora */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
            Cuenta de Tesorería a Debitar *
          </label>
          <select
            value={cajaOrigenId}
            onChange={(e) => setCajaOrigenId(e.target.value)}
            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-600"
            required
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre} — Saldo:{" "}
                {moneda === "VES"
                  ? formatVes(a.saldo_actual_ves)
                  : formatUsd(a.saldo_actual_usd)}
              </option>
            ))}
          </select>
        </div>

        {/* Selected account balance check */}
        {selectedAccount && (
          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start gap-2 text-xs text-slate-600">
            <Landmark className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-800">
                Saldo actual en cuenta:{" "}
                {moneda === "VES"
                  ? formatVes(selectedAccount.saldo_actual_ves)
                  : formatUsd(selectedAccount.saldo_actual_usd)}
              </p>
              <p className="text-[11px] text-slate-700 mt-0.5">
                Al confirmar, se registrará el egreso contable en Flujo de Efectivo bajo la
                categoría &quot;nómina&quot; debitando los fondos automáticamente.
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[10px] text-slate-700 justify-center">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
          <span>Acción irreversible auditada en base de datos</span>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={submitting}
            className="text-xs h-10 px-4"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold h-10 px-5 rounded-xl shadow-xs"
          >
            {submitting ? "Procesando egresos..." : "Confirmar y Pagar Nómina"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
