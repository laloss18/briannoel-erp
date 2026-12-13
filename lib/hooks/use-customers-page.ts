"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { getDataProvider } from "@/lib/data";
import { dataCache } from "@/lib/data/cache";
import { matchesPhone } from "@/lib/utils/format";
import { useProgressiveList } from "@/lib/hooks/use-progressive-list";
import {
  filterVisibleCustomers,
  canCreateCustomer,
  canEditCustomer,
  canDeleteCustomer,
  canViewAmounts,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { buildCustomerSummariesMap, isCustomerActive } from "@/lib/domain/customers";
import { DEUDA_ESTADO_LABELS } from "@/lib/utils/labels";
import { calculateCreditScore } from "@/lib/domain/credit-score";
import type { Customer, DeudaEstado, Estado, Municipio, Order, Zona } from "@/types";

export type StatusFilter = "todos" | "activos" | "inactivos";

export const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "activos", label: "Activos" },
  { id: "inactivos", label: "Inactivos" },
];

export type ScoreFilter = "" | "alto" | "medio" | "bajo";
export type OrderHistoryFilter = "" | "nuevos" | "conPedidos";

export type CustomerSortOrder =
  | "nombre_asc"
  | "nombre_desc"
  | "recientes"
  | "antiguos"
  | "score_desc"
  | "credito_desc";

export interface CustomerFilters {
  estadoGeoId: string;
  zonasIds: string[];
  deuda: DeudaEstado | "";
  scoreMin: number;
  scoreMax: number;
  nuevos: OrderHistoryFilter;
  desde: string;
  hasta: string;
  orden: CustomerSortOrder;
}

export const INITIAL_CUSTOMER_FILTERS: CustomerFilters = {
  estadoGeoId: "",
  zonasIds: [],
  deuda: "",
  scoreMin: 0,
  scoreMax: 100,
  nuevos: "",
  desde: "",
  hasta: "",
  orden: "nombre_asc",
};

export const DEBT_STATUSES: DeudaEstado[] = ["pendiente", "pagando", "vencido", "pagado"];

export const SCORE_LABELS: Record<Exclude<ScoreFilter, "">, string> = {
  alto: "Score alto",
  medio: "Score medio",
  bajo: "Score bajo",
};

export const ORDER_HISTORY_LABELS: Record<Exclude<OrderHistoryFilter, "">, string> = {
  nuevos: "Sin pedidos",
  conPedidos: "Con pedidos",
};

export function useCustomersPage() {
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
  const [filters, setFilters] = useState<CustomerFilters>(INITIAL_CUSTOMER_FILTERS);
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
    const allowed = filterVisibleCustomers(user.role, user.id, customers, orders).filter(
      (c) => c.deleted_at === null,
    );
    const byStatus = allowed.filter((c) => {
      if (statusFilter === "todos") return true;
      const active = isCustomerActive(c, summariesByCustomer.get(c.id));
      return statusFilter === "activos" ? active : !active;
    });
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
      if (filters.scoreMin > 0 || filters.scoreMax < 100) {
        const sc = scoresByCustomer.get(c.id) ?? 50;
        if (sc < filters.scoreMin || sc > filters.scoreMax) return false;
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

  const showAmounts = user ? canViewAmounts(user.role) : false;
  const canCreate = user ? canCreateCustomer(user.role) : false;
  const canDelete = user ? canDeleteCustomer(user.role) : false;
  const canManageZones =
    user?.role === "owner" || user?.role === "admin" || user?.role === "supervisor";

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

  function updateSearch(val: string) {
    setSearchText(val);
    startTransition(() => {
      setSearchQuery(val);
    });
  }

  const activeChips: {
    key: string;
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
  if (filters.scoreMin > 0 || filters.scoreMax < 100) {
    activeChips.push({
      key: "score",
      label: `Score: ${filters.scoreMin}–${filters.scoreMax} pts`,
      onRemove: () =>
        setFilters((prev) => ({
          ...prev,
          scoreMin: 0,
          scoreMax: 100,
        })),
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

  return {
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
  };
}
