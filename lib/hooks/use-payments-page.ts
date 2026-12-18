"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { getDataProvider } from "@/lib/data";
import { dataCache } from "@/lib/data/cache";
import { matchesPhone } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useProgressiveList } from "@/lib/hooks/use-progressive-list";
import { METODO_PAGO_LABELS } from "@/lib/utils/labels";
import {
  summarizeReconciliation,
  resolvePeriodRange,
  formatDateYmd,
  type ReconciliationPeriod,
  type DateRange,
} from "@/lib/domain/reconciliation";
import {
  filterVisibleOrders,
  filterVisiblePayments,
  canEditPayment,
  canVerifyPayment,
} from "@/lib/domain/permissions";
import { isCollectibleOrder } from "@/lib/domain/orders";
import { useSession } from "@/lib/session/session-provider";
import {
  getPendingBalanceUsd,
  type Customer,
  type Payment,
  type Order,
  type Profile,
  type Zone,
} from "@/types";

export interface PaymentFilters {
  desde: string;
  hasta: string;
  banco: string;
  metodo: string;
  referencia: string;
  verificado: "" | "si" | "no";
}

export const INITIAL_PAYMENT_FILTERS: PaymentFilters = {
  desde: "",
  hasta: "",
  banco: "",
  metodo: "",
  referencia: "",
  verificado: "",
};

export function usePaymentsPage() {
  const { user } = useSession();
  const { formatRef, rates } = useCurrencyRef();
  const currentExchangeRate = rates.usd;
  const [orders, setOrders] = useState<Order[] | null>(() =>
    dataCache.get<Order[]>("pedidos"),
  );
  const [customers, setCustomers] = useState<Customer[]>(
    () => dataCache.get<Customer[]>("clientes") ?? [],
  );
  const [payments, setPayments] = useState<Payment[]>(
    () => dataCache.get<Payment[]>("cobros") ?? [],
  );
  const [profiles, setProfiles] = useState<Profile[]>(
    () => dataCache.get<Profile[]>("profiles:all") ?? [],
  );
  const [zones, setZones] = useState<Zone[]>(() => dataCache.get<Zone[]>("zonas") ?? []);
  const [portfolioPdfOpen, setPortfolioPdfOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [initialOrderId, setInitialOrderId] = useState<string>("");
  const [paymentToEdit, setPaymentToEdit] = useState<Payment | null>(null);
  const [paymentForReceipt, setPaymentForReceipt] = useState<Payment | null>(null);
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [, startTransition] = useTransition();
  const [filters, setFilters] = useState<PaymentFilters>(() => {
    if (typeof window === "undefined") return INITIAL_PAYMENT_FILTERS;
    const verificado = new URLSearchParams(window.location.search).get("verificado");
    return verificado === "si" || verificado === "no"
      ? { ...INITIAL_PAYMENT_FILTERS, verificado }
      : INITIAL_PAYMENT_FILTERS;
  });
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchConfirmModalOpen, setBatchConfirmModalOpen] = useState(false);
  const [processingBatch, setProcessingBatch] = useState(false);
  const [reconciliationPeriod, setReconciliationPeriod] = useState<ReconciliationPeriod>("hoy");
  const [customRange, setCustomRange] = useState<DateRange>(() => {
    const today = formatDateYmd(new Date());
    return { desde: today, hasta: today };
  });

  useEffect(() => {
    const provider = getDataProvider();
    Promise.all([
      provider.listPedidos(),
      provider.listClientes(),
      provider.listCobros(),
      provider.listProfiles(),
      provider.listZonas(),
    ]).then(([p, c, co, pr, z]) => {
      setOrders(p);
      setCustomers(c);
      setPayments(co);
      setProfiles(pr);
      setZones(z);
      dataCache.set("zonas", z);
    });
  }, []);

  const customersMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const getCustomerName = useMemo(() => {
    return (id: string) => customersMap.get(id)?.nombre ?? "Cliente";
  }, [customersMap]);

  const getProfileName = useMemo(() => {
    const map = new Map(profiles.map((p) => [p.id, p.name]));
    return (id: string) => map.get(id) ?? "—";
  }, [profiles]);

  const visibleOrders = useMemo(() => {
    if (!user || !orders) return [];
    return filterVisibleOrders(user.role, user.id, orders);
  }, [user, orders]);

  const collectibleOrders = useMemo(
    () =>
      visibleOrders.filter((p) => getPendingBalanceUsd(p) > 0 && isCollectibleOrder(p.estado)),
    [visibleOrders],
  );

  const usedBanks = useMemo(() => {
    const set = new Set<string>();
    payments.forEach((c) => {
      if (c.banco_emisor) set.add(c.banco_emisor);
    });
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [payments]);

  // Pre-sort role-scoped payments ONCE instead of re-sorting 16k+ rows on every filter/keystroke
  const scopedSortedPayments = useMemo(() => {
    if (!user) return [];
    const scoped = filterVisiblePayments(user.role, user.id, payments, visibleOrders);
    return [...scoped].sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1));
  }, [user, payments, visibleOrders]);

  const visiblePayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const f = filters;
    const queryRef = f.referencia ? f.referencia.replace(/\D/g, "") : "";
    const hasAnyFilter =
      Boolean(q) ||
      Boolean(f.desde) ||
      Boolean(f.hasta) ||
      Boolean(f.banco) ||
      Boolean(f.metodo) ||
      Boolean(f.verificado) ||
      Boolean(queryRef);

    if (!hasAnyFilter) return scopedSortedPayments;

    const result: Payment[] = [];
    for (let i = 0; i < scopedSortedPayments.length; i++) {
      const c = scopedSortedPayments[i];
      if (f.verificado === "si" && !c.verificado) continue;
      if (f.verificado === "no" && c.verificado) continue;
      if (f.metodo && c.metodo_pago !== f.metodo) continue;
      if (f.banco && (c.banco_emisor ?? "") !== f.banco) continue;
      if (f.desde || f.hasta) {
        const day = c.fecha_cobro.slice(0, 10);
        if (f.desde && day < f.desde) continue;
        if (f.hasta && day > f.hasta) continue;
      }
      if (queryRef) {
        const ref = (c.numero_transaccion ?? "").replace(/\D/g, "");
        if (!ref.includes(queryRef)) continue;
      }
      if (q) {
        const matchesReceipt = (c.numero_recibo ?? "").toLowerCase().includes(q);
        const matchesTransaction = (c.numero_transaccion ?? "").toLowerCase().includes(q);
        let matchesCustomer = false;
        if (!matchesReceipt && !matchesTransaction) {
          const customer = customersMap.get(c.cliente_id);
          matchesCustomer = customer
            ? customer.nombre.toLowerCase().includes(q) ||
              matchesPhone(customer.telefono, q) ||
              customer.cedula_numero.includes(q)
            : false;
        }
        if (!matchesReceipt && !matchesTransaction && !matchesCustomer) continue;
      }
      result.push(c);
    }
    return result;
  }, [scopedSortedPayments, customersMap, searchQuery, filters]);

  const activeChips = useMemo(() => {
    const list: { key: keyof PaymentFilters; label: string }[] = [];
    const f = filters;
    if (f.desde) list.push({ key: "desde", label: `Desde ${f.desde}` });
    if (f.hasta) list.push({ key: "hasta", label: `Hasta ${f.hasta}` });
    if (f.banco) list.push({ key: "banco", label: f.banco });
    if (f.metodo) {
      list.push({
        key: "metodo",
        label: METODO_PAGO_LABELS[f.metodo as keyof typeof METODO_PAGO_LABELS],
      });
    }
    if (f.referencia) list.push({ key: "referencia", label: `Ref. ${f.referencia}` });
    if (f.verificado) {
      list.push({
        key: "verificado",
        label: f.verificado === "si" ? "Verificados" : "Sin verificar",
      });
    }
    return list;
  }, [filters]);

  const reconciliationRange = useMemo(
    () => resolvePeriodRange(reconciliationPeriod, customRange),
    [reconciliationPeriod, customRange],
  );

  const periodPayments = useMemo(() => {
    const ids = new Set(visibleOrders.map((p) => p.id));
    return payments.filter((c) => {
      if (!ids.has(c.pedido_id)) return false;
      const day = c.fecha_cobro.slice(0, 10);
      return day >= reconciliationRange.desde && day <= reconciliationRange.hasta;
    });
  }, [payments, visibleOrders, reconciliationRange]);

  const reconciliationSummary = useMemo(() => {
    return summarizeReconciliation(periodPayments);
  }, [periodPayments]);

  const totalSelectedUsd = useMemo(() => {
    if (selectedIds.size === 0) return 0;
    const paymentsMap = new Map(payments.map((c) => [c.id, c]));
    let sum = 0;
    for (const id of selectedIds) {
      const c = paymentsMap.get(id);
      if (c) sum += c.monto_usd;
    }
    return Math.round(sum * 100) / 100;
  }, [selectedIds, payments]);

  const hasActiveFilters = activeChips.length > 0;

  const {
    visibleItems: paginatedPayments,
    hasMore: hasMorePayments,
    remainingCount: remainingPaymentsCount,
    loadMore: loadMorePayments,
    sentinelRef: paymentsSentinelRef,
  } = useProgressiveList(visiblePayments, 30);

  function setFilter<K extends keyof PaymentFilters>(key: K, value: PaymentFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function removeChip(key: keyof PaymentFilters) {
    setFilters((prev) => ({ ...prev, [key]: INITIAL_PAYMENT_FILTERS[key] }));
  }

  function updateSearch(val: string) {
    setSearchText(val);
    startTransition(() => {
      setSearchQuery(val);
    });
  }

  useEffect(() => {
    function handleFabCobros(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "nuevo-cobro") {
        setInitialOrderId(collectibleOrders[0]?.id ?? "");
        setModalOpen(true);
      } else if (custom.detail?.action === "hoja-ruta") {
        setPortfolioPdfOpen(true);
      } else if (custom.detail?.action === "cierre-caja") {
        const el = document.getElementById("reconciliation-section");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }
    }
    window.addEventListener("fab-cobros-action", handleFabCobros);
    return () => window.removeEventListener("fab-cobros-action", handleFabCobros);
  }, [collectibleOrders]);

  async function refreshData() {
    const provider = getDataProvider();
    const [p, co] = await Promise.all([provider.listPedidos(), provider.listCobros()]);
    setOrders(p);
    setPayments(co);
  }

  function openNewPaymentModal() {
    setInitialOrderId(collectibleOrders[0]?.id ?? "");
    setModalOpen(true);
  }

  const canEditPayments = user ? canEditPayment(user.role) : false;
  const canVerifyPayments = user ? canVerifyPayment(user.role) : false;

  function buildPaymentActions(c: Payment): CardAction[] {
    if (!canEditPayments) return [];
    return [
      {
        key: "editar",
        label: "Editar",
        icon: Pencil,
        ariaLabel: `Editar cobro de ${getCustomerName(c.cliente_id)}`,
        onSelect: () => {
          setModalOpen(false);
          setPaymentToEdit(c);
        },
      },
      {
        key: "eliminar",
        label: "Eliminar",
        icon: Trash2,
        tone: "danger",
        ariaLabel: `Eliminar cobro de ${getCustomerName(c.cliente_id)}`,
        onSelect: () => setPaymentToDelete(c),
      },
    ];
  }

  async function toggleVerified(c: Payment) {
    if (!user) return;
    await getDataProvider().verificarCobro(c.id, !c.verificado, user.id);
    void refreshData();
  }

  async function confirmDelete() {
    if (!paymentToDelete) return;
    setDeleting(true);
    try {
      await getDataProvider().deleteCobro(paymentToDelete.id);
      setPaymentToDelete(null);
      void refreshData();
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    if (selectionMode) {
      document.body.dataset.hideFab = "true";
    } else {
      delete document.body.dataset.hideFab;
    }
    return () => {
      delete document.body.dataset.hideFab;
    };
  }, [selectionMode]);

  function startSelectionWithPayment(c: Payment) {
    setSelectionMode(true);
    setSelectedIds(new Set([c.id]));
  }

  function toggleSelectionMode() {
    setSelectionMode((prev) => {
      if (prev) {
        setSelectedIds(new Set());
      }
      return !prev;
    });
  }

  function togglePaymentSelection(c: Payment) {
    const next = new Set(selectedIds);
    if (next.has(c.id)) {
      next.delete(c.id);
    } else {
      next.add(c.id);
    }
    setSelectedIds(next);
    if (next.size === 0) {
      setSelectionMode(false);
    }
  }

  function selectVisiblePendingPayments() {
    const pending = visiblePayments.filter((c) => !c.verificado);
    setSelectedIds(new Set(pending.map((c) => c.id)));
  }

  function deselectAllPayments() {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }

  async function executeBatchVerification() {
    if (!user || selectedIds.size === 0) return;
    setProcessingBatch(true);
    try {
      await getDataProvider().verificarCobrosLote(Array.from(selectedIds), true, user.id);
      setBatchConfirmModalOpen(false);
      setSelectedIds(new Set());
      setSelectionMode(false);
      await refreshData();
    } finally {
      setProcessingBatch(false);
    }
  }

  return {
    user,
    formatRef,
    currentExchangeRate,
    orders,
    customers,
    customersMap,
    payments,
    profiles,
    zones,
    visibleOrders,
    collectibleOrders,
    usedBanks,
    visiblePayments,
    paginatedPayments,
    hasMorePayments,
    remainingPaymentsCount,
    loadMorePayments,
    paymentsSentinelRef,
    getCustomerName,
    getProfileName,
    portfolioPdfOpen,
    setPortfolioPdfOpen,
    modalOpen,
    setModalOpen,
    initialOrderId,
    openNewPaymentModal,
    paymentToEdit,
    setPaymentToEdit,
    paymentForReceipt,
    setPaymentForReceipt,
    searchText,
    updateSearch,
    filters,
    setFilters,
    setFilter,
    removeChip,
    activeChips,
    hasActiveFilters,
    filtersModalOpen,
    setFiltersModalOpen,
    paymentToDelete,
    setPaymentToDelete,
    deleting,
    confirmDelete,
    selectionMode,
    startSelectionWithPayment,
    toggleSelectionMode,
    selectedIds,
    togglePaymentSelection,
    selectVisiblePendingPayments,
    deselectAllPayments,
    batchConfirmModalOpen,
    setBatchConfirmModalOpen,
    processingBatch,
    executeBatchVerification,
    totalSelectedUsd,
    reconciliationPeriod,
    setReconciliationPeriod,
    reconciliationRange,
    setCustomRange,
    reconciliationSummary,
    canVerifyPayments,
    buildPaymentActions,
    toggleVerified,
    refreshData,
  };
}
