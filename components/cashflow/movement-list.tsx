"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Receipt,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCashCategoryLabel } from "@/lib/domain/cashflow";
import { formatDate, formatTime, formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount, CashFlowMovement, Profile } from "@/types";

export type CashMovementTabType =
  | "todos"
  | "pendientes"
  | "egresos"
  | "ingresos"
  | "transferencias";

export interface MovementListProps {
  movements: CashFlowMovement[];
  accounts: CashAccount[];
  profiles: Profile[];
  canApprove: boolean;
  onReviewMovement?: (movement: CashFlowMovement) => void;
  activeTab?: CashMovementTabType;
  onTabChange?: (tab: CashMovementTabType) => void;
}

export function MovementList({
  movements,
  accounts,
  profiles,
  canApprove,
  onReviewMovement,
  activeTab: controlledActiveTab,
  onTabChange,
}: MovementListProps) {
  const [internalTab, setInternalTab] = useState<CashMovementTabType>("todos");
  const activeTab = controlledActiveTab ?? internalTab;

  const handleTabChange = (tab: CashMovementTabType) => {
    if (onTabChange) {
      onTabChange(tab);
    } else {
      setInternalTab(tab);
    }
  };

  const accountsMap = new Map<string, CashAccount>(accounts.map((a) => [a.id, a]));
  const profilesMap = new Map<string, Profile>(profiles.map((p) => [p.id, p]));

  const filteredMovements = movements.filter((m) => {
    if (activeTab === "egresos") return m.tipo === "egreso";
    if (activeTab === "ingresos") return m.tipo === "ingreso";
    if (activeTab === "transferencias") return m.tipo === "transferencia";
    if (activeTab === "pendientes") return m.estado === "pendiente_aprobacion";
    return true;
  });

  const pendingCount = movements.filter((m) => m.estado === "pendiente_aprobacion").length;
  const expensesCount = movements.filter((m) => m.tipo === "egreso").length;
  const incomeCount = movements.filter((m) => m.tipo === "ingreso").length;
  const transferCount = movements.filter((m) => m.tipo === "transferencia").length;

  return (
    <div className="flex flex-col gap-3">
      {/* Category Tabs: Horizontally scrollable pill container on mobile, wraps smoothly */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1.5 -mx-3 px-3 sm:mx-0 sm:px-0 border-b border-border/80 pb-2.5">
        <button
          type="button"
          onClick={() => handleTabChange("todos")}
          className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "todos"
              ? "bg-foreground text-surface shadow-soft"
              : "text-muted hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          Todos ({movements.length})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("pendientes")}
          className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "pendientes"
              ? "bg-amber-500 text-white shadow-soft"
              : "text-muted hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          Pendientes ({pendingCount})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("egresos")}
          className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "egresos"
              ? "bg-foreground text-surface shadow-soft"
              : "text-muted hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          Egresos ({expensesCount})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("ingresos")}
          className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "ingresos"
              ? "bg-foreground text-surface shadow-soft"
              : "text-muted hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          Ingresos ({incomeCount})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("transferencias")}
          className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "transferencias"
              ? "bg-foreground text-surface shadow-soft"
              : "text-muted hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          Transferencias ({transferCount})
        </button>
      </div>

      {/* Movement Items List */}
      {filteredMovements.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-8 text-center text-muted">
          <Receipt className="h-10 w-10 stroke-1 text-muted/60 mb-2" aria-hidden />
          <p className="text-sm font-semibold">No hay movimientos en este filtro</p>
          <p className="text-xs text-subtle mt-0.5">
            Los ingresos por cobranza y egresos de ruta aparecerán listados aquí.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredMovements.map((mov) => {
            const originAcc = accountsMap.get(mov.caja_cuenta_id);
            const destAcc = mov.caja_destino_id
              ? accountsMap.get(mov.caja_destino_id)
              : null;
            const operator = profilesMap.get(mov.registrado_por);

            const isIncome = mov.tipo === "ingreso";
            const isExpense = mov.tipo === "egreso";

            return (
              <Card
                key={mov.id}
                className="flex flex-col gap-2.5 p-3.5 sm:p-4 hover:border-border-strong transition-all"
              >
                {/* Header row: category + badges on left, amount on right */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl mt-0.5 ${
                        isIncome
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : isExpense
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                            : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="h-4 w-4" aria-hidden />
                      ) : isExpense ? (
                        <ArrowUpRight className="h-4 w-4" aria-hidden />
                      ) : (
                        <ArrowLeftRight className="h-4 w-4" aria-hidden />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-sm text-foreground leading-snug break-words">
                          {formatCashCategoryLabel(mov.categoria)}
                        </span>

                        {/* Status Badge */}
                        {mov.estado === "pendiente_aprobacion" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                            <Clock className="h-3 w-3" aria-hidden />
                            Pendiente
                          </span>
                        ) : mov.estado === "rechazado" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-danger shrink-0">
                            <XCircle className="h-3 w-3" aria-hidden />
                            Rechazado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                            <CheckCircle2 className="h-2.5 w-2.5" aria-hidden />
                            Aprobado
                          </span>
                        )}
                      </div>

                      {/* Account Route: Clean text without orphan wrapping */}
                      <p className="text-xs font-medium text-foreground/85 break-words mt-1 leading-snug">
                        {originAcc?.nombre ?? "Cuenta origen"}
                        {destAcc ? (
                          <span className="text-primary font-semibold"> → {destAcc.nombre}</span>
                        ) : null}
                      </p>

                      {/* Timestamp & Operator: Bullet is attached to operator name */}
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted mt-0.5 leading-tight">
                        <span className="whitespace-nowrap">
                          {formatDate(mov.fecha)} {formatTime(mov.fecha)}
                        </span>
                        {operator && (
                          <span className="whitespace-nowrap italic before:content-['•'] before:mr-1.5 before:opacity-40">
                            {operator.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right side: Amount (prominent USD + VES) */}
                  <div className="text-right shrink-0">
                    <span
                      className={`text-base sm:text-lg font-extrabold tracking-tight block ${
                        isIncome
                          ? "text-emerald-600 dark:text-emerald-400"
                          : isExpense
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-blue-600 dark:text-blue-400"
                      }`}
                    >
                      {isIncome ? "+" : isExpense ? "-" : ""}
                      {formatUsd(mov.monto_usd)}
                    </span>
                    {mov.moneda === "VES" && (
                      <span className="text-[11px] text-muted block">
                        {formatVes(mov.monto)} · Tasa: {formatVes(mov.tasa_aplicada)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Details & Actions Footer */}
                {((mov.notas || mov.referencia) || (mov.estado === "pendiente_aprobacion" && canApprove)) && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border/50">
                    <div className="min-w-0 flex-1">
                      {(mov.notas || mov.referencia) && (
                        <p className="text-xs text-subtle line-clamp-2 leading-relaxed break-words">
                          {mov.referencia && <strong className="text-muted mr-1.5">Ref: {mov.referencia}</strong>}
                          {mov.notas}
                        </p>
                      )}
                    </div>

                    {mov.estado === "pendiente_aprobacion" && canApprove && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => onReviewMovement?.(mov)}
                        className="text-xs h-9 px-3 w-full sm:w-auto shrink-0 justify-center shadow-sm font-semibold"
                      >
                        Revisar Gasto
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
