"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Package,
  Plus,
  Square,
  Users,
  X,
} from "lucide-react";
import { OrderCard } from "@/components/orders/order-card";
import { buildOrderMenuItems } from "@/components/orders/build-order-menu";
import { PortfolioAssignmentBar } from "@/components/orders/portfolio-assignment-bar";
import type { CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/cn";
import { getDataProvider } from "@/lib/data";
import { dataCache } from "@/lib/data/cache";
import { matchesPhone, formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useProgressiveList } from "@/lib/hooks/use-progressive-list";
import { useOrderActions } from "@/lib/hooks/use-order-actions";
import { OrderActionModals } from "@/components/orders/order-action-modals";

const AssignPortfolioModal = dynamic(
  () => import("@/components/orders/assign-portfolio-modal").then((m) => m.AssignPortfolioModal),
  { ssr: false },
);
const OrderFiltersModal = dynamic(
  () => import("@/components/orders/order-filters-modal").then((m) => m.OrderFiltersModal),
  { ssr: false },
);

import {
  DEUDA_ESTADO_LABELS,
  ESTADO_PEDIDO_LABELS,
  TIPO_VENTA_LABELS,
} from "@/lib/utils/labels";
import {
  canCreateOrder,
  canDeliverOrder,
  canEvaluateOrder,
  canManageCollectorPortfolio,
  canRegisterCustomerPayment,
  canViewAmounts,
  filterOrdersByPermission,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import type {
  Customer,
  DeudaEstado,
  Estado,
  EstadoPedido,
  Municipio,
  Order,
  Profile,
  Zona,
} from "@/types";
import { getPendingBalanceUsd } from "@/types";

import {
  INITIAL_ORDER_FILTERS,
  ORDER_FILTER_PRESETS,
  applyOrderPreset,
  resolveActiveOrderPreset,
  type OrderFilters,
} from "@/lib/domain/order-filters";

export default function PedidosPage() {
  const { user } = useSession();
  const router = useRouter();
  const { formatRef } = useCurrencyRef();
  const [orders, setOrders] = useState<Order[] | null>(() =>
    dataCache.get<Order[]>("pedidos"),
  );
  const [customers, setCustomers] = useState<Customer[]>(
    () => dataCache.get<Customer[]>("clientes") ?? [],
  );
  const [zones, setZones] = useState<Zona[]>(
    () => dataCache.get<Zona[]>("zonas") ?? [],
  );
  const [municipalities, setMunicipalities] = useState<Municipio[]>(
    () => dataCache.get<Municipio[]>("municipios") ?? [],
  );
  const [states, setStates] = useState<Estado[]>(
    () => dataCache.get<Estado[]>("estados") ?? [],
  );
  const [profiles, setProfiles] = useState<Profile[]>(
    () => dataCache.get<Profile[]>("profiles:all") ?? [],
  );
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [, startTransition] = useTransition();
  const [filters, setFilters] = useState<OrderFilters>(() => {
    if (typeof window === "undefined") return INITIAL_ORDER_FILTERS;
    const params = new URLSearchParams(window.location.search);
    const deuda = params.get("deuda");
    const estado = params.get("estado");
    return {
      ...INITIAL_ORDER_FILTERS,
      deuda:
        deuda && Object.prototype.hasOwnProperty.call(DEUDA_ESTADO_LABELS, deuda)
          ? (deuda as DeudaEstado)
          : "",
      estado:
        estado && Object.prototype.hasOwnProperty.call(ESTADO_PEDIDO_LABELS, estado)
          ? (estado as EstadoPedido)
          : "todos",
      sinCobrador: params.get("sinCobrador") === "1",
    };
  });
  const activePreset = resolveActiveOrderPreset(filters);
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);

  // FAB Speed Dial integration
  useEffect(() => {
    function handleFabAction(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "filtros") {
        setFiltersModalOpen(true);
      }
    }
    window.addEventListener("fab-orders-action", handleFabAction);
    return () => window.removeEventListener("fab-orders-action", handleFabAction);
  }, []);
  const [processing, setProcessing] = useState(false);
  const [portfolioManagementMode, setPortfolioManagementMode] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assigningBatch, setAssigningBatch] = useState(false);

  const loadData = useCallback(() => {
    const provider = getDataProvider();
    return Promise.all([
      provider.listPedidos(),
      provider.listClientes(),
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listProfiles(),
    ]).then(([p, c, z, m, e, pr]) => {
      setOrders(p);
      setCustomers(c);
      setZones(z);
      setMunicipalities(m);
      setStates(e);
      setProfiles(pr);
    });
  }, []);

  const orderActions = useOrderActions({ user, onSuccess: loadData });

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const getCustomerName = useMemo(() => {
    const map = new Map(customers.map((c) => [c.id, c.nombre]));
    return (id: string) => map.get(id) ?? "Cliente";
  }, [customers]);

  const customersMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const zonesMap = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
  const municipalitiesMap = useMemo(
    () => new Map(municipalities.map((m) => [m.id, m])),
    [municipalities],
  );

  const zonesFilteredByState = useMemo(() => {
    if (!filters.estadoCli) return zones;
    return zones.filter((z) => {
      if (!z.municipio_id) return false;
      return municipalitiesMap.get(z.municipio_id)?.estado_id === filters.estadoCli;
    });
  }, [zones, filters.estadoCli, municipalitiesMap]);

  const getCustomerStateId = useMemo(() => {
    return (customerId: string): string | null => {
      const customer = customersMap.get(customerId);
      if (!customer?.zona_id) return null;
      const municipalityId = zonesMap.get(customer.zona_id)?.municipio_id ?? null;
      if (!municipalityId) return null;
      return municipalitiesMap.get(municipalityId)?.estado_id ?? null;
    };
  }, [customersMap, zonesMap, municipalitiesMap]);

  const results = useMemo(() => {
    if (!user || !orders) return [];
    const allowed = filterOrdersByPermission(user.role, user.id, orders).filter(
      (p) => p.deleted_at === null,
    );
    const q = searchQuery.trim().toLowerCase();

    return allowed
      .filter((p) => {
        const f = filters;
        if (f.estado !== "todos" && p.estado !== f.estado) return false;
        if (f.tipoVenta && p.tipo_venta !== f.tipoVenta) return false;
        if (f.deuda && p.deuda_estado !== f.deuda) return false;
        if (f.sinCobrador && p.cobrador_asignado_id !== null) return false;
        if (f.estadoCli && getCustomerStateId(p.cliente_id) !== f.estadoCli) return false;

        if (f.entregaDesde || f.entregaHasta) {
          if (!p.fecha_entrega) return false;
          const deliveryDate = p.fecha_entrega.slice(0, 10);
          if (f.entregaDesde && deliveryDate < f.entregaDesde) return false;
          if (f.entregaHasta && deliveryDate > f.entregaHasta) return false;
        }

        const dueDate = p.fecha_vencimiento.slice(0, 10);
        if (f.vencDesde && dueDate < f.vencDesde) return false;
        if (f.vencHasta && dueDate > f.vencHasta) return false;

        if (f.promotoresIds.length > 0 && !f.promotoresIds.includes(p.promotor_id)) {
          return false;
        }

        if (f.supervisoresIds.length > 0) {
          if (!p.supervisor_id || !f.supervisoresIds.includes(p.supervisor_id)) {
            return false;
          }
        }

        if (f.cobradoresIds.length > 0) {
          if (!p.cobrador_asignado_id || !f.cobradoresIds.includes(p.cobrador_asignado_id)) {
            return false;
          }
        }

        const customer = customersMap.get(p.cliente_id);
        if (customer) {
          if (f.zonasIds.length > 0) {
            if (!customer.zona_id || !f.zonasIds.includes(customer.zona_id)) return false;
          }
          if (/\d/.test(f.telefono) && !matchesPhone(customer.telefono, f.telefono)) return false;
          if (f.documento && !customer.cedula_numero.includes(f.documento.trim())) return false;
        }

        if (q) {
          const matchesName = getCustomerName(p.cliente_id).toLowerCase().includes(q);
          const matchesTel = customer ? matchesPhone(customer.telefono, q) : false;
          const matchesDoc = customer ? customer.cedula_numero.includes(q) : false;
          if (!matchesName && !matchesTel && !matchesDoc) return false;
        }
        return true;
      })
      .sort((a, b) => (a.fecha_pedido < b.fecha_pedido ? 1 : -1));
  }, [user, orders, filters, searchQuery, getCustomerName, customersMap, getCustomerStateId]);

  const totalBoxes = useMemo(
    () => results.reduce((acc, p) => acc + p.cantidad, 0),
    [results],
  );

  const {
    visibleItems: paginatedOrders,
    hasMore: hasMoreOrders,
    remainingCount: remainingOrdersCount,
    loadMore: loadMoreOrders,
    sentinelRef: ordersSentinelRef,
  } = useProgressiveList(results, 30);

  const toggleArrayFilter = (
    field: "zonasIds" | "promotoresIds" | "supervisoresIds" | "cobradoresIds",
    id: string,
  ) => {
    setFilters((prev) => {
      const exists = prev[field].includes(id);
      const nextList = exists ? prev[field].filter((item) => item !== id) : [...prev[field], id];
      return { ...prev, [field]: nextList };
    });
  };

  function setSingleFilter<K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  const activeChips = useMemo(() => {
    const list: { key: string; label: string; onRemove: () => void }[] = [];
    const f = filters;
    if (f.estado !== "todos")
      list.push({
        key: "estado",
        label: ESTADO_PEDIDO_LABELS[f.estado],
        onRemove: () => setSingleFilter("estado", "todos"),
      });
    if (f.tipoVenta)
      list.push({
        key: "tipoVenta",
        label: TIPO_VENTA_LABELS[f.tipoVenta],
        onRemove: () => setSingleFilter("tipoVenta", ""),
      });
    if (f.deuda)
      list.push({
        key: "deuda",
        label: `Deuda: ${DEUDA_ESTADO_LABELS[f.deuda]}`,
        onRemove: () => setSingleFilter("deuda", ""),
      });
    if (f.sinCobrador)
      list.push({
        key: "sinCobrador",
        label: "Sin cobrador",
        onRemove: () => setSingleFilter("sinCobrador", false),
      });
    if (f.estadoCli)
      list.push({
        key: "estadoCli",
        label: `Estado: ${states.find((e) => e.id === f.estadoCli)?.nombre ?? ""}`,
        onRemove: () => setFilters((prev) => ({ ...prev, estadoCli: "", zonasIds: [] })),
      });
    if (f.zonasIds.length > 0) {
      f.zonasIds.forEach((zid) => {
        const z = zones.find((item) => item.id === zid);
        list.push({
          key: `zona-${zid}`,
          label: z ? `Zona: ${z.nombre}` : "Zona",
          onRemove: () => toggleArrayFilter("zonasIds", zid),
        });
      });
    }
    if (f.promotoresIds.length > 0) {
      f.promotoresIds.forEach((pid) => {
        const p = profiles.find((item) => item.id === pid);
        list.push({
          key: `promotor-${pid}`,
          label: p ? `Promotor: ${p.name}` : "Promotor",
          onRemove: () => toggleArrayFilter("promotoresIds", pid),
        });
      });
    }
    if (f.supervisoresIds.length > 0) {
      f.supervisoresIds.forEach((sid) => {
        const s = profiles.find((item) => item.id === sid);
        list.push({
          key: `supervisor-${sid}`,
          label: s ? `Supervisor: ${s.name}` : "Supervisor",
          onRemove: () => toggleArrayFilter("supervisoresIds", sid),
        });
      });
    }
    if (f.cobradoresIds.length > 0) {
      f.cobradoresIds.forEach((cid) => {
        const c = profiles.find((item) => item.id === cid);
        list.push({
          key: `cobrador-${cid}`,
          label: c ? `Cobrador: ${c.name}` : "Cobrador",
          onRemove: () => toggleArrayFilter("cobradoresIds", cid),
        });
      });
    }
    if (f.entregaDesde)
      list.push({
        key: "entregaDesde",
        label: `Entrega desde ${f.entregaDesde}`,
        onRemove: () => setSingleFilter("entregaDesde", ""),
      });
    if (f.entregaHasta)
      list.push({
        key: "entregaHasta",
        label: `Entrega hasta ${f.entregaHasta}`,
        onRemove: () => setSingleFilter("entregaHasta", ""),
      });
    if (f.vencDesde)
      list.push({
        key: "vencDesde",
        label: `Vence desde ${f.vencDesde}`,
        onRemove: () => setSingleFilter("vencDesde", ""),
      });
    if (f.vencHasta)
      list.push({
        key: "vencHasta",
        label: `Vence hasta ${f.vencHasta}`,
        onRemove: () => setSingleFilter("vencHasta", ""),
      });
    if (f.telefono)
      list.push({
        key: "telefono",
        label: `Tel: ${f.telefono}`,
        onRemove: () => setSingleFilter("telefono", ""),
      });
    if (f.documento)
      list.push({
        key: "documento",
        label: `Cédula: ${f.documento}`,
        onRemove: () => setSingleFilter("documento", ""),
      });
    return list;
  }, [filters, profiles, zones, states]);

  const hasActiveFilters = activeChips.length > 0;

  if (!user) return <LoadingScreen />;
  if (orders === null) return <LoadingScreen label="Cargando pedidos…" />;

  const showAmounts = canViewAmounts(user.role);
  const canCreate = canCreateOrder(user.role);
  const canManagePortfolio = canManageCollectorPortfolio(user.role);
  const promoters = profiles.filter((p) => p.role === "promotor");
  const supervisors = profiles.filter((p) => p.role === "supervisor");
  const collectors = profiles.filter((p) => p.role === "cobrador");
  const eligibleCollectors = profiles.filter(
    (p) => p.role === "cobrador" || p.role === "supervisor",
  );
  const profilesMap = new Map(profiles.map((c) => [c.id, c.name]));

  const visibleOverdueOrders = results.filter(
    (p) => p.deuda_estado === "vencido" && getPendingBalanceUsd(p) > 0,
  );

  const selectedOrdersList = (orders ?? []).filter((p) => selectedOrderIds.has(p.id));

  const totalSelectedUsd = selectedOrdersList.reduce(
    (acc, p) => acc + getPendingBalanceUsd(p),
    0,
  );

  const toggleSelection = (id: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllOverdue = () => {
    if (visibleOverdueOrders.length === 0) return;
    const allSelected = visibleOverdueOrders.every((p) => selectedOrderIds.has(p.id));
    if (allSelected) {
      setSelectedOrderIds(new Set());
    } else {
      setSelectedOrderIds(new Set(visibleOverdueOrders.map((p) => p.id)));
    }
  };

  async function applyBatchAssignment(newCollectorId: string | null) {
    if (selectedOrdersList.length === 0) return;
    setAssigningBatch(true);
    try {
      const provider = getDataProvider();
      await Promise.allSettled(
        selectedOrdersList.map((p) =>
          provider.updatePedido(p.id, { cobrador_asignado_id: newCollectorId }),
        ),
      );
      await loadData();
      setSelectedOrderIds(new Set());
      setAssignModalOpen(false);
    } finally {
      setAssigningBatch(false);
    }
  }

  function buildOrderMenu(order: Order): CardAction[] {
    return buildOrderMenuItems({
      order,
      user,
      orderActions,
      router,
      formatRef,
    });
  }

  async function changeOrderStatus(order: Order, nextStatus: Order["estado"]) {
    setProcessing(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: order.id,
        estado: nextStatus,
        cambiado_por: user!.id,
        supervisor_id: user!.role === "supervisor" ? user!.id : order.supervisor_id,
      });
      await loadData();
    } finally {
      setProcessing(false);
    }
  }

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
          onChange={(val) => {
            setSearchText(val);
            startTransition(() => {
              setSearchQuery(val);
            });
          }}
          placeholder="Cliente, cédula o teléfono"
          searchAriaLabel="Buscar pedidos"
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
              onClick={() => setFilters(INITIAL_ORDER_FILTERS)}
              className="rounded-full px-3 py-1 text-xs font-semibold min-h-[36px]"
            >
              Limpiar todo
            </Button>
          </div>
        ) : null}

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
