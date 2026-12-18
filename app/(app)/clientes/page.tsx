"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRightLeft, MapPin, Plus, Users } from "lucide-react";
import { CustomerCard } from "@/components/customers/customer-card";
import { CreditScoreRing } from "@/components/customers/credit-score-ring";
import { CardMenu } from "@/components/ui/action-menu";
import { ActiveFilterChipsBar } from "@/components/ui/active-filter-chips-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { DataLedgerTable } from "@/components/ui/data-ledger-table";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FilterDateInput,
  FilterDrawer,
  FilterPillGroup,
  FilterRangeSlider,
  FilterSection,
  FilterSelect,
} from "@/components/ui/filter-drawer";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import {
  ViewModeToggle,
  useResponsiveViewMode,
} from "@/components/ui/view-mode-toggle";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatNumber } from "@/lib/utils/format";
import { DEUDA_ESTADO_LABELS } from "@/lib/utils/labels";
import type { Customer, DeudaEstado } from "@/types";
import {
  type CustomerSortOrder,
  DEBT_STATUSES,
  INITIAL_CUSTOMER_FILTERS,
  ORDER_HISTORY_LABELS,
  type OrderHistoryFilter,
  STATUS_FILTERS,
  type StatusFilter,
  useCustomersPage,
} from "@/lib/hooks/use-customers-page";

export type { CustomerSortOrder };
export type OrdenClientes = CustomerSortOrder;

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);

const TransferPortfolioModal = dynamic(
  () =>
    import("@/components/customers/transfer-portfolio-modal").then(
      (m) => m.TransferPortfolioModal,
    ),
  { ssr: false },
);

export default function ClientesPage() {
  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("cards");
  const { formatRef } = useCurrencyRef();
  const [transferModalOpen, setTransferModalOpen] = useState(false);

  useEffect(() => {
    const handleFabAction = (event: Event) => {
      const detail = (event as CustomEvent<{ action?: string }>).detail;
      if (detail?.action === "traspasar-cartera") {
        setTransferModalOpen(true);
      }
    };
    window.addEventListener("fab-clientes-action", handleFabAction);
    return () => window.removeEventListener("fab-clientes-action", handleFabAction);
  }, []);
  const {
    user,
    router,
    customers,
    states,
    ordersByCustomer,
    summariesByCustomer,
    scoresByCustomer,
    zonesMap,
    availableZones,
    results,
    paginatedCustomers,
    hasMoreCustomers,
    remainingCustomersCount,
    loadMoreCustomers,
    customersSentinelRef,
    searchText,
    updateSearch,
    statusFilter,
    setStatusFilter,
    filters,
    setFilters,
    setAdvancedFilter,
    activeChips,
    hasActiveFilters,
    filtersModalOpen,
    setFiltersModalOpen,
    customerToDelete,
    setCustomerToDelete,
    deleting,
    deleteError,
    confirmDelete,
    showAmounts,
    canCreate,
    canManageZones,
    buildCustomerMenu,
  } = useCustomersPage();

  if (!user) return <LoadingScreen />;
  if (customers === null) return <LoadingScreen label="Cargando clientes…" />;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Clientes"
        subtitle={`${formatNumber(results.length)} en tu cartera`}
        action={
          <div className="hidden md:flex items-center gap-2">
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
            {user.role === "owner" || user.role === "admin" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTransferModalOpen(true)}
              >
                <ArrowRightLeft className="h-4 w-4" aria-hidden />
                Traspasar cartera
              </Button>
            ) : null}
            {canManageZones ? (
              <Button variant="secondary" size="sm" onClick={() => router.push("/zonas")}>
                <MapPin className="h-4 w-4" aria-hidden />
                Zonas
              </Button>
            ) : null}
            {canCreate ? (
              <Button size="sm" onClick={() => router.push("/clientes/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Capturar
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-col gap-2">
        <FilterSearchBar
          value={searchText}
          onChange={updateSearch}
          placeholder="Buscar por nombre, cédula o teléfono"
          searchAriaLabel="Buscar clientes"
          onOpenFilters={() => setFiltersModalOpen(true)}
          activeFilterCount={activeChips.length}
        />

        <ActiveFilterChipsBar
          chips={activeChips}
          onClearAll={() => setFilters(INITIAL_CUSTOMER_FILTERS)}
        />

        <CapsuleToggle
          size="sm"
          fullWidth
          options={STATUS_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as StatusFilter)}
        />
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={Users}
          title={searchText || hasActiveFilters ? "Sin resultados" : "No hay clientes capturados aún"}
          description={
            searchText || hasActiveFilters
              ? "Prueba con otra búsqueda o quita alguno de los filtros."
              : "Captura el primer cliente para empezar tu cartera."
          }
          action={
            !searchText && !hasActiveFilters && canCreate ? (
              <Button onClick={() => router.push("/clientes/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Capturar cliente
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          {effectiveMode === "table" ? (
            <DataLedgerTable<Customer>
              ariaLabel="Tabla de clientes"
              rows={paginatedCustomers}
              getRowKey={(c) => c.id}
              onRowClick={(c) => router.push(`/clientes/${c.id}`)}
              columns={[
                {
                  key: "cliente",
                  header: "Cliente",
                  render: (c) => (
                    <Link
                      href={`/clientes/${c.id}`}
                      className="font-bold text-foreground hover:text-primary transition-colors"
                    >
                      {c.nombre}
                    </Link>
                  ),
                },
                {
                  key: "zona",
                  header: "Zona / Dirección",
                  render: (c) => {
                    const zone = c.zona_id ? zonesMap.get(c.zona_id) : null;
                    return (
                      <span className="text-muted">
                        {zone ? <strong className="text-foreground font-semibold">{zone.nombre} · </strong> : null}
                        {c.direccion}
                      </span>
                    );
                  },
                },
                {
                  key: "score",
                  header: "Score",
                  render: (c) => {
                    const sum = summariesByCustomer.get(c.id);
                    const sc = scoresByCustomer.get(c.id) ?? 50;
                    return (
                      <CreditScoreRing
                        score={sc}
                        ordersCount={sum?.pedidos ?? 0}
                        daysSinceLastOrder={sum?.diasUltimoPedido ?? null}
                      />
                    );
                  },
                },
                {
                  key: "pedidos",
                  header: "Pedidos",
                  align: "right",
                  render: (c) => {
                    const sum = summariesByCustomer.get(c.id);
                    return (
                      <span className="font-mono tabular-nums font-semibold text-foreground">
                        {formatNumber(sum?.pedidos ?? 0)}
                      </span>
                    );
                  },
                },
                {
                  key: "estado_financiero",
                  header: "Cartera",
                  align: "right",
                  render: (c) => {
                    const sum = summariesByCustomer.get(c.id);
                    const hasDebt =
                      sum &&
                      (sum.deudaEstado === "vencido" ||
                        sum.deudaEstado === "pagando" ||
                        sum.deudaEstado === "pendiente");
                    return (
                      <div className="flex items-center justify-end gap-1.5">
                        {c.saldo_a_favor_usd && c.saldo_a_favor_usd > 0 ? (
                          <Badge tone="success" size="sm">
                            Billetera {showAmounts ? formatRef(c.saldo_a_favor_usd) : ""}
                          </Badge>
                        ) : null}
                        {hasDebt && sum ? (
                          <Badge
                            tone={sum.deudaEstado === "vencido" ? "danger" : "warning"}
                            size="sm"
                          >
                            Deuda {showAmounts && sum.deudaUsd > 0 ? formatRef(sum.deudaUsd) : ""}
                          </Badge>
                        ) : (
                          <span className="text-muted">Al día</span>
                        )}
                      </div>
                    );
                  },
                },
                {
                  key: "acciones",
                  header: "Acción",
                  align: "right",
                  render: (c) => (
                    <div className="flex items-center justify-end">
                      <CardMenu
                        items={buildCustomerMenu(c)}
                        className="min-h-[44px] min-w-[44px]"
                      />
                    </div>
                  ),
                },
              ]}
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {paginatedCustomers.map((customer) => (
                <li key={customer.id}>
                  <CustomerCard
                    customer={customer}
                    orders={ordersByCustomer.get(customer.id) ?? []}
                    summary={summariesByCustomer.get(customer.id)}
                    score={scoresByCustomer.get(customer.id)}
                    zone={customer.zona_id ? (zonesMap.get(customer.zona_id) ?? null) : null}
                    showAmounts={showAmounts}
                    menuItems={buildCustomerMenu(customer)}
                  />
                </li>
              ))}
            </ul>
          )}
          {hasMoreCustomers ? (
            <div ref={customersSentinelRef} className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadMoreCustomers}
              >
                Mostrar más clientes ({formatNumber(remainingCustomersCount)} restantes)
              </Button>
            </div>
          ) : null}
        </>
      )}

      {filtersModalOpen ? (
        <FilterDrawer
          open={filtersModalOpen}
          title="Filtros de clientes"
          onClose={() => setFiltersModalOpen(false)}
          resultsCount={results.length}
          resultsLabel={results.length === 1 ? "cliente" : "clientes"}
          hasActiveFilters={hasActiveFilters || filters.orden !== "nombre_asc"}
          onReset={() => setFilters(INITIAL_CUSTOMER_FILTERS)}
        >
          <FilterSection title="Orden y ubicación">
            <FilterSelect
              id="f-orden"
              label="Ordenar por"
              value={filters.orden}
              defaultValue="nombre_asc"
              searchPlaceholder="Buscar orden…"
              options={[
                { id: "nombre_asc", label: "Alfabético: A → Z" },
                { id: "nombre_desc", label: "Alfabético: Z → A" },
                { id: "recientes", label: "Más recientes primero" },
                { id: "antiguos", label: "Más antiguos primero" },
                { id: "score_desc", label: "Mayor score crediticio" },
                { id: "credito_desc", label: "Mayor límite de crédito" },
              ]}
              onChange={(val) => setAdvancedFilter("orden", val as CustomerSortOrder)}
            />

            <FilterSelect
              id="f-estado-geo"
              label="Estado geográfico"
              value={filters.estadoGeoId}
              defaultValue=""
              searchPlaceholder="Buscar estado…"
              options={[
                { id: "", label: "Todos los estados" },
                ...[...states]
                  .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }))
                  .map((e) => ({ id: e.id, label: e.nombre })),
              ]}
              onChange={(val) => {
                setFilters((prev) => ({
                  ...prev,
                  estadoGeoId: val,
                  zonasIds: [],
                }));
              }}
            />

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground/80">
                Zonas {filters.estadoGeoId ? "(del estado seleccionado)" : ""}
              </label>
              <ZoneMultiSelect
                zonas={availableZones}
                selectedIds={filters.zonasIds}
                onChange={(ids) => setFilters((prev) => ({ ...prev, zonasIds: ids }))}
                placeholder="Buscar zona por nombre..."
              />
            </div>
          </FilterSection>

          <FilterSection title="Perfil y estado">
            <FilterPillGroup
              label="Estado de deuda"
              options={[
                { value: "" as DeudaEstado | "", label: "Todos" },
                ...DEBT_STATUSES.map((d) => ({
                  value: d as DeudaEstado | "",
                  label: DEUDA_ESTADO_LABELS[d],
                })),
              ]}
              value={filters.deuda}
              onChange={(val) => setAdvancedFilter("deuda", val)}
            />

            <FilterRangeSlider
              label="Score crediticio"
              min={0}
              max={100}
              step={5}
              valueMin={filters.scoreMin}
              valueMax={filters.scoreMax}
              unit="pts"
              onChange={(nextMin, nextMax) =>
                setFilters((prev) => ({
                  ...prev,
                  scoreMin: nextMin,
                  scoreMax: nextMax,
                }))
              }
            />

            <FilterPillGroup
              label="Historial de pedidos"
              options={[
                { value: "" as OrderHistoryFilter, label: "Todos" },
                { value: "nuevos" as OrderHistoryFilter, label: ORDER_HISTORY_LABELS.nuevos },
                {
                  value: "conPedidos" as OrderHistoryFilter,
                  label: ORDER_HISTORY_LABELS.conPedidos,
                },
              ]}
              value={filters.nuevos}
              onChange={(val) => setAdvancedFilter("nuevos", val)}
            />
          </FilterSection>

          <FilterSection title="Fecha de captura">
            <div className="grid grid-cols-2 gap-2.5">
              <FilterDateInput
                id="f-desde"
                label="Desde"
                value={filters.desde}
                onChange={(iso) => setAdvancedFilter("desde", iso)}
                alignPopover="left"
              />
              <FilterDateInput
                id="f-hasta"
                label="Hasta"
                value={filters.hasta}
                onChange={(iso) => setAdvancedFilter("hasta", iso)}
                alignPopover="right"
              />
            </div>
          </FilterSection>
        </FilterDrawer>
      ) : null}

      {customerToDelete ? (
        <Modal
          open={Boolean(customerToDelete)}
          title="Eliminar cliente"
          onClose={() => setCustomerToDelete(null)}
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-foreground">
              Vas a eliminar a{" "}
              <span className="font-semibold">{customerToDelete?.nombre}</span>. Esta acción no se puede
              deshacer.
            </p>
            {deleteError ? (
              <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{deleteError}</p>
            ) : null}
            <FormActionBar
              submitType="button"
              submitVariant="danger"
              cancelLabel="Cancelar"
              submitLabel="Eliminar"
              loading={deleting}
              onCancel={() => setCustomerToDelete(null)}
              onSubmit={() => void confirmDelete()}
            />
          </div>
        </Modal>
      ) : null}

      {transferModalOpen ? (
        <TransferPortfolioModal
          open={transferModalOpen}
          onClose={() => setTransferModalOpen(false)}
          customers={customers}
          zones={Array.from(zonesMap.values())}
        />
      ) : null}
    </div>
  );
}
