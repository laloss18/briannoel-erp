"use client";

import { useEffect, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { dataCache } from "@/lib/data/cache";
import { computeAttentionItems, type AttentionItem } from "@/lib/domain/attention";
import { buildProfileSummaryStats, type StatItem } from "@/lib/domain/dashboard-summary";
import { formatShortId } from "@/lib/domain/orders";
import { formatUsd } from "@/lib/utils/format";
import type {
  Customer,
  ExchangeRate,
  Order,
  Payment,
  Profile,
  ScheduledVisit,
} from "@/types";

export type DashboardInboxTab = "todos" | "pedidos" | "cobros";

export interface DailyActivityItem {
  id: string;
  tipo: "pedido" | "cobro" | "visita";
  timestamp: string;
  titulo: string;
  subtitulo: string;
  badgeLabel: string;
  badgeTone: "info" | "success" | "warning" | "danger" | "neutral";
  montoPrincipal?: string;
  montoSecundario?: string;
  montoPrincipalUsd?: number;
  montoSecundarioUsd?: number;
  href: string;
  order?: Order;
  payment?: Payment;
  customer?: Customer;
}

function buildDailyActivityItems(
  user: Profile,
  customers: Customer[],
  orders: Order[],
  payments: Payment[],
): DailyActivityItem[] {
  const customerMap = new Map<string, Customer>();
  for (const customer of customers) customerMap.set(customer.id, customer);

  const dates = [
    ...orders.map((o) => o.fecha_pedido.slice(0, 10)),
    ...payments.map((p) => p.fecha_cobro.slice(0, 10)),
  ].sort();
  const latestDate =
    dates.length > 0 ? dates[dates.length - 1] : new Date().toISOString().slice(0, 10);

  const items: DailyActivityItem[] = [];

  const todayOrders = orders.filter((order) => {
    const dateStr = (order.fecha_entrega ?? order.fecha_pedido).slice(0, 10);
    if (dateStr !== latestDate) return false;
    if (user.role === "promotor") return order.promotor_id === user.id;
    if (user.role === "cobrador") return order.cobrador_asignado_id === user.id;
    return true;
  });

  for (const order of todayOrders) {
    const customer = customerMap.get(order.cliente_id);
    const customerName = customer ? customer.nombre : "Cliente";
    const isDelivered = order.estado === "entregado" || order.estado === "cerrado";
    items.push({
      id: `p-${order.id}`,
      tipo: "pedido",
      timestamp: order.fecha_pedido,
      titulo: customerName,
      subtitulo: `Pedido ${formatShortId(order.id)} · ${order.cantidad} bultos · ${order.tipo_venta === "credito" ? "Crédito 15d" : "Contado"}`,
      badgeLabel: order.estado.replace("_", " "),
      badgeTone: isDelivered ? "success" : order.estado === "cancelado" ? "danger" : "info",
      montoPrincipal:
        user.role === "promotor"
          ? `${order.cantidad} bjs`
          : formatUsd(order.monto_total_usd),
      montoSecundario:
        user.role === "promotor"
          ? undefined
          : `Deuda: ${formatUsd(order.monto_total_usd - order.monto_pagado_usd)}`,
      montoPrincipalUsd: user.role === "promotor" ? undefined : order.monto_total_usd,
      montoSecundarioUsd:
        user.role === "promotor" ? undefined : order.monto_total_usd - order.monto_pagado_usd,
      href: `/pedidos/${order.id}`,
      order,
      customer,
    });
  }

  if (user.role !== "promotor") {
    const todayPayments = payments.filter((payment) => {
      const dateStr = payment.fecha_cobro.slice(0, 10);
      if (dateStr !== latestDate) return false;
      if (user.role === "cobrador") return payment.registrado_por === user.id;
      return true;
    });

    for (const payment of todayPayments) {
      const customer = customerMap.get(payment.cliente_id);
      const customerName = customer ? customer.nombre : "Cliente";
      items.push({
        id: `c-${payment.id}`,
        tipo: "cobro",
        timestamp: payment.fecha_cobro,
        titulo: customerName,
        subtitulo: `Cobro #${payment.numero_recibo ?? payment.id.slice(0, 8)} · ${payment.metodo_pago.replace("_", " ")}`,
        badgeLabel: payment.verificado ? "Verificado" : "Por conciliar",
        badgeTone: payment.verificado ? "success" : "warning",
        montoPrincipal: formatUsd(payment.monto_usd),
        montoPrincipalUsd: payment.monto_usd,
        href: `/cobros/${payment.id}`,
        payment,
        customer,
      });
    }
  }

  items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return items;
}

export function useDashboard(user: Profile | null) {
  const cachedCustomers = dataCache.get<Customer[]>("clientes");
  const cachedOrders = dataCache.get<Order[]>("pedidos");
  const cachedPayments = dataCache.get<Payment[]>("cobros");
  const cachedVisits = dataCache.get<ScheduledVisit[]>("visitas") ?? [];
  const hasSyncCache = Boolean(user && cachedCustomers && cachedOrders && cachedPayments);

  const [stats, setStats] = useState<StatItem[] | null>(() =>
    hasSyncCache && user && cachedCustomers && cachedOrders && cachedPayments
      ? buildProfileSummaryStats(user, {
          clientes: cachedCustomers,
          pedidos: cachedOrders,
          cobros: cachedPayments,
          visitas: cachedVisits,
        })
      : null,
  );
  const [activityItems, setActivityItems] = useState<DailyActivityItem[]>(() =>
    hasSyncCache && user && cachedCustomers && cachedOrders && cachedPayments
      ? buildDailyActivityItems(user, cachedCustomers, cachedOrders, cachedPayments)
      : [],
  );
  const [attentionItems, setAttentionItems] = useState<AttentionItem[]>(() =>
    hasSyncCache && user && cachedCustomers && cachedOrders && cachedPayments
      ? computeAttentionItems(user, {
          pedidos: cachedOrders,
          cobros: cachedPayments,
          clientes: cachedCustomers,
        })
      : [],
  );
  const [currentUsdRate, setCurrentUsdRate] = useState<ExchangeRate | null>(null);
  const [currentEurRate, setCurrentEurRate] = useState<ExchangeRate | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [inboxTab, setInboxTab] = useState<DashboardInboxTab>("todos");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(() => !hasSyncCache);

  const refresh = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    const handleRateUpdated = (event: Event) => {
      const custom = event as CustomEvent<ExchangeRate>;
      if (custom.detail) {
        if ((custom.detail.moneda_origen ?? "USD") === "EUR") {
          setCurrentEurRate(custom.detail);
        } else {
          setCurrentUsdRate(custom.detail);
        }
      }
    };
    window.addEventListener("tasa:actualizada", handleRateUpdated);
    return () => {
      window.removeEventListener("tasa:actualizada", handleRateUpdated);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listCobros(),
      provider.listVisitas(),
      provider.listProfiles ? provider.listProfiles() : Promise.resolve([]),
      provider.getTasaActual ? provider.getTasaActual("USD") : Promise.resolve(null),
      provider.getTasaActual ? provider.getTasaActual("EUR") : Promise.resolve(null),
    ]).then(([customers, orders, payments, visits, profs, usdRate, eurRate]) => {
      if (!active) return;
      setProfiles(profs);
      setStats(buildProfileSummaryStats(user, { clientes: customers, pedidos: orders, cobros: payments, visitas: visits }));
      setCurrentUsdRate(usdRate);
      setCurrentEurRate(eurRate);
      setAttentionItems(computeAttentionItems(user, { pedidos: orders, cobros: payments, clientes: customers }));
      setActivityItems(buildDailyActivityItems(user, customers, orders, payments));
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  const ordersCount = activityItems.filter((i) => i.tipo === "pedido").length;
  const paymentsCount = activityItems.filter((i) => i.tipo === "cobro").length;

  const filteredItems = activityItems.filter((item) => {
    if (inboxTab === "todos") return true;
    if (inboxTab === "pedidos") return item.tipo === "pedido";
    if (inboxTab === "cobros") return item.tipo === "cobro";
    return true;
  });

  return {
    stats,
    jornadaItems: filteredItems,
    shiftItems: filteredItems,
    activityItems: filteredItems,
    totalItems: activityItems.length,
    cantPedidos: ordersCount,
    cantCobros: paymentsCount,
    ordersCount,
    paymentsCount,
    tabInbox: inboxTab,
    setTabInbox: setInboxTab,
    inboxTab,
    setInboxTab,
    itemsAtencion: attentionItems,
    attentionItems,
    profiles,
    refresh,
    tasaActual: currentUsdRate,
    tasaActualEur: currentEurRate,
    currentRateUsd: currentUsdRate,
    currentRateEur: currentEurRate,
    loading,
  };
}

export type TabInbox = DashboardInboxTab;
export type ItemJornada = DailyActivityItem;
