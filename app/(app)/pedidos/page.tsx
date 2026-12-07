"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  CheckSquare,
  Gift,
  Package,
  Plus,
  Square,
  Users,
} from "lucide-react";
import { OrderCard } from "@/components/orders/order-card";
import { OrderCardMenu } from "@/components/orders/order-card-menu";
import { PortfolioAssignmentBar } from "@/components/orders/portfolio-assignment-bar";
import { ActiveFilterChipsBar } from "@/components/ui/active-filter-chips-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataLedgerTable } from "@/components/ui/data-ledger-table";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { IdChip } from "@/components/ui/id-chip";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import {
  ViewModeToggle,
  useResponsiveViewMode,
} from "@/components/ui/view-mode-toggle";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { SALE_TYPE_TONES } from "@/lib/utils/labels";
import {
  formatOrderNumber,
  getDeliveryStage,
  isCollectibleOrder,
} from "@/lib/domain/orders";
import {
  canDeliverOrder,
  canEditOrder,
  canEvaluateOrder,
  canRegisterCustomerPayment,
  canRegisterReturn,
} from "@/lib/domain/permissions";
import {
  INITIAL_ORDER_FILTERS,
  ORDER_FILTER_PRESETS,
  applyOrderPreset,
} from "@/lib/domain/order-filters";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { getPendingBalanceUsd, type Order } from "@/types";
import { useOrdersPage } from "@/lib/hooks/use-orders-page";

const AssignPortfolioModal = dynamic(
  () => import("@/components/orders/assign-portfolio-modal").then((m) => m.AssignPortfolioModal),
  { ssr: false },
);
const OrderActionModals = dynamic(
  () => import("@/components/orders/order-action-modals").then((m) => m.OrderActionModals),
  { ssr: false },
);
const OrderFiltersModal = dynamic(
  () => import("@/components/orders/order-filters-modal").then((m) => m.OrderFiltersModal),
  { ssr: false },
);

export default function PedidosPage() {
  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("cards");
  const { formatRef } = useCurrencyRef();

  const {
    user,
    router,
    orders,
    customers,
    customersMap,
    states,
    zonesFilteredByState,
    promoters,
    supervisors,
    collectors,
    eligibleCollectors,
    profilesMap,
    getCustomerName,
    searchText,
    updateSearch,
    filters,
    setFilters,
    activePreset,
    activeChips,
    hasActiveFilters,
    filtersModalOpen,
    setFiltersModalOpen,
    results,
    totalBoxes,
    paginatedOrders,
    hasMoreOrders,
    remainingOrdersCount,
    loadMoreOrders,
    ordersSentinelRef,
    showAmounts,
    canCreate,
    canManagePortfolio,
    portfolioManagementMode,
    setPortfolioManagementMode,
    selectedOrderIds,
    setSelectedOrderIds,
    visibleOverdueOrders,
    selectedOrdersList,
    totalSelectedUsd,
    toggleSelection,
    toggleSelectAllOverdue,
    assignModalOpen,
    setAssignModalOpen,
    assigningBatch,
    applyBatchAssignment,
    processing,
    changeOrderStatus,
    orderActions,
    buildOrderMenu,
    loadData,
  } = useOrdersPage();

  if (!user) return <LoadingScreen />;
  if (orders === null) return <LoadingScreen label="Cargando pedidos…" />;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Pedidos"
        subtitle={`${formatNumber(results.length)} pedidos · ${formatNumber(totalBoxes)} ${totalBoxes === 1 ? "unidad" : "unidades"}`}
        action={
          <div className="hidden md:flex items-center gap-2">
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
            {canManagePortfolio && (
              <Button
                size="sm"
                variant={portfolioManagementMode ? "primary" : "secondary"}
                onClick={() => {
                  setPortfolioManagementMode((prev) => !prev);
                  if (portfolioManagementMode) {
                    setSelectedOrderIds(new Set());
                  }
                }}
                className={cn(
                  "gap-1.5 font-bold transition-all",
                  portfolioManagementMode && "bg-primary text-primary-foreground border border-primary",
                )}
              >
                <Users className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Gestionar Cartera</span>
                <span className="sm:hidden">Cartera</span>
              </Button>
            )}
            {canCreate ? (
              <Button size="sm" onClick={() => router.push("/pedidos/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Nuevo
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="scroll-fade-x flex items-center gap-1.5 py-0.5">
        {ORDER_FILTER_PRESETS.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <Button
              key={preset.id}
              type="button"
              variant={isActive ? "primary" : "secondary"}
              size="sm"
              onClick={() => setFilters((prev) => applyOrderPreset(preset.id, prev))}
              className={cn(
                "rounded-full h-9 min-h-[36px] px-3.5 text-xs font-semibold shrink-0 shadow-none",
                isActive ? "border border-primary" : "border-border/90",
              )}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <FilterSearchBar
          value={searchText}
          onChange={updateSearch}
          placeholder="N° pedido, cliente, cédula o teléfono"
          searchAriaLabel="Buscar pedidos"
          onOpenFilters={() => setFiltersModalOpen(true)}
          activeFilterCount={activeChips.length}
        />

        <ActiveFilterChipsBar
          chips={activeChips}
          onClearAll={() => setFilters(INITIAL_ORDER_FILTERS)}
        />

        {canManagePortfolio && portfolioManagementMode && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-primary-soft/60 border border-primary-border p-3 sm:px-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSelectAllOverdue}
                disabled={visibleOverdueOrders.length === 0}
                className="flex min-h-[44px] items-center gap-2 rounded-xl px-2 -ml-2 text-xs font-bold text-foreground cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:text-primary transition-colors"
              >
                {visibleOverdueOrders.length > 0 &&
                visibleOverdueOrders.every((p) => selectedOrderIds.has(p.id)) ? (
                  <CheckSquare className="h-4 w-4 text-primary" aria-hidden />
                ) : (
                  <Square className="h-4 w-4 text-muted" aria-hidden />
                )}
                <span>
                  Seleccionar todos los vencidos ({visibleOverdueOrders.length})
                </span>
              </button>
              {selectedOrderIds.size > 0 && (
                <span className="text-xs font-medium text-muted">
                  · {selectedOrderIds.size} marcados
                </span>
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPortfolioManagementMode(false);
                setSelectedOrderIds(new Set());
              }}
              className="text-xs min-h-[44px] text-muted hover:text-foreground"
            >
              Cerrar selección
            </Button>
          </div>
        )}
      </div>

      {orders === null ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="flex h-36 items-center justify-center p-4">
              <Spinner />
            </Card>
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          icon={Package}
          title={searchText || hasActiveFilters ? "Sin resultados" : "No hay pedidos todavía"}
          description={
            searchText || hasActiveFilters
              ? "Prueba con otra búsqueda o quita alguno de los filtros."
              : "Registra el primer pedido de uno de tus clientes."
          }
          action={
            !searchText && !hasActiveFilters && canCreate ? (
              <Button onClick={() => router.push("/pedidos/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Nuevo pedido
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          {effectiveMode === "table" ? (
            <DataLedgerTable<Order>
              ariaLabel="Tabla de pedidos"
              rows={paginatedOrders}
              getRowKey={(o) => o.id}
              onRowClick={(o) => router.push(`/pedidos/${o.id}`)}
              isRowSelected={(o) => selectedOrderIds.has(o.id)}
              columns={[
                {
                  key: "pedido",
                  header: "Pedido",
                  render: (order) => (
                    <Link
                      href={`/pedidos/${order.id}`}
                      className="inline-flex items-center gap-1.5 font-mono tabular-nums font-bold text-primary hover:underline"
                    >
                      <IdChip tone="primary">{formatOrderNumber(order)}</IdChip>
                    </Link>
                  ),
                },
                {
                  key: "cliente",
                  header: "Cliente",
                  render: (order) => (
                    <Link
                      href={`/pedidos/${order.id}`}
                      className="font-bold text-foreground hover:text-primary transition-colors"
                    >
                      {getCustomerName(order.cliente_id)}
                    </Link>
                  ),
                },
                {
                  key: "estado",
                  header: "Estado",
                  render: (order) => {
                    const stage = getDeliveryStage(order.estado);
                    const isPrizeReady =
                      Boolean(order.con_premio) &&
                      (order.estado === "entregado" || order.estado === "cerrado") &&
                      (order.deuda_estado === "pagado" || Boolean(order.premio_concesion)) &&
                      order.descuento_usd <= 0 &&
                      order.recargo_mora_usd <= 0;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge data-testid="order-status-badge" tone={stage.tone}>
                          {stage.label}
                        </Badge>
                        <Badge tone={SALE_TYPE_TONES[order.tipo_venta]}>
                          {order.tipo_venta === "credito" ? "Crédito" : "Contado"}
                        </Badge>
                        {order.con_premio ? (
                          <Badge tone={isPrizeReady ? "success" : "primary"}>
                            <Gift className="h-3 w-3 mr-1 inline-block" aria-hidden />
                            {isPrizeReady
                              ? `Elegible · ${order.premio_solicitado_nombre || "Premio"}`
                              : order.premio_solicitado_nombre || "Con premio"}
                          </Badge>
                        ) : null}
                      </div>
                    );
                  },
                },
                {
                  key: "unidades",
                  header: "Unidades",
                  align: "right",
                  render: (order) => (
                    <span className="font-mono tabular-nums font-semibold text-foreground">
                      {formatNumber(order.cantidad)}
                    </span>
                  ),
                },
                {
                  key: "vencimiento",
                  header: "Vencimiento",
                  render: (order) => (
                    <span
                      className={cn(
                        "font-mono tabular-nums text-xs",
                        order.deuda_estado === "vencido"
                          ? "text-danger font-bold"
                          : "text-muted",
                      )}
                    >
                      {order.fecha_vencimiento
                        ? formatDate(order.fecha_vencimiento)
                        : order.deuda_estado === "vencido"
                          ? "Vencido"
                          : "Por definir"}
                    </span>
                  ),
                },
                ...(showAmounts
                  ? [
                      {
                        key: "total",
                        header: "Total",
                        align: "right" as const,
                        render: (order: Order) => (
                          <span className="font-mono tabular-nums font-semibold text-foreground">
                            {formatRef(order.monto_total_usd)}
                          </span>
                        ),
                      },
                      {
                        key: "saldo",
                        header: "Saldo",
                        align: "right" as const,
                        render: (order: Order) => {
                          const bal = getPendingBalanceUsd(order);
                          return (
                            <span
                              className={cn(
                                "font-mono tabular-nums font-bold",
                                bal <= 0.009
                                  ? "text-success"
                                  : order.deuda_estado === "vencido"
                                    ? "text-danger"
                                    : "text-foreground",
                              )}
                            >
                              {formatRef(bal > 0.009 ? bal : 0)}
                            </span>
                          );
                        },
                      },
                    ]
                  : []),
                {
                  key: "acciones",
                  header: "Acción",
                  align: "right",
                  render: (order) => {
                    const bal = getPendingBalanceUsd(order);
                    const canApprove = canEvaluateOrder(user.role) && order.estado === "captado";
                    const canDeliver = canDeliverOrder(user.role) && order.estado === "evaluado";
                    const canCollect =
                      canRegisterCustomerPayment(user.role) &&
                      bal > 0 &&
                      isCollectibleOrder(order.estado);
                    return (
                      <div className="flex items-center justify-end gap-1.5">
                        {canApprove ? (
                          <Button
                            size="compact"
                            variant="success"
                            disabled={processing}
                            onClick={() => void changeOrderStatus(order, "evaluado")}
                          >
                            Aprobar
                          </Button>
                        ) : canDeliver ? (
                          <Button
                            size="compact"
                            disabled={processing}
                            onClick={() => void changeOrderStatus(order, "entregado")}
                          >
                            Entregar
                          </Button>
                        ) : canCollect ? (
                          <Button
                            size="compact"
                            disabled={processing}
                            onClick={() => orderActions.openPaymentModal(order)}
                          >
                            Cobrar
                          </Button>
                        ) : null}
                        <OrderCardMenu order={order} menuItems={buildOrderMenu(order)} />
                      </div>
                    );
                  },
                },
              ]}
            />
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full">
              {paginatedOrders.map((order) => {
                const customer = customersMap.get(order.cliente_id);
                return (
                  <li key={order.id}>
                    <OrderCard
                      order={order}
                      customerName={getCustomerName(order.cliente_id)}
                      customerPhone={customer?.telefono}
                      customerLatitude={customer?.latitud}
                      customerLongitude={customer?.longitud}
                      showAmounts={showAmounts}
                      processing={processing}
                      selectionMode={canManagePortfolio && portfolioManagementMode}
                      selectable={
                        order.deuda_estado === "vencido" && getPendingBalanceUsd(order) > 0
                      }
                      selected={selectedOrderIds.has(order.id)}
                      onToggleSelect={() => toggleSelection(order.id)}
                      collectorName={
                        order.cobrador_asignado_id
                          ? (profilesMap.get(order.cobrador_asignado_id) ?? null)
                          : null
                      }
                      menuItems={buildOrderMenu(order)}
                      onEdit={
                        canEditOrder(user.role, user.id, order)
                          ? (p) => router.push(`/pedidos/${p.id}/editar`)
                          : undefined
                      }
                      onReturn={
                        canRegisterReturn(user.role)
                          ? (p) => orderActions.openReturnModal(p)
                          : undefined
                      }
                      onApprove={
                        canEvaluateOrder(user.role) && !processing
                          ? (p) => changeOrderStatus(p, "evaluado")
                          : undefined
                      }
                      onDeliver={
                        canDeliverOrder(user.role) && !processing
                          ? (p) => changeOrderStatus(p, "entregado")
                          : undefined
                      }
                      onCollect={
                        canRegisterCustomerPayment(user.role)
                          ? (p) => orderActions.openPaymentModal(p)
                          : undefined
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}

          {hasMoreOrders ? (
            <div ref={ordersSentinelRef} className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadMoreOrders}
              >
                Mostrar más pedidos ({formatNumber(remainingOrdersCount)} restantes)
              </Button>
            </div>
          ) : null}
        </>
      )}

      {filtersModalOpen ? (
        <OrderFiltersModal
          open={filtersModalOpen}
          onClose={() => setFiltersModalOpen(false)}
          filters={filters}
          onFiltersChange={setFilters}
          states={states}
          zonesFilteredByState={zonesFilteredByState}
          promoters={promoters}
          supervisors={supervisors}
          collectors={collectors}
          totalResults={results.length}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={() => setFilters(INITIAL_ORDER_FILTERS)}
        />
      ) : null}

      {canManagePortfolio && (
        <>
          <PortfolioAssignmentBar
            selectedCount={selectedOrdersList.length}
            totalSelectedUsd={totalSelectedUsd}
            processing={assigningBatch}
            onAssign={() => setAssignModalOpen(true)}
            onDeselectAll={() => setSelectedOrderIds(new Set())}
          />

          {assignModalOpen ? (
            <AssignPortfolioModal
              open={assignModalOpen}
              orders={selectedOrdersList}
              customersMap={new Map(customers.map((c) => [c.id, c.nombre]))}
              collectors={eligibleCollectors}
              processing={assigningBatch}
              onConfirm={(newCollectorId: string | null) =>
                void applyBatchAssignment(newCollectorId)
              }
              onClose={() => setAssignModalOpen(false)}
            />
          ) : null}
        </>
      )}

      <OrderActionModals
        actions={orderActions}
        getCustomerName={getCustomerName}
        collectors={eligibleCollectors}
        onPaymentSaved={() => void loadData()}
      />
    </div>
  );
}
