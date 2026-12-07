"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { MapPin, Plus, Users } from "lucide-react";
import { CustomerCard } from "@/components/customers/customer-card";
import { CreditScoreRing } from "@/components/customers/credit-score-ring";
import { CardMenu } from "@/components/ui/action-menu";
import { ActiveFilterChipsBar } from "@/components/ui/active-filter-chips-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { DataLedgerTable } from "@/components/ui/data-ledger-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input, Select } from "@/components/ui/input";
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
  SCORE_LABELS,
  type ScoreFilter,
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

export default function ClientesPage() {
  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("cards");
  const { formatRef } = useCurrencyRef();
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
        <Modal
          open={filtersModalOpen}
          title="Filtros y orden de clientes"
          onClose={() => setFiltersModalOpen(false)}
        >
          <div className="flex flex-col gap-4">
            <Field label="Ordenar lista por" htmlFor="f-orden">
              <Select
                id="f-orden"
                value={filters.orden}
                onChange={(e) => setAdvancedFilter("orden", e.target.value as CustomerSortOrder)}
              >
                <option value="nombre_asc">Alfabético: A → Z</option>
                <option value="nombre_desc">Alfabético: Z → A</option>
                <option value="recientes">Más recientes primero</option>
                <option value="antiguos">Más antiguos primero</option>
                <option value="score_desc">Mayor score crediticio</option>
                <option value="credito_desc">Mayor límite de crédito</option>
              </Select>
            </Field>

            <Field label="Estado geográfico" htmlFor="f-estado-geo">
              <Select
                id="f-estado-geo"
                value={filters.estadoGeoId}
                onChange={(e) => {
                  const val = e.target.value;
                  setFilters((prev) => ({
                    ...prev,
                    estadoGeoId: val,
                    zonasIds: [],
                  }));
                }}
              >
                <option value="">Todos los estados</option>
                {states.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted">
                Zonas {filters.estadoGeoId ? "(del estado seleccionado)" : ""}
              </label>
              <ZoneMultiSelect
                zonas={availableZones}
                selectedIds={filters.zonasIds}
                onChange={(ids) => setFilters((prev) => ({ ...prev, zonasIds: ids }))}
                placeholder="Buscar zona por nombre..."
              />
            </div>

            <Field label="Estado de deuda" htmlFor="f-deuda">
              <Select
                id="f-deuda"
                value={filters.deuda}
                onChange={(e) => setAdvancedFilter("deuda", e.target.value as DeudaEstado | "")}
              >
                <option value="">Todos</option>
                {DEBT_STATUSES.map((d) => (
                  <option key={d} value={d}>
                    {DEUDA_ESTADO_LABELS[d]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Score crediticio" htmlFor="f-score">
              <Select
                id="f-score"
                value={filters.score}
                onChange={(e) => setAdvancedFilter("score", e.target.value as ScoreFilter)}
              >
                <option value="">Todos</option>
                <option value="alto">{SCORE_LABELS.alto}</option>
                <option value="medio">{SCORE_LABELS.medio}</option>
                <option value="bajo">{SCORE_LABELS.bajo}</option>
              </Select>
            </Field>

            <Field label="Historial de pedidos" htmlFor="f-nuevos">
              <Select
                id="f-nuevos"
                value={filters.nuevos}
                onChange={(e) => setAdvancedFilter("nuevos", e.target.value as OrderHistoryFilter)}
              >
                <option value="">Todos</option>
                <option value="nuevos">{ORDER_HISTORY_LABELS.nuevos}</option>
                <option value="conPedidos">{ORDER_HISTORY_LABELS.conPedidos}</option>
              </Select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Capturado desde" htmlFor="f-desde">
                <Input
                  id="f-desde"
                  type="date"
                  value={filters.desde}
                  onChange={(e) => setAdvancedFilter("desde", e.target.value)}
                />
              </Field>
              <Field label="Capturado hasta" htmlFor="f-hasta">
                <Input
                  id="f-hasta"
                  type="date"
                  value={filters.hasta}
                  onChange={(e) => setAdvancedFilter("hasta", e.target.value)}
                />
              </Field>
            </div>

            <div className="pt-1">
              <FormActionBar
                submitType="button"
                size="md"
                cancelLabel="Limpiar"
                submitLabel={`Aplicar (${formatNumber(results.length)})`}
                cancelDisabled={!hasActiveFilters && filters.orden === "nombre_asc"}
                onCancel={() => setFilters(INITIAL_CUSTOMER_FILTERS)}
                onSubmit={() => setFiltersModalOpen(false)}
              />
            </div>
          </div>
        </Modal>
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
    </div>
  );
}
