"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { RoleGuard } from "@/components/app/role-guard";
import { ActionableAlerts, type KpiActionAlert } from "@/components/kpis/actionable-alerts";
import { OverdueByZoneCard } from "@/components/kpis/overdue-by-zone-card";
import { CohortSummaryBlocks } from "@/components/kpis/cohort-summary-blocks";
import { ChannelBreakdownCard } from "@/components/kpis/channel-breakdown-card";
import { KpiSummaryCard } from "@/components/kpis/kpi-summary-card";
import { MyPerformanceSection } from "@/components/kpis/my-performance-section";
import { PromoterDefaultCard } from "@/components/kpis/promoter-default-card";
import { ExpirationProjectionCard } from "@/components/kpis/expiration-projection-card";
import { ExecutiveSummaryCard } from "@/components/kpis/executive-summary-card";
import { UpcomingExpirationsCard } from "@/components/kpis/upcoming-expirations-card";
import { Card } from "@/components/ui/card";
import type { BarDato, Serie } from "@/components/ui/chart";
import { Field } from "@/components/ui/field";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { LoadingScreen } from "@/components/ui/spinner";
import { CONFIG_DEFAULTS, buildConfig, type AppConfig } from "@/lib/domain/config";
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
import { filterCustomersByPermission } from "@/lib/domain/permissions";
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

const AgingDebtChart = dynamic(
  () => import("@/components/kpis/aging-debt-chart").then((m) => m.AgingDebtChart),
  { ssr: false, loading: () => <div className="h-48 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const CohortAnalysisTable = dynamic(
  () => import("@/components/kpis/cohort-analysis-table").then((m) => m.CohortAnalysisTable),
  { ssr: false, loading: () => <div className="h-48 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const LineChart = dynamic(
  () => import("@/components/ui/chart").then((m) => m.LineChart),
  { ssr: false, loading: () => <div className="h-44 rounded-xl bg-surface-muted/50 animate-pulse" /> },
);

const BarChart = dynamic(
  () => import("@/components/ui/chart").then((m) => m.BarChart),
  { ssr: false, loading: () => <div className="h-44 rounded-xl bg-surface-muted/50 animate-pulse" /> },
);

type PeriodPreset = "hoy" | "7d" | "30d" | "mes" | "personalizado";

const PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: "hoy", label: "Hoy" },
  { key: "7d", label: "7 días" },
  { key: "30d", label: "30 días" },
  { key: "mes", label: "Mes" },
];

const TERMINAL_ORDER_STATUSES = new Set(["rechazado", "cancelado"]);
const TODAY_ISO = new Date().toISOString().slice(0, 10);

function getFirstDayOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function getDateRangeDays(start: string, end: string): string[] {
  const days: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  while (d.getTime() <= endDate.getTime() && days.length < 366) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}

function isInDateRange(iso: string | null | undefined, start: string, end: string): boolean {
  const d = toDateOnly(iso);
  return d >= start && d <= end;
}

function sumByDay(days: string[], items: { fecha: string; valor: number }[]): number[] {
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

function ChartSectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </Card>
  );
}

function calculateDelta(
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

function KpisContent() {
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
      setConfig(buildConfig(cfg));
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
      return orders.filter((p) => p.supervisor_id === user.id);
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
    () => filterCustomersByPermission(user?.role ?? "promotor", user?.id ?? "", customers, scopedOrders),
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
      (p) => isInDateRange(p.fecha_pedido, startDate, endDate) && !TERMINAL_ORDER_STATUSES.has(p.estado),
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
            (c) => c.registrado_por === user.id && isInDateRange(c.fecha_cobro, startDate, endDate),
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
        periodOrders.map((p) => ({ fecha: p.fecha_entrega ?? "", valor: getOrderBaseAmount(p) })),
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

  if (!user) return <LoadingScreen />;
  if (loading) return <LoadingScreen label="Cargando KPIs…" />;

  const isManagement = user.role === "owner" || user.role === "admin";
  const isPromoter = user.role === "promotor";
  const showBpp = !isPromoter;
  const visibleAlerts = isPromoter
    ? alerts.filter((a) => a.id === "pedidos-sin-aprobar" || a.id === "clientes-riesgo")
    : alerts;
  const periodLabel =
    preset === "personalizado"
      ? "Personalizado"
      : (PRESETS.find((p) => p.key === preset)?.label ?? "");
  const salesCollectionSeries: Serie[] = [
    { label: "Ventas", color: "primary", values: salesSeries },
    { label: "Cobranza", color: "success", values: collectionSeries },
  ];
  const salesBarData: BarDato[] = salesByGroup
    .map((v) => ({ label: v.label, value: salesMetric === "usd" ? v.usd : v.unidades }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const salesMetricToggle = (
    <Segmented
      ariaLabel="Métrica de ventas"
      value={salesMetric}
      onChange={setSalesMetric}
      options={[
        { value: "usd", label: "USD" },
        { value: "unidades", label: "Unidades" },
      ]}
    />
  );

  const salesGroupToggle = (
    <Segmented
      ariaLabel="Agrupar ventas por"
      value={salesGroup}
      onChange={setSalesGroup}
      options={[
        { value: "promotor", label: "Promotor" },
        { value: "supervisor", label: "Supervisor" },
      ]}
    />
  );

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
        ...aging.buckets.map((b) => `${b.label}: ${formatRef(b.monto)} (${formatNumber(b.pedidos)} pedidos)`),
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

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="KPIs"
        subtitle={`${isManagement ? "Negocio" : "Mi desempeño"} · ${periodLabel} (${formatDate(startDate)} – ${formatDate(endDate)})`}
      />

      <div className="flex flex-col gap-3">
        <Segmented
          ariaLabel="Período"
          className="self-start"
          value={preset}
          onChange={setPreset}
          options={[
            ...PRESETS.map((p) => ({ value: p.key, label: p.label })),
            { value: "personalizado" as PeriodPreset, label: "Rango" },
          ]}
        />

        {preset === "personalizado" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="kpi-desde">
              <Input
                id="kpi-desde"
                type="date"
                value={fromDate}
                max={toDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </Field>
            <Field label="Hasta" htmlFor="kpi-hasta">
              <Input
                id="kpi-hasta"
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </Field>
          </div>
        ) : null}
      </div>

      {isManagement ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Resumen del negocio</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiSummaryCard
              label="Ventas entregadas"
              value={formatRef(metrics.ventas)}
              info="Total facturado en moneda de referencia de los pedidos entregados con éxito durante el período seleccionado. No incluye pedidos pendientes ni recargos por mora."
              trend={calculateDelta(metrics.ventas, previousMetrics.ventas)}
              secondary={`${formatNumber(metrics.unidadesDespachadas)} cajas despachadas`}
            />
            <KpiSummaryCard
              label="Cobranza efectiva"
              value={formatRef(metrics.cobranza)}
              info="Dinero real que ingresó a caja o cuenta bancaria en este período (sin importar la fecha en que se despachó el pedido)."
              secondary={`${formatPercentage(metrics.efectividadCobranza)} de cobro sobre la deuda vencida`}
              tone={metrics.efectividadCobranza >= 60 ? "success" : "neutral"}
            />
            <KpiSummaryCard
              label="Cartera vencida"
              value={formatRef(metrics.carteraVencida)}
              info="Saldo adeudado por clientes cuyo plazo de crédito ya expiró al cierre del período. Incluye el recargo de mora del 16% si ya superó los 15 días de atraso."
              secondary={`${formatNumber(aging.pedidos)} pedidos vencidos al ${formatDate(periodCutoff)}`}
              tone={metrics.carteraVencida > 0 ? "danger" : "success"}
            />
            <KpiSummaryCard
              label="Frecuencia de clientes"
              value={`${formatNumber(metrics.clientesActivos)} activos`}
              info="Clientes que compraron en este período. Recompra = porcentaje que realizó 2 o más pedidos. Reactivados = clientes antiguos que tenían más de 15 días inactivos y volvieron a comprar."
              secondary={`${formatPercentage(metrics.tasaRecompra)} recompra · ${formatNumber(newAndReactivated.reactivados)} reactivados (>15d)`}
              tone={metrics.tasaRecompra >= 30 ? "success" : "neutral"}
            />
          </div>
        </section>
      ) : null}

      {showBpp ? (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <h2 className="text-lg font-semibold text-foreground">
                  Índice de recaudación por cohorte
                </h2>
                <InfoHint
                  texto="Mide el desempeño de cobro de los pedidos entregados en estas fechas. Índice = porcentaje de la venta que ya ingresó a caja. BPP = recaudación promedio obtenida por cada pedido despachado. Ticket promedio = valor comercial medio por pedido."
                  label="Cómo se calcula el índice de recaudación"
                />
              </div>
              <Segmented
                ariaLabel="Cálculo de recaudación"
                value={bppMode}
                onChange={setBppMode}
                options={[
                  { value: "base", label: "Sin recargos" },
                  { value: "total", label: "Con recargos" },
                ]}
              />
            </div>
            <p className="text-sm text-muted">
              Cohorte de pedidos entregados del {formatDate(startDate)} al {formatDate(endDate)}. Corte de cobranza:{" "}
              {formatDate(bpp.corte)}.
            </p>
            {isCohortOpen ? (
              <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">
                Cohorte abierta: el corte se calculó hasta hoy ({formatDate(TODAY_ISO)}). Los pagos posteriores no cambian este índice.
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiSummaryCard
                label="BPP (Cobranza/pedido)"
                value={formatRef(bppValue)}
                size="lg"
                info="Dinero cobrado dividido entre los pedidos entregados. Indica cuánto efectivo real ha recuperado la empresa por cada pedido despachado."
                secondary={`${formatRef(collectedBpp)} cobrados en ${formatNumber(bpp.pedidos)} pedidos`}
                tone={bppValue > 0 ? "success" : "neutral"}
              />
              <KpiSummaryCard
                label="Ticket promedio"
                value={formatRef(averageTicket)}
                info="Valor facturado dividido entre los pedidos despachados. Refleja el monto promedio de venta por despacho."
                secondary={`${formatRef(billedCohort)} facturados en ${formatNumber(bpp.pedidos)} pedidos`}
              />
              <KpiSummaryCard
                label="Índice de recaudación"
                value={formatPercentage(collectionIndex)}
                info="Porcentaje del total vendido en este grupo que ya se logró cobrar hasta la fecha de corte. Evalúa la efectividad de cobranza del lote."
                secondary={`${formatNumber(bpp.pedidos)} pedidos · ${formatNumber(bpp.clientes)} clientes · ${bppModeLabel.toLowerCase()}`}
                tone={
                  collectionIndex >= 80
                    ? "success"
                    : collectionIndex >= 50
                      ? "warning"
                      : "danger"
                }
              />
              <KpiSummaryCard
                label="Cobrado al corte"
                value={formatRef(collectedBpp)}
                info="Total de dinero recuperado de este lote de pedidos hasta la fecha límite establecida."
                secondary={`Pendiente: ${formatRef(receivableBpp)}`}
                tone={receivableBpp > 0 ? "warning" : "success"}
              />
            </div>

            <CohortSummaryBlocks bpp={bpp} modo={bppMode} />
          </section>

          {isManagement || user.role === "supervisor" ? (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <h2 className="text-lg font-semibold text-foreground">Cobranza por responsable</h2>
                  <InfoHint
                    texto="Cada fila agrupa los pedidos de la cohorte por cobrador o supervisor asignado. % Cumplimiento = cobrado ÷ facturado × 100. Si aparece «Sin asignar», reasigna esos pedidos para que tengan responsable."
                    label="Cómo leer la cobranza por responsable"
                  />
                </div>
                {isManagement ? (
                  <Segmented
                    ariaLabel="Agrupar cobranza por"
                    value={dimension}
                    onChange={setDimension}
                    options={[
                      { value: "cobrador", label: "Cobrador" },
                      { value: "supervisor", label: "Supervisor" },
                    ]}
                  />
                ) : null}
              </div>
              <Card className="flex flex-col gap-2 p-4">
                <CohortAnalysisTable
                  personas={bpp.personas}
                  perfiles={profilesMap}
                  dimension={dimension}
                  modo={bppMode}
                />
              </Card>
            </section>
          ) : null}

          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-1">
              <h2 className="text-lg font-semibold text-foreground">Antigüedad de la deuda</h2>
              <InfoHint
                texto="Muestra cuánto dinero está vencido y desde hace cuánto al cierre del rango. Los tramos se colorean de menor a mayor riesgo: 0–15, 16–30, 31–60 y más de 60 días. Incluye el recargo ya aplicado."
                label="Cómo leer la antigüedad"
              />
            </div>
            <p className="text-sm text-muted">
              Saldo vencido al {formatDate(periodCutoff)}, agrupado por tiempo desde el vencimiento.
            </p>
            <AgingDebtChart aging={aging} />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ExpirationProjectionCard projection={projection7Days} />
            <PromoterDefaultCard
              promoters={promotersDefault}
              getProfileName={getProfileName}
            />
          </section>
        </>
      ) : null}

      {!isManagement ? (
        <MyPerformanceSection
          role={user.role}
          bppMode={bppMode}
          onChangeBppMode={setBppMode}
          bppModeLabel={bppModeLabel}
          collectionIndex={collectionIndex}
          collectedBpp={collectedBpp}
          receivableBpp={receivableBpp}
          bpp={bpp}
          dispatchedUnits={metrics.unidadesDespachadas}
          periodCollection={metrics.cobranza}
          myPeriodPayments={myPeriodPayments}
          promoterSales={promoterSales}
          newAndReactivated={newAndReactivated}
          activeDaysCount={userActivityDays.size}
        />
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Resumen ejecutivo</h2>
        <ExecutiveSummaryCard
          role={user.role}
          periodLabel={periodLabel}
          dateRange={{ inicio: startDate, fin: endDate }}
          evaluatedDays={days.length}
          metrics={metrics}
          promoterSales={promoterSales}
          newAndReactivated={newAndReactivated}
          showBpp={showBpp}
          bppModeLabel={bppModeLabel}
          bppValue={bppValue}
          collectionIndex={collectionIndex}
          averageTicket={averageTicket}
          summaryText={summaryText}
          onDownload={downloadSummary}
        />
      </section>

      {!isPromoter ? (
        <section className="flex flex-col gap-3">
          <ChannelBreakdownCard payments={periodPayments} />
        </section>
      ) : null}

      {!isPromoter && user.role !== "cobrador" ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Evolución</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartSectionCard title="Ventas entregadas y cobranza por día">
              <LineChart
                labels={dayLabels}
                series={salesCollectionSeries}
                formatValor={formatRef}
                ariaLabel="Ventas entregadas y cobranza por día"
              />
            </ChartSectionCard>
            {isManagement ? (
              <ChartSectionCard
                title={salesGroup === "promotor" ? "Ventas por promotor" : "Ventas por supervisor"}
                action={
                  <div className="flex flex-wrap justify-end gap-1">
                    {salesGroupToggle}
                    {salesMetricToggle}
                  </div>
                }
              >
                {salesBarData.length > 0 ? (
                  <BarChart
                    data={salesBarData}
                    tone="primary"
                    formatValor={salesMetric === "usd" ? formatRef : formatNumber}
                    ariaLabel="Ventas entregadas por persona"
                  />
                ) : (
                  <p className="py-6 text-center text-sm text-muted">
                    Sin ventas entregadas en el período.
                  </p>
                )}
              </ChartSectionCard>
            ) : null}
          </div>
        </section>
      ) : null}

      {!isPromoter ? (
        <OverdueByZoneCard
          orders={scopedOrders}
          customers={scopedCustomers}
          zones={zones}
          municipalities={municipalities}
          states={states}
          periodCutoff={periodCutoff}
        />
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Mi actividad</h2>
        {isManagement ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartSectionCard title={`Ventas despachadas por día (${currencyRef})`}>
              <LineChart
                labels={dayLabels}
                series={[{ label: "Ventas despachadas", color: "primary", values: salesSeries }]}
                formatValor={formatRef}
                ariaLabel="Ventas despachadas por día"
              />
            </ChartSectionCard>
            <ChartSectionCard title={`Cobranza recaudada por día (${currencyRef})`}>
              <LineChart
                labels={dayLabels}
                series={[{ label: "Cobranza total", color: "success", values: collectionSeries }]}
                formatValor={formatRef}
                ariaLabel="Cobranza recaudada por día"
              />
            </ChartSectionCard>
          </div>
        ) : null}
        {user.role === "supervisor" ? (
          <ChartSectionCard title="Cobranza por día">
            <LineChart
              labels={dayLabels}
              series={[{ label: "Cobranza", color: "success", values: collectionSeries }]}
              formatValor={formatRef}
              ariaLabel="Cobranza por día"
            />
          </ChartSectionCard>
        ) : null}
        {user.role === "cobrador" ? (
          <ChartSectionCard title="Mis cobros por día">
            <LineChart
              labels={dayLabels}
              series={[
                {
                  label: "Mis cobros",
                  color: "success",
                  values: sumByDay(
                    days,
                    myPeriodPayments.map((c) => ({ fecha: c.fecha_cobro, valor: c.monto_usd })),
                  ),
                },
              ]}
              formatValor={formatRef}
              ariaLabel="Mis cobros por día"
            />
          </ChartSectionCard>
        ) : null}
        {user.role === "promotor" ? (
          <ChartSectionCard title="Pedidos captados por día">
            <BarChart
              data={dayLabels.map((label, i) => ({
                label,
                value:
                  sumByDay(
                    days,
                    scopedOrders
                      .filter((p) => isInDateRange(p.fecha_pedido, startDate, endDate))
                      .map((p) => ({ fecha: p.fecha_pedido, valor: 1 })),
                  )[i] ?? 0,
              }))}
              tone="primary"
              formatValor={formatNumber}
              ariaLabel="Pedidos captados por día"
            />
          </ChartSectionCard>
        ) : null}
      </section>

      {!isPromoter && preventiveAlerts.length > 0 ? (
        <section className="flex flex-col gap-3">
          <UpcomingExpirationsCard
            alerts={preventiveAlerts}
            getCustomerName={getCustomerName}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-1">
          <h2 className="text-lg font-semibold text-foreground">Acciones recomendadas</h2>
          <InfoHint
            texto="Cada alerta abre la pantalla donde puedes resolverla: pedidos morosos, cobros por verificar, clientes sin pedidos recientes o pedidos sin cobrador asignado."
            label="Qué significan las alertas"
          />
        </div>
        <ActionableAlerts alertas={visibleAlerts} />
      </section>
    </div>
  );
}

export default function KpisPage() {
  return (
    <RoleGuard roles={["promotor", "supervisor", "cobrador", "admin", "owner"]}>
      <KpisContent />
    </RoleGuard>
  );
}
