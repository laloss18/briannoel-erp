"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { KpiActionAlert } from "@/components/kpis/actionable-alerts";
import { CONFIG_DEFAULTS, buildAppConfig, type AppConfig } from "@/lib/domain/config";
import { getDataProvider } from "@/lib/data";
import { dataCache } from "@/lib/data/cache";
import { formatDate, formatNumber, formatPercentage } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import {
  calculateAging,
  calculatePreventiveAlerts,
  calculateBpp,
  calculateDefaultByPromoters,
  calculateNewAndReactivated,
  calculate7DayExpirationProjection,
  getActiveDays,
  subtractDaysIso,
  toDateOnly,
  addDaysIso,
  type BppDimension,
  type BppMode,
} from "@/lib/domain/kpis";
import { filterVisibleCustomers } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import {
  getPendingBalanceUsd,
  type Customer,
  type Payment,
  type Estado,
  type Municipio,
  type Order,
  type Profile,
  type Zona,
} from "@/types";

export type PeriodPreset = "hoy" | "7d" | "30d" | "mes" | "personalizado";

export const KPI_PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: "hoy", label: "Hoy" },
  { key: "7d", label: "7 días" },
  { key: "30d", label: "30 días" },
  { key: "mes", label: "Mes" },
];

const TERMINAL_ORDER_STATUSES = new Set(["rechazado", "cancelado"]);
export const TODAY_ISO = new Date().toISOString().slice(0, 10);

function getFirstDayOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function getDateRangeDays(start: string, end: string): string[] {
  const days: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  while (d.getTime() <= endDate.getTime() && days.length < 366) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}

export function isInDateRange(
  iso: string | null | undefined,
  start: string,
  end: string,
): boolean {
  const d = toDateOnly(iso);
  return d >= start && d <= end;
}

export function sumByDay(days: string[], items: { fecha: string; valor: number }[]): number[] {
  const map = new Map<string, number>();
  for (const it of items) {
    const d = toDateOnly(it.fecha);
    map.set(d, (map.get(d) ?? 0) + it.valor);
  }
  return days.map((d) => map.get(d) ?? 0);
}

function getFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function daysSince(isoDate: string): number {
  const d = new Date(`${toDateOnly(isoDate)}T00:00:00Z`).getTime();
  const today = new Date(`${TODAY_ISO}T00:00:00Z`).getTime();
  return Math.round((today - d) / 86400000);
}

function getOrderBaseAmount(p: Order): number {
  return Math.max(0, p.monto_total_usd - (p.recargo_mora_usd ?? 0));
}

export function calculateDelta(
  current: number,
  previous: number,
): { texto: string; tone: "success" | "danger" | "neutral" } {
  if (previous === 0) {
    return current === 0
      ? { texto: "Sin cambios vs período anterior", tone: "neutral" }
      : { texto: "Sin datos previos para comparar", tone: "neutral" };
  }
  const variation = ((current - previous) / previous) * 100;
  if (Math.abs(variation) < 0.5) {
    return { texto: "Sin cambios vs período anterior", tone: "neutral" };
  }
  const sign = variation > 0 ? "+" : "";
  return {
    texto: `${sign}${formatNumber(Math.round(variation))}% vs período anterior`,
    tone: variation > 0 ? "success" : "danger",
  };
}

export function useKpisPage() {
  const { user } = useSession();
  const { formatRef, currencyRef } = useCurrencyRef();
  const [preset, setPreset] = useState<PeriodPreset>("7d");
  const [fromDate, setFromDate] = useState(() => subtractDaysIso(TODAY_ISO, 29));
  const [toDate, setToDate] = useState(TODAY_ISO);
  const [dimension, setDimension] = useState<BppDimension>("cobrador");
  const [bppMode, setBppMode] = useState<BppMode>("base");
  const [salesMetric, setSalesMetric] = useState<"usd" | "unidades">("usd");
  const [salesGroup, setSalesGroup] = useState<"promotor" | "supervisor">("promotor");
  const [config, setConfig] = useState<AppConfig>(CONFIG_DEFAULTS);
  const [orders, setOrders] = useState<Order[]>(
    () => dataCache.get<Order[]>("pedidos") ?? [],
  );
  const [payments, setPayments] = useState<Payment[]>(
    () => dataCache.get<Payment[]>("cobros") ?? [],
  );
  const [customers, setCustomers] = useState<Customer[]>(
    () => dataCache.get<Customer[]>("clientes") ?? [],
  );
  const [profiles, setProfiles] = useState<Profile[]>(
    () => dataCache.get<Profile[]>("profiles:all") ?? [],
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
  const [loading, setLoading] = useState(
    () =>
      dataCache.get<Order[]>("pedidos") === null ||
      dataCache.get<Payment[]>("cobros") === null,
  );

  useEffect(() => {
    const provider = getDataProvider();
    Promise.all([
      provider.listPedidos(),
      provider.listCobros(),
      provider.listClientes(),
      provider.listProfiles(),
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.getConfig(),
    ]).then(([p, co, cl, pr, z, m, e, cfg]) => {
      setOrders(p);
      setPayments(co);
      setCustomers(cl);
      setProfiles(pr);
      setZones(z);
      setMunicipalities(m);
      setStates(e);
      setConfig(buildAppConfig(cfg));
      setLoading(false);
    });
  }, []);

  const { startDate, endDate } = useMemo(() => {
    switch (preset) {
      case "hoy":
        return { startDate: TODAY_ISO, endDate: TODAY_ISO };
      case "7d":
        return { startDate: subtractDaysIso(TODAY_ISO, 6), endDate: TODAY_ISO };
      case "30d":
        return { startDate: subtractDaysIso(TODAY_ISO, 29), endDate: TODAY_ISO };
      case "mes":
        return { startDate: getFirstDayOfMonth(TODAY_ISO), endDate: TODAY_ISO };
      default:
        return fromDate <= toDate
          ? { startDate: fromDate, endDate: toDate }
          : { startDate: toDate, endDate: fromDate };
    }
  }, [preset, fromDate, toDate]);

  const periodCutoff = endDate < TODAY_ISO ? endDate : TODAY_ISO;
  const cohortCutoff = useMemo(() => {
    const ideal = addDaysIso(endDate, config.plazoCreditoDefault);
    return ideal < TODAY_ISO ? ideal : TODAY_ISO;
  }, [endDate, config.plazoCreditoDefault]);

  const days = useMemo(() => getDateRangeDays(startDate, endDate), [startDate, endDate]);
  const dayLabels = useMemo(
    () => days.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
    [days],
  );

  const profilesMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const getProfileName = useCallback(
    (id: string): string => profilesMap.get(id)?.name ?? "Usuario",
    [profilesMap],
  );

  const customersMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const getCustomerName = useCallback(
    (id: string): string => customersMap.get(id)?.nombre ?? "Cliente",
    [customersMap],
  );

  const scopedOrders = useMemo<Order[]>(() => {
    if (!user) return [];
    if (user.role === "owner" || user.role === "admin") return orders;
    if (user.role === "supervisor") {
      return orders.filter((p) => p.supervisor_id === user.id || p.promotor_id === user.id);
    }
    if (user.role === "cobrador") {
      return orders.filter((p) => p.cobrador_asignado_id === user.id);
    }
    return orders.filter((p) => p.promotor_id === user.id);
  }, [orders, user]);

  const scopedOrderIds = useMemo(
    () => new Set(scopedOrders.map((p) => p.id)),
    [scopedOrders],
  );

  const scopedPayments = useMemo<Payment[]>(() => {
    if (!user) return [];
    if (user.role === "owner" || user.role === "admin") return payments;
    if (user.role === "supervisor") {
      return payments.filter(
        (c) => scopedOrderIds.has(c.pedido_id) || c.supervisor_id === user.id,
      );
    }
    if (user.role === "cobrador") {
      return payments.filter(
        (c) =>
          scopedOrderIds.has(c.pedido_id) ||
          c.cobrador_id === user.id ||
          c.registrado_por === user.id,
      );
    }
    return [];
  }, [payments, scopedOrderIds, user]);

  const scopedCustomers = useMemo(
    () =>
      filterVisibleCustomers(
        user?.role ?? "promotor",
        user?.id ?? "",
        customers,
        scopedOrders,
      ),
    [user, customers, scopedOrders],
  );

  const periodOrders = useMemo(
    () =>
      scopedOrders.filter(
        (p) => p.fecha_entrega !== null && isInDateRange(p.fecha_entrega, startDate, endDate),
      ),
    [scopedOrders, startDate, endDate],
  );

  const periodPayments = useMemo(
    () => scopedPayments.filter((c) => isInDateRange(c.fecha_cobro, startDate, endDate)),
    [scopedPayments, startDate, endDate],
  );

  const bpp = useMemo(
    () =>
      calculateBpp({
        pedidos: scopedOrders,
        cobros: scopedPayments,
        desde: startDate,
        hasta: endDate,
        corte: cohortCutoff,
        hoy: TODAY_ISO,
        config: {
          recargoMoraPct: config.recargoMoraPct,
          ventanaContadoDias: config.ventanaContadoDias,
          plazoCreditoDias: config.plazoCreditoDefault,
          diasMora: config.diasMora,
        },
        dimension,
      }),
    [scopedOrders, scopedPayments, startDate, endDate, cohortCutoff, config, dimension],
  );

  const aging = useMemo(
    () =>
      calculateAging({
        pedidos: scopedOrders,
        cobros: scopedPayments,
        corte: periodCutoff,
        hoy: TODAY_ISO,
        config: {
          recargoMoraPct: config.recargoMoraPct,
          ventanaContadoDias: config.ventanaContadoDias,
          plazoCreditoDias: config.plazoCreditoDefault,
          diasMora: config.diasMora,
        },
      }),
    [scopedOrders, scopedPayments, config, periodCutoff],
  );

  const newAndReactivated = useMemo(
    () =>
      calculateNewAndReactivated({
        clientes: scopedCustomers,
        pedidos: scopedOrders,
        inicio: startDate,
        fin: endDate,
      }),
    [scopedCustomers, scopedOrders, startDate, endDate],
  );

  const metrics = useMemo(() => {
    const ventas = periodOrders.reduce((s, p) => s + getOrderBaseAmount(p), 0);
    const unidadesDespachadas = periodOrders.reduce((s, p) => s + p.cantidad, 0);
    const cobranza = periodPayments.reduce((s, c) => s + c.monto_usd, 0);
    const carteraVencida = aging.total;
    const ordersPerCustomer = new Map<string, number>();
    for (const order of periodOrders) {
      ordersPerCustomer.set(
        order.cliente_id,
        (ordersPerCustomer.get(order.cliente_id) ?? 0) + 1,
      );
    }
    const clientesActivos = ordersPerCustomer.size;
    const clientesRecurrentes = [...ordersPerCustomer.values()].filter((n) => n > 1).length;
    const tasaRecompra =
      clientesActivos > 0 ? (clientesRecurrentes / clientesActivos) * 100 : 0;
    const efectividadCobranza =
      cobranza + carteraVencida > 0
        ? (cobranza / (cobranza + carteraVencida)) * 100
        : 0;
    return {
      ventas,
      cobranza,
      carteraVencida,
      unidadesDespachadas,
      clientesActivos,
      clientesRecurrentes,
      tasaRecompra,
      efectividadCobranza,
    };
  }, [aging, periodPayments, periodOrders]);

  const promoterSales = useMemo(() => {
    const own = scopedOrders.filter(
      (p) =>
        isInDateRange(p.fecha_pedido, startDate, endDate) &&
        !TERMINAL_ORDER_STATUSES.has(p.estado),
    );
    return {
      unidades: own.reduce((s, p) => s + p.cantidad, 0),
      pedidos: own.length,
      clientes: new Set(own.map((p) => p.cliente_id)).size,
    };
  }, [scopedOrders, startDate, endDate]);

  const userActivityDays = useMemo(
    () =>
      user
        ? getActiveDays({
            pedidos: scopedOrders,
            cobros: scopedPayments,
            userId: user.id,
            rol: user.role,
            inicio: startDate,
            fin: endDate,
          })
        : new Set<string>(),
    [user, scopedOrders, scopedPayments, startDate, endDate],
  );

  const myPeriodPayments = useMemo(
    () =>
      user
        ? scopedPayments.filter(
            (c) =>
              c.registrado_por === user.id &&
              isInDateRange(c.fecha_cobro, startDate, endDate),
          )
        : [],
    [scopedPayments, user, startDate, endDate],
  );

  const previousMetrics = useMemo(() => {
    const duration = Math.max(
      1,
      Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1,
    );
    const prevStart = subtractDaysIso(startDate, duration);
    const prevEnd = subtractDaysIso(startDate, 1);
    const prevOrders = scopedOrders.filter(
      (p) => p.fecha_entrega !== null && isInDateRange(p.fecha_entrega, prevStart, prevEnd),
    );
    const prevPayments = scopedPayments.filter((c) =>
      isInDateRange(c.fecha_cobro, prevStart, prevEnd),
    );
    return {
      ventas: prevOrders.reduce((s, p) => s + getOrderBaseAmount(p), 0),
      cobranza: prevPayments.reduce((s, c) => s + c.monto_usd, 0),
    };
  }, [scopedOrders, scopedPayments, startDate, endDate]);

  const salesSeries = useMemo(
    () =>
      sumByDay(
        days,
        periodOrders.map((p) => ({
          fecha: p.fecha_entrega ?? "",
          valor: getOrderBaseAmount(p),
        })),
      ),
    [days, periodOrders],
  );
  const collectionSeries = useMemo(
    () =>
      sumByDay(
        days,
        periodPayments.map((c) => ({ fecha: c.fecha_cobro, valor: c.monto_usd })),
      ),
    [days, periodPayments],
  );

  const salesByGroup = useMemo(() => {
    const key: "promotor_id" | "supervisor_id" =
      salesGroup === "promotor" ? "promotor_id" : "supervisor_id";
    const map = new Map<string, { usd: number; unidades: number }>();
    for (const p of periodOrders) {
      const id = p[key];
      if (!id) continue;
      const current = map.get(id) ?? { usd: 0, unidades: 0 };
      current.usd += getOrderBaseAmount(p);
      current.unidades += p.cantidad;
      map.set(id, current);
    }
    return [...map.entries()].map(([id, v]) => ({
      label: getFirstName(getProfileName(id)),
      usd: v.usd,
      unidades: v.unidades,
    }));
  }, [periodOrders, getProfileName, salesGroup]);

  const atRiskCustomers = useMemo(() => {
    const lastOrderPerCustomer = new Map<string, string>();
    for (const p of scopedOrders) {
      if (TERMINAL_ORDER_STATUSES.has(p.estado)) continue;
      const prev = lastOrderPerCustomer.get(p.cliente_id);
      if (!prev || p.fecha_pedido > prev) {
        lastOrderPerCustomer.set(p.cliente_id, p.fecha_pedido);
      }
    }
    const list: { cliente: Customer; ultimo: string }[] = [];
    for (const customer of scopedCustomers) {
      if (!customer.activo) continue;
      const lastDate = lastOrderPerCustomer.get(customer.id);
      if (!lastDate) continue;
      if (daysSince(lastDate) > 21) list.push({ cliente: customer, ultimo: lastDate });
    }
    return list.sort((a, b) => (a.ultimo < b.ultimo ? -1 : 1));
  }, [scopedCustomers, scopedOrders]);

  const orphanedOrders = useMemo(
    () =>
      scopedOrders.filter(
        (p) =>
          p.fecha_entrega !== null &&
          p.cobrador_asignado_id === null &&
          toDateOnly(p.fecha_vencimiento) < periodCutoff &&
          getPendingBalanceUsd(p) > 0,
      ),
    [scopedOrders, periodCutoff],
  );

  const alerts = useMemo<KpiActionAlert[]>(() => {
    const list: KpiActionAlert[] = [];
    if (aging.total > 0) {
      list.push({
        id: "cartera-vencida",
        titulo: "Cartera vencida crítica",
        detalle: `${formatRef(aging.total)} en ${formatNumber(aging.pedidos)} pedidos vencidos al ${formatDate(periodCutoff)}.`,
        tone: "danger",
        href: "/pedidos?deuda=vencido",
        accion: "Ver pedidos morosos",
      });
    }

    const unverifiedCount = periodPayments.filter((c) => !c.verificado).length;
    if (unverifiedCount > 0) {
      list.push({
        id: "verificar-cobros",
        titulo: "Conciliación pendiente",
        detalle: `${formatNumber(unverifiedCount)} ${unverifiedCount === 1 ? "cobro espera" : "cobros esperan"} verificación.`,
        tone: "warning",
        href: "/cobros?verificado=no",
        accion: "Verificar pagos",
      });
    }

    if (atRiskCustomers.length > 0) {
      const firstCustomer = atRiskCustomers[0].cliente;
      list.push({
        id: "clientes-riesgo",
        titulo: "Clientes en riesgo",
        detalle: `${formatNumber(atRiskCustomers.length)} ${atRiskCustomers.length === 1 ? "cliente lleva" : "clientes llevan"} más de 21 días sin pedidos.`,
        tone: "warning",
        href: `/clientes/${firstCustomer.id}`,
        accion: "Contactar cliente",
      });
    }

    if (orphanedOrders.length > 0) {
      const amount = orphanedOrders.reduce((s, p) => s + getPendingBalanceUsd(p), 0);
      list.push({
        id: "deuda-huerfana",
        titulo: "Deuda huérfana",
        detalle: `${formatRef(amount)} en ${formatNumber(orphanedOrders.length)} ${orphanedOrders.length === 1 ? "pedido" : "pedidos"} sin cobrador asignado.`,
        tone: "warning",
        href:
          orphanedOrders.length === 1
            ? `/pedidos/${orphanedOrders[0].id}`
            : "/pedidos?sinCobrador=1",
        accion: "Asignar cobrador",
      });
    }

    const stalledOrdersCount = scopedOrders.filter(
      (p) => p.estado === "captado" && daysSince(p.fecha_pedido) > 3,
    ).length;
    if (stalledOrdersCount > 0) {
      list.push({
        id: "pedidos-sin-aprobar",
        titulo: "Pedidos sin aprobar",
        detalle: `${formatNumber(stalledOrdersCount)} captados hace más de 3 días.`,
        tone: "warning",
        href: "/pedidos?estado=captado",
        accion: "Revisar pedidos",
      });
    }
    return list;
  }, [
    aging,
    atRiskCustomers,
    periodPayments,
    periodCutoff,
    orphanedOrders,
    scopedOrders,
    formatRef,
  ]);

  const promotersDefault = useMemo(
    () =>
      calculateDefaultByPromoters({
        pedidos: scopedOrders,
        cobros: scopedPayments,
        hoy: TODAY_ISO,
        diasMora: config.diasMora,
      }),
    [scopedOrders, scopedPayments, config.diasMora],
  );

  const projection7Days = useMemo(
    () =>
      calculate7DayExpirationProjection({
        pedidos: scopedOrders,
        cobros: scopedPayments,
        hoy: TODAY_ISO,
        clientes: customers,
        zonas: zones,
      }),
    [scopedOrders, scopedPayments, customers, zones],
  );

  const preventiveAlerts = useMemo(
    () =>
      calculatePreventiveAlerts({
        pedidos: scopedOrders,
        cobros: scopedPayments,
        hoy: TODAY_ISO,
      }),
    [scopedOrders, scopedPayments],
  );

  const isManagement = user?.role === "owner" || user?.role === "admin";
  const isPromoter = user?.role === "promotor";
  const showBpp = !isPromoter;
  const visibleAlerts = isPromoter
    ? alerts.filter((a) => a.id === "pedidos-sin-aprobar" || a.id === "clientes-riesgo")
    : alerts;
  const periodLabel =
    preset === "personalizado"
      ? "Personalizado"
      : (KPI_PRESETS.find((p) => p.key === preset)?.label ?? "");

  const bppModeLabel = bppMode === "base" ? "Sin recargos" : "Con recargos";
  const collectedBpp = bppMode === "base" ? bpp.cobradoBase : bpp.cobrado;
  const receivableBpp = bppMode === "base" ? bpp.porCobrarBase : bpp.porCobrar;
  const billedCohort =
    bppMode === "base" ? bpp.facturadoBase : bpp.facturadoBase + bpp.recargoGenerado;
  const collectionIndex =
    bppMode === "base" ? bpp.porcentajeCobrado : bpp.porcentajeCobradoTotal;
  const averageTicket =
    bppMode === "base" ? bpp.ticketPromedioBase : bpp.ticketPromedioTotal;
  const bppValue = bppMode === "base" ? (bpp.bppBase ?? 0) : (bpp.bpp ?? 0);
  const isCohortOpen = addDaysIso(endDate, config.plazoCreditoDefault) > TODAY_ISO;

  const summaryText = isPromoter
    ? [
        `Resumen de actividad — ${periodLabel} (${formatDate(startDate)} – ${formatDate(endDate)})`,
        "",
        `Unidades vendidas: ${formatNumber(promoterSales.unidades)}`,
        `Pedidos captados: ${formatNumber(promoterSales.pedidos)}`,
        `Clientes atendidos: ${formatNumber(promoterSales.clientes)}`,
        `Clientes nuevos: ${formatNumber(newAndReactivated.nuevos)}`,
        `Clientes reactivados: ${formatNumber(newAndReactivated.reactivados)}`,
        `Días con actividad: ${formatNumber(userActivityDays.size)}`,
        "",
        "Alertas",
        ...(visibleAlerts.length > 0
          ? visibleAlerts.map((a) => `- ${a.titulo}: ${a.detalle}`)
          : ["- Sin alertas"]),
      ].join("\n")
    : [
        `Resumen ejecutivo — ${periodLabel} (${formatDate(startDate)} – ${formatDate(endDate)})`,
        "",
        "Actividad confirmada por entrega",
        `Ventas: ${formatRef(metrics.ventas)}`,
        `Cobranza: ${formatRef(metrics.cobranza)} · efectividad: ${formatPercentage(metrics.efectividadCobranza)}`,
        `Cartera vencida al cierre: ${formatRef(metrics.carteraVencida)}`,
        `Clientes activos: ${formatNumber(metrics.clientesActivos)} · recompra: ${formatPercentage(metrics.tasaRecompra)}`,
        `Clientes nuevos: ${formatNumber(newAndReactivated.nuevos)}`,
        `Clientes reactivados: ${formatNumber(newAndReactivated.reactivados)}`,
        `Unidades despachadas: ${formatNumber(metrics.unidadesDespachadas)}`,
        "",
        `Índice de recaudación por cohorte — entregada ${formatDate(startDate)} a ${formatDate(endDate)}, corte ${formatDate(bpp.corte)}${isCohortOpen ? " (parcial)" : ""}`,
        `Cálculo: ${bppModeLabel}`,
        `Índice de recaudación: ${formatPercentage(collectionIndex)} · ${formatNumber(bpp.pedidos)} pedidos entregados · ${formatNumber(bpp.clientes)} clientes`,
        `BPP: ${formatRef(bppValue)} por pedido (cobranza ÷ pedidos) · Ticket promedio: ${formatRef(averageTicket)} (ventas ÷ pedidos) · tasa a tiempo: ${formatPercentage(bpp.tasaCobroAlVencer)}`,
        `Cobrado: ${formatRef(collectedBpp)} · pendiente: ${formatRef(receivableBpp)} · facturado: ${formatRef(billedCohort)}`,
        `Facturado base: ${formatRef(bpp.facturadoBase)} · recuperación posterior: ${formatRef(bpp.recuperacionPosterior)}`,
        `Recargo generado: ${formatRef(bpp.recargoGenerado)} · recargo cobrado: ${formatRef(bpp.recargoCobrado)} · verificado: ${formatPercentage(bpp.tasaVerificacion)}`,
        `Sin pagos al vencer: ${formatNumber(bpp.sinAbonoAlVencer)} · sin pagos al corte: ${formatNumber(bpp.sinAbonoAlCorte)} · vencidos: ${formatNumber(bpp.vencidos)} · morosos: ${formatNumber(bpp.morosos)}`,
        "",
        `Cobranza por ${dimension} (${bppModeLabel})`,
        "Responsable | Pedidos | Facturado | Cobrado | Pendiente | % Cumplimiento",
        ...bpp.personas.map((p) => {
          const name = p.id === "sin_asignar" ? "Sin asignar" : getProfileName(p.id);
          const billed =
            bppMode === "base" ? p.facturadoBase : p.facturadoBase + p.recargoGenerado;
          const collected = bppMode === "base" ? p.cobradoBase : p.cobrado;
          const pending = bppMode === "base" ? p.porCobrarBase : p.porCobrar;
          const compliance = billed > 0 ? Math.round((collected / billed) * 100) : 0;
          return [
            name,
            formatNumber(p.pedidos),
            formatRef(billed),
            formatRef(collected),
            formatRef(pending),
            `${formatNumber(compliance)}%`,
          ].join(" | ");
        }),
        "",
        `Antigüedad de deudas vencidas al ${formatDate(periodCutoff)}`,
        ...aging.buckets.map(
          (b) => `${b.label}: ${formatRef(b.monto)} (${formatNumber(b.pedidos)} pedidos)`,
        ),
        "",
        "Alertas",
        ...(alerts.length > 0
          ? alerts.map((a) => `- ${a.titulo}: ${a.detalle}`)
          : ["- Sin alertas"]),
      ].join("\n");

  function downloadSummary() {
    const blob = new Blob([summaryText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `resumen-${startDate}_${endDate}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return {
    user,
    loading,
    formatRef,
    currencyRef,
    preset,
    setPreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    dimension,
    setDimension,
    bppMode,
    setBppMode,
    salesMetric,
    setSalesMetric,
    salesGroup,
    setSalesGroup,
    startDate,
    endDate,
    periodCutoff,
    days,
    dayLabels,
    profilesMap,
    getProfileName,
    getCustomerName,
    scopedOrders,
    scopedCustomers,
    periodPayments,
    zones,
    municipalities,
    states,
    bpp,
    aging,
    newAndReactivated,
    metrics,
    previousMetrics,
    promoterSales,
    userActivityDays,
    myPeriodPayments,
    salesSeries,
    collectionSeries,
    salesByGroup,
    promotersDefault,
    projection7Days,
    preventiveAlerts,
    isManagement,
    isPromoter,
    showBpp,
    visibleAlerts,
    periodLabel,
    bppModeLabel,
    collectedBpp,
    receivableBpp,
    billedCohort,
    collectionIndex,
    averageTicket,
    bppValue,
    isCohortOpen,
    summaryText,
    downloadSummary,
  };
}
