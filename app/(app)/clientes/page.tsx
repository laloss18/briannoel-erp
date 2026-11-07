"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { CustomerCard } from "@/components/customers/customer-card";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { getDataProvider } from "@/lib/data";
import { dataCache } from "@/lib/data/cache";
import { matchesPhone, formatNumber } from "@/lib/utils/format";
import { useProgressiveList } from "@/lib/hooks/use-progressive-list";
import {
  filterCustomersByPermission,
  canCreateCustomer,
  canEditCustomer,
  canDeleteCustomer,
  canViewAmounts,
} from "@/lib/domain/permissions";
import type { CardAction } from "@/components/ui/action-menu";
import { useSession } from "@/lib/session/session-provider";
import { buildCustomerSummariesMap } from "@/lib/domain/customers";
import { DEUDA_ESTADO_LABELS } from "@/lib/utils/labels";
import { calculateCreditScore } from "@/lib/domain/credit-score";
import type { Customer, DeudaEstado, Estado, Municipio, Order, Zona } from "@/types";

type StatusFilter = "todos" | "activos" | "inactivos";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "activos", label: "Activos" },
  { id: "inactivos", label: "Inactivos" },
];

type ScoreFilter = "" | "alto" | "medio" | "bajo";
type OrderHistoryFilter = "" | "nuevos" | "conPedidos";

export type CustomerSortOrder =
  | "nombre_asc"
  | "nombre_desc"
  | "recientes"
  | "antiguos"
  | "score_desc"
  | "credito_desc";

/** Backwards-compatible alias */
export type OrdenClientes = CustomerSortOrder;

interface CustomerFilters {
  estadoGeoId: string;
  zonasIds: string[];
  deuda: DeudaEstado | "";
  score: ScoreFilter;
  nuevos: OrderHistoryFilter;
  desde: string;
  hasta: string;
  orden: CustomerSortOrder;
}

const INITIAL_FILTERS: CustomerFilters = {
  estadoGeoId: "",
  zonasIds: [],
  deuda: "",
  score: "",
  nuevos: "",
  desde: "",
  hasta: "",
  orden: "nombre_asc",
};

const DEBT_STATUSES: DeudaEstado[] = ["pendiente", "pagando", "vencido", "pagado"];

function classifyScore(score: number): ScoreFilter {
  if (score >= 70) return "alto";
  if (score >= 40) return "medio";
  return "bajo";
}

const SCORE_LABELS: Record<Exclude<ScoreFilter, "">, string> = {
  alto: "Score alto",
  medio: "Score medio",
  bajo: "Score bajo",
};

const ORDER_HISTORY_LABELS: Record<Exclude<OrderHistoryFilter, "">, string> = {
  nuevos: "Sin pedidos",
  conPedidos: "Con pedidos",
};

export default function ClientesPage() {
  const { user } = useSession();
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[] | null>(() =>
    dataCache.get<Customer[]>("clientes"),
  );
  const [orders, setOrders] = useState<Order[]>(
    () => dataCache.get<Order[]>("pedidos") ?? [],
  );
  const [zones, setZones] = useState<Zona[]>(
    () => dataCache.get<Zona[]>("zonas") ?? [],
  );
  const [states, setStates] = useState<Estado[]>(
    () => dataCache.get<Estado[]>("estados") ?? [],
  );
  const [municipalities, setMunicipalities] = useState<Municipio[]>(
    () => dataCache.get<Municipio[]>("municipios") ?? [],
  );
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);
  const [filters, setFilters] = useState<CustomerFilters>(INITIAL_FILTERS);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function refreshData() {
    const provider = getDataProvider();
    const [c, p, z, e, m] = await Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listZonas(),
      provider.listEstados(),
      provider.listMunicipios(),
    ]);
    setCustomers(c);
    setOrders(p);
    setZones(z);
    setStates(e);
    setMunicipalities(m);
  }

  async function confirmDelete() {
    if (!customerToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await getDataProvider().deleteCliente(customerToDelete.id);
      setCustomerToDelete(null);
      await refreshData();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "No se pudo eliminar el cliente.");
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listZonas(),
      provider.listEstados(),
      provider.listMunicipios(),
    ]).then(([c, p, z, e, m]) => {
      if (!active) return;
      setCustomers(c);
      setOrders(p);
      setZones(z);
      setStates(e);
      setMunicipalities(m);
    });
    return () => {
      active = false;
    };
  }, []);

  const ordersByCustomer = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const order of orders) {
      if (order.deleted_at === null) {
        const list = map.get(order.cliente_id);
        if (list) list.push(order);
        else map.set(order.cliente_id, [order]);
      }
    }
    return map;
  }, [orders]);

  const summariesByCustomer = useMemo(() => {
    return buildCustomerSummariesMap(orders);
  }, [orders]);

  const scoresByCustomer = useMemo(() => {
    const map = new Map<string, number>();
    if (!customers) return map;
    for (const customer of customers) {
      const customerOrders = ordersByCustomer.get(customer.id) ?? [];
      map.set(customer.id, calculateCreditScore(customer.id, customerOrders));
    }
    return map;
  }, [customers, ordersByCustomer]);

  const zonesMap = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
  const municipalitiesMap = useMemo(
    () => new Map(municipalities.map((m) => [m.id, m])),
    [municipalities],
  );
  const statesMap = useMemo(() => new Map(states.map((e) => [e.id, e])), [states]);

  const zonesFilteredByState = useMemo(() => {
    if (!filters.estadoGeoId) return zones;
    return zones.filter((z) => {
      if (!z.municipio_id) return false;
      const m = municipalitiesMap.get(z.municipio_id);
      return m && m.estado_id === filters.estadoGeoId;
    });
  }, [zones, filters.estadoGeoId, municipalitiesMap]);

  const results = useMemo(() => {
    if (!user || !customers) return [];
    const allowed = filterCustomersByPermission(user.role, user.id, customers, orders).filter(
      (c) => c.deleted_at === null,
    );
    const byStatus = allowed.filter((c) =>
      statusFilter === "todos" ? true : statusFilter === "activos" ? c.activo : !c.activo,
    );
    const byAdvancedFilters = byStatus.filter((c) => {
      if (filters.estadoGeoId) {
        if (!c.zona_id) return false;
        const z = zonesMap.get(c.zona_id);
        if (!z || !z.municipio_id) return false;
        const m = municipalitiesMap.get(z.municipio_id);
        if (!m || m.estado_id !== filters.estadoGeoId) return false;
      }
      if (filters.zonasIds.length > 0) {
        if (!c.zona_id || !filters.zonasIds.includes(c.zona_id)) return false;
      }
      const summary = summariesByCustomer.get(c.id);
      if (filters.deuda && (summary?.deudaEstado ?? null) !== filters.deuda) return false;
      if (filters.score) {
        const sc = scoresByCustomer.get(c.id) ?? 50;
        if (classifyScore(sc) !== filters.score) return false;
      }
      if (filters.nuevos === "nuevos" && (summary?.pedidos ?? 0) > 0) return false;
      if (filters.nuevos === "conPedidos" && (summary?.pedidos ?? 0) === 0) return false;
      const createdDate = c.created_at.slice(0, 10);
      if (filters.desde && createdDate < filters.desde) return false;
      if (filters.hasta && createdDate > filters.hasta) return false;
      return true;
    });

    const q = searchQuery.trim().toLowerCase();
    const filtered = !q
      ? byAdvancedFilters
      : byAdvancedFilters.filter((c) => {
          const zoneName = c.zona_id ? (zonesMap.get(c.zona_id)?.nombre ?? "") : "";
          const doc = `${c.cedula_tipo}${c.cedula_numero}`.toLowerCase();
          return (
            c.nombre.toLowerCase().includes(q) ||
            c.direccion.toLowerCase().includes(q) ||
            matchesPhone(c.telefono, q) ||
            c.cedula_numero.includes(q) ||
            doc.includes(q) ||
            zoneName.toLowerCase().includes(q)
          );
        });

    return [...filtered].sort((a, b) => {
      switch (filters.orden) {
        case "nombre_asc":
          return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
        case "nombre_desc":
          return b.nombre.localeCompare(a.nombre, "es", { sensitivity: "base" });
        case "recientes":
          return b.created_at.localeCompare(a.created_at);
        case "antiguos":
          return a.created_at.localeCompare(b.created_at);
        case "score_desc": {
          const scA = scoresByCustomer.get(a.id) ?? 50;
          const scB = scoresByCustomer.get(b.id) ?? 50;
          return scB - scA;
        }
        case "credito_desc":
          return b.limite_credito - a.limite_credito;
        default:
          return 0;
      }
    });
  }, [
    user,
    customers,
    orders,
    statusFilter,
    filters,
    searchQuery,
    summariesByCustomer,
    scoresByCustomer,
    zonesMap,
    municipalitiesMap,
  ]);

  const availableZones = useMemo(() => {
    const list = customers ?? [];
    const ids = new Set(
      list.filter((c) => c.deleted_at === null && c.zona_id).map((c) => c.zona_id as string),
    );
    return zonesFilteredByState.filter((z) => ids.has(z.id));
  }, [customers, zonesFilteredByState]);

  const {
    visibleItems: paginatedCustomers,
    hasMore: hasMoreCustomers,
    remainingCount: remainingCustomersCount,
    loadMore: loadMoreCustomers,
    sentinelRef: customersSentinelRef,
  } = useProgressiveList(results, 30);

  if (!user) return <LoadingScreen />;
  if (customers === null) return <LoadingScreen label="Cargando clientes…" />;

  const showAmounts = canViewAmounts(user.role);
  const canCreate = canCreateCustomer(user.role);
  const canDelete = canDeleteCustomer(user.role);
  const canManageZones =
    user.role === "owner" || user.role === "admin" || user.role === "supervisor";

  function setAdvancedFilter<K extends keyof CustomerFilters>(
    key: K,
    value: CustomerFilters[K],
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function toggleZoneFilter(zoneId: string) {
    setFilters((prev) => {
      const exists = prev.zonasIds.includes(zoneId);
      const nextList = exists
        ? prev.zonasIds.filter((id) => id !== zoneId)
        : [...prev.zonasIds, zoneId];
      return { ...prev, zonasIds: nextList };
    });
  }

  const activeChips: {
    key: keyof CustomerFilters | `zona-${string}`;
    label: string;
    onRemove: () => void;
  }[] = [];

  if (filters.estadoGeoId) {
    const state = statesMap.get(filters.estadoGeoId);
    activeChips.push({
      key: "estadoGeoId",
      label: state ? `Estado: ${state.nombre}` : "Estado",
      onRemove: () => setFilters((prev) => ({ ...prev, estadoGeoId: "", zonasIds: [] })),
    });
  }
  if (filters.zonasIds.length > 0) {
    filters.zonasIds.forEach((zid) => {
      const zone = zonesMap.get(zid);
      activeChips.push({
        key: `zona-${zid}`,
        label: zone ? `Zona: ${zone.nombre}` : "Zona",
        onRemove: () => toggleZoneFilter(zid),
      });
    });
  }
  if (filters.deuda) {
    activeChips.push({
      key: "deuda",
      label: `Deuda: ${DEUDA_ESTADO_LABELS[filters.deuda]}`,
      onRemove: () => setAdvancedFilter("deuda", ""),
    });
  }
  if (filters.score) {
    activeChips.push({
      key: "score",
      label: SCORE_LABELS[filters.score],
      onRemove: () => setAdvancedFilter("score", ""),
    });
  }
  if (filters.nuevos) {
    activeChips.push({
      key: "nuevos",
      label: ORDER_HISTORY_LABELS[filters.nuevos],
      onRemove: () => setAdvancedFilter("nuevos", ""),
    });
  }
  if (filters.desde) {
    activeChips.push({
      key: "desde",
      label: `Desde ${filters.desde}`,
      onRemove: () => setAdvancedFilter("desde", ""),
    });
  }
  if (filters.hasta) {
    activeChips.push({
      key: "hasta",
      label: `Hasta ${filters.hasta}`,
      onRemove: () => setAdvancedFilter("hasta", ""),
    });
  }
  const hasActiveFilters = activeChips.length > 0;

  function buildCustomerMenu(customer: Customer): CardAction[] {
    const items: CardAction[] = [];

    if (user && canEditCustomer(user.role, user.id, customer)) {
      items.push({
        key: "editar",
        label: "Editar",
        description: "Modificar datos del cliente",
        icon: Pencil,
        ariaLabel: `Editar cliente ${customer.nombre}`,
        onSelect: () => router.push(`/clientes/${customer.id}/editar`),
      });
    }

    if (canDelete) {
      items.push({
        key: "eliminar",
        label: "Eliminar cliente",
        description: "Remover cliente de la cartera",
        icon: Trash2,
        tone: "danger",
        ariaLabel: `Eliminar cliente ${customer.nombre}`,
        onSelect: () => {
          setDeleteError(null);
          setCustomerToDelete(customer);
        },
      });
    }

    return items;
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Clientes"
        subtitle={`${formatNumber(results.length)} en tu cartera`}
        action={
          <div className="hidden md:flex items-center gap-2">
            {canManageZones ? (
              <Button variant="secondary" size="sm" onClick={() => router.push("/mas/zonas")}>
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
          onChange={(val) => {
            setSearchText(val);
            startTransition(() => {
              setSearchQuery(val);
            });
          }}
          placeholder="Buscar por nombre, cédula o teléfono"
          searchAriaLabel="Buscar clientes"
          onOpenFilters={() => setFiltersModalOpen(true)}
          activeFilterCount={activeChips.length}
        />

        {hasActiveFilters ? (
          <div className="flex flex-wrap gap-2">
            {activeChips.map((chip) => (
              <Button
                key={chip.key}
                type="button"
                variant="outline"
                size="compact"
                onClick={chip.onRemove}
                aria-label={`Quitar filtro ${chip.label}`}
                className="rounded-full px-3 py-1 text-xs font-semibold gap-1 min-h-[36px]"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5" aria-hidden />
              </Button>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => setFilters(INITIAL_FILTERS)}
              className="rounded-full px-3 py-1 text-xs font-semibold min-h-[36px]"
            >
              Limpiar todo
            </Button>
          </div>
        ) : null}

        <CapsuleToggle
          size="sm"
          options={STATUS_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as StatusFilter)}
          className="w-full justify-center"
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

      <Modal
        open={filtersModalOpen}
        titulo="Filtros y orden de clientes"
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

          <div className="flex gap-3 pt-1">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setFilters(INITIAL_FILTERS)}
              disabled={!hasActiveFilters && filters.orden === "nombre_asc"}
            >
              Restablecer
            </Button>
            <Button className="flex-[2]" onClick={() => setFiltersModalOpen(false)}>
              Ver {formatNumber(results.length)} clientes
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(customerToDelete)}
        titulo="Eliminar cliente"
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
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setCustomerToDelete(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
