"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Clock, ArrowUpRight, ArrowDownLeft, Banknote } from "lucide-react";
import type { AccountPayable, Supplier, SupplierPayment } from "@/types";
import {
  calculateInstallmentProgress,
  summarizePendingCommitments,
} from "@/lib/domain/cashflow";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IdChip } from "@/components/ui/id-chip";

export interface PendingCommitmentsBannerProps {
  payables: AccountPayable[];
  suppliers: Supplier[];
  supplierPayments?: SupplierPayment[];
  onPay: (payable: AccountPayable) => void;
  defaultExpanded?: boolean;
}

export function PendingCommitmentsBanner({
  payables,
  suppliers,
  supplierPayments = [],
  onPay,
  defaultExpanded = true,
}: PendingCommitmentsBannerProps) {
  const { formatRef } = useCurrencyRef();
  const [expanded, setExpanded] = useState(defaultExpanded);

  const summary = useMemo(() => summarizePendingCommitments(payables), [payables]);

  const supplierMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of suppliers) {
      map.set(s.id, s.nombre);
    }
    return map;
  }, [suppliers]);

  const paymentCountByPayable = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of supplierPayments) {
      counts.set(p.cuenta_por_pagar_id, (counts.get(p.cuenta_por_pagar_id) ?? 0) + 1);
    }
    return counts;
  }, [supplierPayments]);

  if (summary.items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Compromisos por liquidar"
      className="rounded-2xl border border-border bg-surface overflow-hidden shadow-card"
    >
      {/* Cabecera colapsable */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[44px] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-surface-muted/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-foreground">
                Compromisos por liquidar
              </h2>
              <Badge tone="warning" className="font-mono">
                {summary.items.length}
              </Badge>
              {summary.overdueCount > 0 && (
                <Badge tone="danger" className="font-mono">
                  {summary.overdueCount} vencido{summary.overdueCount > 1 ? "s" : ""}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted mt-0.5 tabular-nums">
              {summary.totalPorPagarUsd > 0 && (
                <span>
                  Por pagar:{" "}
                  <strong className="font-mono text-foreground">
                    {formatRef(summary.totalPorPagarUsd)}
                  </strong>
                </span>
              )}
              {summary.totalPorPagarUsd > 0 && summary.totalPorCobrarUsd > 0 && " · "}
              {summary.totalPorCobrarUsd > 0 && (
                <span>
                  Por cobrar:{" "}
                  <strong className="font-mono text-success">
                    {formatRef(summary.totalPorCobrarUsd)}
                  </strong>
                </span>
              )}
            </p>
          </div>
        </div>

        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
            expanded && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {/* Lista plana sin bordes anidados */}
      {expanded && (
        <div className="border-t border-border/70 divide-y divide-border/50">
          {summary.items.map((item) => {
            const isReceivable = item.tipo === "ingreso";
            const counterpartyName =
              item.contraparte_nombre ||
              (item.proveedor_id ? supplierMap.get(item.proveedor_id) : undefined) ||
              "Tercero";
            const paymentsCount = paymentCountByPayable.get(item.id) ?? 0;
            const progress = calculateInstallmentProgress(item, paymentsCount);

            return (
              <div
                key={item.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-foreground break-words">
                      {counterpartyName}
                    </span>
                    <Badge
                      tone={isReceivable ? "success" : "warning"}
                      className="gap-1"
                    >
                      {isReceivable ? (
                        <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      )}
                      {isReceivable ? "Por cobrar" : "Por pagar"}
                    </Badge>
                    {item.estado === "vencido" && (
                      <Badge tone="danger">Vencido</Badge>
                    )}
                    {item.numero_factura && (
                      <IdChip tone="neutral">#{item.numero_factura}</IdChip>
                    )}
                  </div>

                  <p className="text-xs text-muted break-words">
                    {item.concepto}
                    {item.fecha_vencimiento
                      ? ` · Vence ${formatDate(item.fecha_vencimiento)}`
                      : ""}
                  </p>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 max-w-[200px] h-1.5 rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
                          isReceivable ? "bg-success" : "bg-primary",
                        )}
                        style={{ width: `${progress.progresoPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-semibold text-muted tabular-nums">
                      Cuota {progress.proximaCuotaNumero} de {progress.totalCuotas}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right tabular-nums">
                    <p
                      className={cn(
                        "text-sm font-mono font-bold",
                        isReceivable ? "text-success" : "text-foreground",
                      )}
                    >
                      {formatRef(item.saldo_pendiente_usd)}
                    </p>
                    <p className="text-xs font-mono text-muted">
                      de {formatRef(item.monto_total_usd)}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={() => onPay(item)}
                    className="min-h-[44px] shrink-0"
                  >
                    <Banknote className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    Abonar cuota
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
