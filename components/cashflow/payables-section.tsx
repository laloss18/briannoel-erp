"use client";

import { useState } from "react";
import { AlertCircle, Building2, Calendar, CheckCircle2, Clock, DollarSign, Plus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import type { AccountPayable, AccountPayableStatus, Supplier } from "@/types";

export interface PayablesSectionProps {
  payables: AccountPayable[];
  suppliers: Supplier[];
  currentExchangeRate: number;
  onOpenNewPayable: () => void;
  onOpenNewSupplier: () => void;
  onOpenPaymentModal: (payable: AccountPayable) => void;
}

export function PayablesSection({
  payables,
  suppliers,
  currentExchangeRate,
  onOpenNewPayable,
  onOpenNewSupplier,
  onOpenPaymentModal,
}: PayablesSectionProps) {
  const [filterStatus, setFilterStatus] = useState<"todas" | AccountPayableStatus>("todas");

  const suppliersMap = new Map<string, Supplier>(suppliers.map((s) => [s.id, s]));
  const rate = currentExchangeRate > 0 ? currentExchangeRate : 1;

  const totalOutstandingUsd = payables
    .filter((p) => p.estado !== "anulado" && p.estado !== "pagado")
    .reduce((acc, p) => acc + p.saldo_pendiente_usd, 0);

  const totalPaidUsd = payables
    .filter((p) => p.estado !== "anulado")
    .reduce((acc, p) => acc + p.monto_pagado_usd, 0);

  const overdueCount = payables.filter((p) => p.estado === "vencido").length;

  const filteredPayables = payables.filter((p) => {
    if (filterStatus === "todas") return true;
    return p.estado === filterStatus;
  });

  return (
    <div className="flex flex-col gap-4">
      {/* Resumen de Cuentas por Pagar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-surface to-surface-muted/50 p-4 shadow-card">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
            Total Deuda por Pagar
          </span>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-1">
            <span className="text-2xl font-extrabold tracking-tight text-foreground">
              {formatUsd(totalOutstandingUsd)}
            </span>
            <span className="text-xs font-semibold text-muted">
              ≈ {formatVes(totalOutstandingUsd * rate)}
            </span>
          </div>
        </div>

        <div className="col-span-1 rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4 shadow-soft">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block truncate">
            Total Abonado
          </span>
          <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400 block mt-1">
            {formatUsd(totalPaidUsd)}
          </span>
        </div>

        <div className="col-span-1 rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4 shadow-soft">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block truncate">
            Vencidas
          </span>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-xl sm:text-2xl font-extrabold tracking-tight ${overdueCount > 0 ? "text-danger" : "text-foreground"}`}>
              {overdueCount}
            </span>
            {overdueCount > 0 && (
              <span className="text-[10px] sm:text-xs font-bold text-danger truncate">
                Prioritarias
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Toolbar: Filtros y Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        {/* Pestañas de estado con scroll horizontal */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1.5 -mx-3 px-3 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => setFilterStatus("todas")}
            className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              filterStatus === "todas"
                ? "bg-foreground text-surface shadow-soft"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Todas ({payables.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("pendiente")}
            className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              filterStatus === "pendiente"
                ? "bg-foreground text-surface shadow-soft"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Pendientes ({payables.filter((p) => p.estado === "pendiente").length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("pagando")}
            className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              filterStatus === "pagando"
                ? "bg-blue-600 text-white shadow-soft"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Con Abonos ({payables.filter((p) => p.estado === "pagando").length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("vencido")}
            className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              filterStatus === "vencido"
                ? "bg-rose-600 text-white shadow-soft"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Vencidas ({overdueCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("pagado")}
            className={`shrink-0 whitespace-nowrap min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              filterStatus === "pagado"
                ? "bg-emerald-600 text-white shadow-soft"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            Pagadas ({payables.filter((p) => p.estado === "pagado").length})
          </button>
        </div>

        {/* Botones de acción: 2 columnas en móvil, inline en desktop */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onOpenNewSupplier}
            className="h-10 sm:h-9 w-full sm:w-auto gap-1.5 text-xs font-semibold rounded-xl justify-center"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden />
            <span>Nuevo Proveedor</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onOpenNewPayable}
            className="h-10 sm:h-9 w-full sm:w-auto gap-1.5 text-xs font-semibold shadow-sm rounded-xl justify-center"
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span>Registrar Factura</span>
          </Button>
        </div>
      </div>

      {/* Lista de Cuentas por Pagar */}
      {filteredPayables.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-8 text-center text-muted">
          <Building2 className="h-10 w-10 stroke-1 text-muted/60 mb-2" aria-hidden />
          <p className="text-sm font-semibold">No hay facturas o cuentas por pagar en este filtro</p>
          <p className="text-xs text-subtle mt-0.5">
            Las deudas con proveedores de materia prima y servicios se listarán aquí.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredPayables.map((payable) => {
            const supplier = suppliersMap.get(payable.proveedor_id);
            const isFullyPaid = payable.estado === "pagado";
            const isOverdue = payable.estado === "vencido";
            const percentPaid = payable.monto_total_usd > 0
              ? Math.min(100, Math.round((payable.monto_pagado_usd / payable.monto_total_usd) * 100))
              : 0;

            return (
              <Card
                key={payable.id}
                className="flex flex-col gap-3 p-4 hover:border-border-strong transition-all"
              >
                {/* Cabecera: Proveedor + Estado + Montos */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-base text-foreground">
                        {supplier?.nombre ?? "Proveedor"}
                      </span>
                      {payable.numero_factura && (
                        <span className="rounded bg-surface-muted px-2 py-0.5 text-xs font-bold text-muted">
                          Factura #{payable.numero_factura}
                        </span>
                      )}

                      {/* Badge de estado */}
                      {isFullyPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                          Pagada
                        </span>
                      ) : isOverdue ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-xs font-bold text-danger">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden />
                          Vencida
                        </span>
                      ) : payable.estado === "pagando" ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/15 px-2 py-0.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          Abonando ({percentPaid}%)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          Pendiente
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-muted font-medium mt-1">
                      {payable.concepto}
                    </p>
                  </div>

                  {/* Bloque de saldos */}
                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-xs uppercase font-bold text-muted block">
                      Saldo Pendiente
                    </span>
                    <span className={`text-lg font-black tracking-tight ${isFullyPaid ? "text-muted line-through" : "text-foreground"}`}>
                      {formatUsd(payable.saldo_pendiente_usd)}
                    </span>
                    <span className="text-xs text-muted block">
                      Total: {formatUsd(payable.monto_total_usd)}
                    </span>
                  </div>
                </div>

                {/* Barra de progreso de pago */}
                <div className="w-full bg-surface-muted rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isFullyPaid ? "bg-emerald-500" : percentPaid > 0 ? "bg-blue-500" : "bg-transparent"
                    }`}
                    style={{ width: `${percentPaid}%` }}
                  />
                </div>

                {/* Footer: Fechas y Botón de Abono */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 text-xs text-muted">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Vence: {formatDate(payable.fecha_vencimiento)}
                    </span>
                    {payable.notas && (
                      <span className="italic truncate max-w-xs">
                        &bull; {payable.notas}
                      </span>
                    )}
                  </div>

                  {!isFullyPaid && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => onOpenPaymentModal(payable)}
                      className="h-8 px-3 text-xs font-semibold shadow-sm w-full sm:w-auto justify-center"
                    >
                      <DollarSign className="h-3.5 w-3.5" aria-hidden />
                      Abonar a Factura
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
