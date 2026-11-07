"use client";

import { AlertTriangle, CheckCircle2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { TIPO_VENTA_LABELS } from "@/lib/utils/labels";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { Order } from "@/types";

interface OrderFinancialSummaryCardProps {
  order: Order;
  pendingBalance: number;
  paidPercentage: number;
  canCloseManually: boolean;
  closeThreshold: number;
  onManualClose: () => void;
}

export function OrderFinancialSummaryCard({
  order,
  pendingBalance,
  paidPercentage,
  canCloseManually,
  closeThreshold,
  onManualClose,
}: OrderFinancialSummaryCardProps) {
  const { formatWithEquivalent, formatRef } = useCurrencyRef();

  const totalEq = formatWithEquivalent(order.monto_total_usd);
  const paidEq = formatWithEquivalent(order.monto_pagado_usd);
  const balanceEq = formatWithEquivalent(pendingBalance);

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5 bg-surface shadow-card">
      <div className="flex items-baseline justify-between gap-3 pb-1 border-b border-border/50">
        <span className="text-xs uppercase font-bold tracking-wider text-muted">
          Total facturado
        </span>
        <div className="flex flex-col items-end">
          <span className="text-2xl sm:text-3xl font-black text-foreground">
            {totalEq.principal}
          </span>
          <span className="text-xs sm:text-sm font-semibold text-muted">
            {totalEq.ves}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col justify-between rounded-2xl bg-surface-muted/50 p-3 border border-border/60">
          <span className="text-xs font-semibold text-muted">Pagado</span>
          <div className="flex flex-col pt-1">
            <span className="text-lg sm:text-xl font-black text-success">
              {paidEq.principal}
            </span>
            {order.monto_pagado_usd > 0 ? (
              <span className="text-xs font-semibold text-muted">
                {paidEq.ves}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl bg-surface-muted/50 p-3 border border-border/60">
          <span className="text-xs font-semibold text-muted">Saldo pendiente</span>
          <div className="flex flex-col pt-1">
            <span
              className={cn(
                "text-lg sm:text-xl font-black",
                pendingBalance > 0
                  ? order.deuda_estado === "vencido"
                    ? "text-danger"
                    : "text-amber-600 dark:text-amber-400"
                  : "text-success",
              )}
            >
              {pendingBalance > 0 ? balanceEq.principal : "Al día"}
            </span>
            {pendingBalance > 0 ? (
              <span className="text-xs font-semibold text-muted">
                {balanceEq.ves}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 pt-0.5">
        <div className="flex items-center justify-between text-xs text-muted">
          <span className="font-medium">Progreso de cobro</span>
          <span className="font-bold text-foreground">{paidPercentage.toFixed(0)}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-border/80 overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              paidPercentage >= 100
                ? "bg-success"
                : paidPercentage > 0
                  ? "bg-primary"
                  : "bg-transparent",
            )}
            style={{ width: `${Math.min(100, Math.max(0, paidPercentage))}%` }}
          />
        </div>
      </div>

      <details className="group rounded-2xl bg-surface-muted/60 border border-border/70 p-3 text-sm transition-all">
        <summary className="cursor-pointer font-bold text-xs uppercase tracking-wider text-muted flex items-center justify-between list-none">
          <span>Desglose de cálculo e impuestos</span>
          <ChevronDown
            className="h-4 w-4 text-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="flex flex-col gap-2 pt-3 mt-2 border-t border-border/50 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Tipo de venta</span>
            <span className="font-medium text-foreground">
              {TIPO_VENTA_LABELS[order.tipo_venta]}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Precio unitario</span>
            <span className="font-medium text-foreground">
              {formatRef(order.precio_unitario_usd)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Subtotal</span>
            <span className="font-medium text-foreground">{formatRef(order.subtotal_usd)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Descuento aplicado</span>
            <span className="font-medium text-foreground">− {formatRef(order.descuento_usd)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">IVA incluido ({order.iva_pct}%)</span>
            <span className="font-medium text-foreground">{formatRef(order.iva_usd)}</span>
          </div>
          {order.recargo_mora_usd > 0 ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Recargo por mora</span>
              <span className="font-medium text-danger">{formatRef(order.recargo_mora_usd)}</span>
            </div>
          ) : null}
        </div>
      </details>

      {canCloseManually ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-warning/10 border border-warning/30 mt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
            <div className="flex flex-col text-xs">
              <span className="font-bold text-foreground">Saldo residual condonable</span>
              <span className="text-muted">
                El saldo de {formatRef(pendingBalance)} está debajo del umbral de cierre manual ({formatRef(closeThreshold)}).
              </span>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="min-h-[44px] px-3.5 text-xs font-bold shrink-0 border-warning/40 hover:bg-warning/20 self-start sm:self-auto"
            onClick={onManualClose}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
            Cerrar cuenta ({formatRef(pendingBalance)})
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
