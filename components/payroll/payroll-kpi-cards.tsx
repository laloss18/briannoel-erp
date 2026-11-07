"use client";

import { Banknote, Calendar, TrendingUp, Users, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { PayrollPeriod } from "@/types";

interface PayrollKpiCardsProps {
  currentPeriod: PayrollPeriod | null;
  totalStaffCount: number;
  exchangeRate: number;
  pendingAdvancesCount: number;
}

export function PayrollKpiCards({
  currentPeriod,
  totalStaffCount,
  exchangeRate,
  pendingAdvancesCount,
}: PayrollKpiCardsProps) {
  const totalPagarUsd = currentPeriod?.total_pagar_usd ?? 0;
  const totalPagarVes = totalPagarUsd * (exchangeRate > 0 ? exchangeRate : 40);
  const totalComisionesUsd = currentPeriod?.total_comisiones_usd ?? 0;
  const totalBaseUsd = currentPeriod?.total_base_usd ?? 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Hero Card: Total Cycle Liquidation */}
      <Card className="p-4 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/40 border border-blue-200/60 shadow-sm rounded-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-900/80">
                {currentPeriod ? `Nómina ${currentPeriod.codigo}` : "Liquidación Activa"}
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {formatUsd(totalPagarUsd)}
              </h2>
            </div>
          </div>
          {currentPeriod && (
            <span
              className={`text-[10px] font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                currentPeriod.estado === "pagada"
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                  : currentPeriod.estado === "aprobada"
                  ? "bg-blue-100 text-blue-800 border border-blue-200"
                  : "bg-amber-100 text-amber-800 border border-amber-200"
              }`}
            >
              {currentPeriod.estado}
            </span>
          )}
        </div>

        <p className="mt-2 text-xs text-slate-600 font-medium flex items-center gap-1.5">
          <span>Aprox.</span>
          <span className="font-semibold text-slate-800">{formatVes(totalPagarVes)}</span>
          <span className="text-slate-600 text-[11px]">(@ Bs {exchangeRate.toFixed(2)})</span>
        </p>

        {currentPeriod && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-700">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-600" />
              <span>
                {currentPeriod.fecha_inicio} al {currentPeriod.fecha_fin}
              </span>
            </span>
            <span className="text-[11px] text-slate-700 font-medium">
              Tipo: <strong className="capitalize">{currentPeriod.tipo_periodo}</strong>
            </span>
          </div>
        )}
      </Card>

      {/* Breakdown Grid: Base, Commissions, Staff & Advances */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <Card className="p-3 bg-white border border-slate-200/80 rounded-xl shadow-xs">
          <div className="flex items-center gap-1.5 text-slate-700">
            <Banknote className="w-3.5 h-3.5 text-blue-700" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-700">
              Salarios Base
            </span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900">
            {formatUsd(totalBaseUsd)}
          </p>
        </Card>

        <Card className="p-3 bg-white border border-slate-200/80 rounded-xl shadow-xs">
          <div className="flex items-center gap-1.5 text-slate-700">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-700">
              Comisiones
            </span>
          </div>
          <p className="mt-1 text-base font-bold text-emerald-800">
            +{formatUsd(totalComisionesUsd)}
          </p>
        </Card>

        <Card className="p-3 bg-white border border-slate-200/80 rounded-xl shadow-xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-slate-700">
              <Users className="w-3.5 h-3.5 text-purple-700" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-700">
                Colaboradores
              </span>
            </div>
            {pendingAdvancesCount > 0 && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                {pendingAdvancesCount} anticipos
              </span>
            )}
          </div>
          <p className="mt-1 text-base font-bold text-slate-900">
            {totalStaffCount}{" "}
            <span className="text-xs font-normal text-slate-700">en nómina</span>
          </p>
        </Card>
      </div>
    </div>
  );
}
