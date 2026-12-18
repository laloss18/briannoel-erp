"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Banknote, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import { DataLedgerTable } from "@/components/ui/data-ledger-table";
import { IdChip } from "@/components/ui/id-chip";
import { cn } from "@/lib/utils/cn";
import {
  ViewModeToggle,
  useResponsiveViewMode,
} from "@/components/ui/view-mode-toggle";
import { CashMovementCard } from "@/components/cashflow/cash-movement-card";
import { MovementDetailDrawer } from "@/components/cashflow/movement-detail-drawer";
import {
  calculateInstallmentProgress,
  formatCashCategoryLabel,
  groupMovementsByDate,
  summarizePendingCommitments,
} from "@/lib/domain/cashflow";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useProgressiveList } from "@/lib/hooks/use-progressive-list";
import { formatDate } from "@/lib/utils/format";
import type {
  AccountPayable,
  CashAccount,
  CashFlowMovement,
  Profile,
  Supplier,
  SupplierPayment,
} from "@/types";

export type CashMovementTabType =
  | "todos"
  | "egresos"
  | "ingresos"
  | "transferencias"
  | "por_liquidar";

export interface MovementListProps {
  movements: CashFlowMovement[];
  accounts: CashAccount[];
  profiles: Profile[];
  canApprove: boolean;
  onEditMovement?: (movement: CashFlowMovement) => void;
  onDeleteMovement?: (id: string) => Promise<void>;
  activeTab?: CashMovementTabType;
  onTabChange?: (tab: CashMovementTabType) => void;
  currentExchangeRate?: number;
  payables?: AccountPayable[];
  suppliers?: Supplier[];
  supplierPayments?: SupplierPayment[];
  onPayPayable?: (payable: AccountPayable) => void;
}

export function MovementList({
  movements,
  accounts,
  profiles,
  canApprove,
  onEditMovement,
  onDeleteMovement,
  activeTab: controlledActiveTab,
  onTabChange,
  currentExchangeRate = 40,
  payables = [],
  suppliers = [],
  supplierPayments = [],
  onPayPayable,
}: MovementListProps) {
  const { currencyRef, formatRef } = useCurrencyRef();
  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("cards");
  const [internalTab, setInternalTab] = useState<CashMovementTabType>("todos");
  const [selectedMovement, setSelectedMovement] = useState<CashFlowMovement | null>(null);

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
    return true;
  });

  const {
    visibleItems: visibleMovements,
    hasMore: hasMoreMovements,
    remainingCount: remainingMovementsCount,
    loadMore: loadMoreMovements,
    sentinelRef: movementSentinelRef,
  } = useProgressiveList(filteredMovements, 30);

  const expensesCount = movements.filter((m) => m.tipo === "egreso").length;
  const incomeCount = movements.filter((m) => m.tipo === "ingreso").length;
  const transferCount = movements.filter((m) => m.tipo === "transferencia").length;
  const pendingPayablesSummary = summarizePendingCommitments(payables);
  const pendingPayables = pendingPayablesSummary.items;
  const suppliersMap = new Map<string, string>(suppliers.map((s) => [s.id, s.nombre]));
  const paymentCountByPayable = new Map<string, number>();
  for (const p of supplierPayments) {
    paymentCountByPayable.set(
      p.cuenta_por_pagar_id,
      (paymentCountByPayable.get(p.cuenta_por_pagar_id) ?? 0) + 1,
    );
  }

  const selectedOriginAcc = selectedMovement
    ? accountsMap.get(selectedMovement.caja_cuenta_id)
    : undefined;
  const selectedDestAcc = selectedMovement?.caja_destino_id
    ? accountsMap.get(selectedMovement.caja_destino_id)
    : null;
  const selectedOperator = selectedMovement
    ? profilesMap.get(selectedMovement.registrado_por)
    : undefined;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Category Tabs + ViewModeToggle */}
      <div className="flex items-center justify-between gap-2">
        <CapsuleToggle<CashMovementTabType>
          size="sm"
          fullWidth
          ariaLabel="Filtrar movimientos de tesorería"
          value={activeTab}
          onChange={handleTabChange}
          className="flex-1 min-w-0"
          options={[
            { value: "todos", label: `Todos (${movements.length})` },
            { value: "egresos", label: `Egresos (${expensesCount})` },
            { value: "ingresos", label: `Ingresos (${incomeCount})` },
            { value: "transferencias", label: `Transferencias (${transferCount})` },
            { value: "por_liquidar", label: `Por liquidar (${pendingPayables.length})` },
          ]}
        />

        <ViewModeToggle value={viewMode} onChange={setViewMode} className="shrink-0" />
      </div>

      {/* Movement Items List */}
      {activeTab === "por_liquidar" ? (
        pendingPayables.length === 0 ? (
          <Card className="flex flex-col items-center justify-center p-6 text-center text-muted">
            <Receipt className="h-8 w-8 stroke-1 text-muted/60 mb-1.5" aria-hidden />
            <p className="text-sm font-semibold">No hay compromisos por liquidar</p>
            <p className="text-xs text-subtle mt-0.5">
              Las facturas y préstamos a crédito pendientes aparecerán aquí hasta ser liquidados.
            </p>
          </Card>
        ) : (
          <Card className="divide-y divide-border/50 p-0 overflow-hidden">
            {pendingPayables.map((item) => {
              const isReceivable = item.tipo === "ingreso";
              const counterpartyName =
                item.contraparte_nombre ||
                (item.proveedor_id ? suppliersMap.get(item.proveedor_id) : undefined) ||
                "Tercero";
              const progress = calculateInstallmentProgress(
                item,
                paymentCountByPayable.get(item.id) ?? 0,
              );

              return (
                <div
                  key={item.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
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
                    <p className="text-xs font-mono font-semibold text-muted tabular-nums">
                      Cuota {progress.proximaCuotaNumero} de {progress.totalCuotas} · Pagado{" "}
                      {formatRef(item.monto_pagado_usd)} de {formatRef(item.monto_total_usd)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span
                      className={cn(
                        "text-sm font-mono font-bold tabular-nums",
                        isReceivable ? "text-success" : "text-foreground",
                      )}
                    >
                      {formatRef(item.saldo_pendiente_usd)}
                    </span>
                    {onPayPayable && (
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        onClick={() => onPayPayable(item)}
                        className="min-h-[44px] shrink-0"
                      >
                        <Banknote className="h-4 w-4 mr-1.5" aria-hidden="true" />
                        Abonar cuota
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        )
      ) : filteredMovements.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-6 text-center text-muted">
          <Receipt className="h-8 w-8 stroke-1 text-muted/60 mb-1.5" aria-hidden />
          <p className="text-sm font-semibold">No hay movimientos en este filtro</p>
          <p className="text-xs text-subtle mt-0.5">
            Los ingresos por cobranza y egresos de ruta aparecerán listados aquí.
          </p>
        </Card>
      ) : effectiveMode === "table" ? (
        <div className="flex flex-col gap-2">
          <DataLedgerTable<CashFlowMovement>
            ariaLabel="Tabla de movimientos de caja"
            rows={visibleMovements}
            getRowKey={(m) => m.id}
          onRowClick={(m) => setSelectedMovement(m)}
          columns={[
            {
              key: "fecha",
              header: "Fecha",
              render: (m) => (
                <span className="font-mono tabular-nums text-muted">{formatDate(m.fecha)}</span>
              ),
            },
            {
              key: "concepto",
              header: "Concepto / Categoría",
              render: (m) => (
                <div className="flex flex-col">
                  <span className="font-bold text-foreground">
                    {formatCashCategoryLabel(m.categoria)}
                  </span>
                  {m.notas ? (
                    <span className="text-xs text-muted max-w-xs break-words">{m.notas}</span>
                  ) : null}
                </div>
              ),
            },
            {
              key: "cuenta",
              header: "Cuenta",
              render: (m) => {
                const origin = accountsMap.get(m.caja_cuenta_id);
                const dest = m.caja_destino_id ? accountsMap.get(m.caja_destino_id) : null;
                return (
                  <span className="font-semibold text-foreground">
                    {origin?.nombre ?? "—"}
                    {dest ? ` → ${dest.nombre}` : ""}
                  </span>
                );
              },
            },
            {
              key: "tipo",
              header: "Tipo",
              render: (m) => (
                <Badge
                  tone={
                    m.tipo === "ingreso"
                      ? "success"
                      : m.tipo === "egreso"
                        ? "danger"
                        : "primary"
                  }
                >
                  {m.tipo === "ingreso"
                    ? "Ingreso"
                    : m.tipo === "egreso"
                      ? "Egreso"
                      : "Transferencia"}
                </Badge>
              ),
            },
            {
              key: "monto",
              header: `Monto ${currencyRef}`,
              align: "right",
              render: (m) => (
                <span
                  className={`font-mono tabular-nums font-bold ${
                    m.tipo === "ingreso"
                      ? "text-success"
                      : m.tipo === "egreso"
                        ? "text-danger"
                        : "text-foreground"
                  }`}
                >
                  {m.tipo === "ingreso" ? "+" : m.tipo === "egreso" ? "-" : ""}
                  {formatRef(m.monto_usd)}
                </span>
              ),
            },
          ]}
          />
          {hasMoreMovements ? (
            <div ref={movementSentinelRef} className="flex justify-center pt-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadMoreMovements}
                className="min-h-[44px]"
              >
                Mostrar más ({remainingMovementsCount} restantes)
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {groupMovementsByDate(visibleMovements).map((group) => (
            <section key={group.dateKey} className="flex flex-col gap-2" aria-label={`Movimientos de ${group.label}`}>
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  {group.label}
                </span>
                <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums">
                  {group.totalIngresosUsd > 0 && (
                    <span className="text-success">+{formatRef(group.totalIngresosUsd)}</span>
                  )}
                  {group.totalEgresosUsd > 0 && (
                    <span className="text-danger">-{formatRef(group.totalEgresosUsd)}</span>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {group.movements.map((mov) => {
                  const originAcc = accountsMap.get(mov.caja_cuenta_id);
                  const destAcc = mov.caja_destino_id
                    ? accountsMap.get(mov.caja_destino_id)
                    : null;
                  const operator = profilesMap.get(mov.registrado_por);

                  return (
                    <CashMovementCard
                      key={mov.id}
                      movement={mov}
                      originAccount={originAcc}
                      destAccount={destAcc}
                      operator={operator}
                      canApprove={canApprove}
                      currentExchangeRate={currentExchangeRate}
                      onSelectMovement={(m) => setSelectedMovement(m)}
                    />
                  );
                })}
              </div>
            </section>
          ))}
          {hasMoreMovements ? (
            <div ref={movementSentinelRef} className="flex justify-center pt-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadMoreMovements}
                className="min-h-[44px]"
              >
                Mostrar más ({remainingMovementsCount} restantes)
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {/* Drawer de Detalle Completo de Movimiento */}
      <MovementDetailDrawer
        open={Boolean(selectedMovement)}
        onClose={() => setSelectedMovement(null)}
        movement={selectedMovement}
        originAccount={selectedOriginAcc}
        destAccount={selectedDestAcc}
        operator={selectedOperator}
        canApprove={canApprove}
        currentExchangeRate={currentExchangeRate}
        onEditMovement={onEditMovement}
        onDeleteMovement={onDeleteMovement}
      />
    </div>
  );
}
