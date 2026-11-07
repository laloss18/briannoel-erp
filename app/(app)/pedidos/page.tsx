"use client";

import dynamic from "next/dynamic";
import {
  CheckSquare,
  Package,
  Plus,
  Square,
  Users,
} from "lucide-react";
import { OrderCard } from "@/components/orders/order-card";
import { PortfolioAssignmentBar } from "@/components/orders/portfolio-assignment-bar";
import { OrderActionModals } from "@/components/orders/order-action-modals";
import { ActiveFilterChipsBar } from "@/components/ui/active-filter-chips-bar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import {
  canDeliverOrder,
  canEvaluateOrder,
  canRegisterCustomerPayment,
} from "@/lib/domain/permissions";
import {
  INITIAL_ORDER_FILTERS,
  ORDER_FILTER_PRESETS,
  applyOrderPreset,
} from "@/lib/domain/order-filters";
import { getPendingBalanceUsd } from "@/types";
import { useOrdersPage } from "@/lib/hooks/use-orders-page";

const AssignPortfolioModal = dynamic(
  () => import("@/components/orders/assign-portfolio-modal").then((m) => m.AssignPortfolioModal),
  { ssr: false },
);
const OrderFiltersModal = dynamic(
  () => import("@/components/orders/order-filters-modal").then((m) => m.OrderFiltersModal),
  { ssr: false },
);

export default function PedidosPage() {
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
        subtitle={`${formatNumber(results.length)} pedidos · ${formatNumber(totalBoxes)} cajas`}
        action={
          <div className="hidden md:flex items-center gap-2">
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
                  portfolioManagementMode && "bg-primary text-white shadow-sm",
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

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
        {ORDER_FILTER_PRESETS.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <Button
              key={preset.id}
              type="button"
              variant={isActive ? "primary" : "secondary"}
              size="compact"
              onClick={() => setFilters((prev) => applyOrderPreset(preset.id, prev))}
              className={cn(
                "rounded-full px-4 min-h-[38px] text-xs font-bold shrink-0 shadow-2xs",
                isActive ? "shadow-xs" : "border-border/80",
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
          placeholder="Cliente, cédula o teléfono"
          searchAriaLabel="Buscar pedidos"
          onOpenFilters={() => setFiltersModalOpen(true)}
          activeFilterCount={activeChips.length}
        />

        <ActiveFilterChipsBar
          chips={activeChips}
          onClearAll={() => setFilters(INITIAL_ORDER_FILTERS)}
        />

        {canManagePortfolio && portfolioManagementMode && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-primary-soft/40 border border-primary/25 p-3 sm:px-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSelectAllOverdue}
                disabled={visibleOverdueOrders.length === 0}
                className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:text-primary transition-colors"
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
              className="text-xs h-8 text-muted hover:text-foreground"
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
