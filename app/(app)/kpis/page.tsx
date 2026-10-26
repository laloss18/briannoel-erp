"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { RoleGuard } from "@/components/app/role-guard";
import { ActionableAlerts, type KpiActionAlert } from "@/components/kpis/actionable-alerts";
import { CarteraVencidaZonaCard } from "@/components/kpis/cartera-vencida-zona-card";
import { CohortSummaryBlocks } from "@/components/kpis/cohort-summary-blocks";
import { DesgloseCanalesCard } from "@/components/kpis/desglose-canales-card";
import { KpiSummaryCard } from "@/components/kpis/kpi-summary-card";
import { MiDesempenoSection } from "@/components/kpis/mi-desempeno-section";
import { PromotoresMoraCard } from "@/components/kpis/promotores-mora-card";
import { ProyeccionVencimientosCard } from "@/components/kpis/proyeccion-vencimientos-card";
import { ResumenEjecutivoCard } from "@/components/kpis/resumen-ejecutivo-card";
import { VencimientosProximosCard } from "@/components/kpis/vencimientos-proximos-card";
import { Card } from "@/components/ui/card";
import type { BarDato, Serie } from "@/components/ui/chart";
import { Field } from "@/components/ui/field";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { LoadingScreen } from "@/components/ui/spinner";
import { CONFIG_DEFAULTS, construirConfig, type AppConfig } from "@/lib/config";
import { getDataProvider } from "@/lib/data";
import { fecha, numero, pct, usd } from "@/lib/format";
import {
  calcularAging,
  calcularAlertasPreventivas,
  calcularBpp,
  calcularMoraPorPromotores,
  calcularNuevosReactivados,
  calcularProyeccionVencimientos7Dias,
  diasActivos,
  restarDias,
  soloFecha,
  sumarDias,
  type BppDimension,
  type BppModo,
} from "@/lib/kpis";
import { filtrarClientes } from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import {
  saldoPendienteUsd,
  type Cliente,
  type Cobro,
  type Estado,
  type Municipio,
  type Pedido,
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

type Preset = "hoy" | "7d" | "30d" | "mes" | "personalizado";

const PRESETS: { clave: Preset; etiqueta: string }[] = [
  { clave: "hoy", etiqueta: "Hoy" },
  { clave: "7d", etiqueta: "7 días" },
  { clave: "30d", etiqueta: "30 días" },
  { clave: "mes", etiqueta: "Mes" },
];

const ESTADOS_TERMINALES = new Set(["rechazado", "cancelado"]);
const HOY = new Date().toISOString().slice(0, 10);

function primerDiaMes(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function rangoDias(inicio: string, fin: string): string[] {
  const dias: string[] = [];
  const d = new Date(`${inicio}T00:00:00Z`);
  const end = new Date(`${fin}T00:00:00Z`);
  while (d.getTime() <= end.getTime() && dias.length < 366) {
    dias.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dias;
}

function enRangoFecha(iso: string | null | undefined, inicio: string, fin: string): boolean {
  const d = soloFecha(iso);
  return d >= inicio && d <= fin;
}

function sumarPorDia(dias: string[], items: { fecha: string; valor: number }[]): number[] {
  const mapa = new Map<string, number>();
  for (const it of items) {
    const d = soloFecha(it.fecha);
    mapa.set(d, (mapa.get(d) ?? 0) + it.valor);
  }
  return dias.map((d) => mapa.get(d) ?? 0);
}

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

function diasDesde(isoFecha: string): number {
  const d = new Date(`${soloFecha(isoFecha)}T00:00:00Z`).getTime();
  const hoy = new Date(`${HOY}T00:00:00Z`).getTime();
  return Math.round((hoy - d) / 86400000);
}

function basePedido(p: Pedido): number {
  return Math.max(0, p.monto_total_usd - (p.recargo_mora_usd ?? 0));
}

function SeccionGrafico({
  titulo,
  accion,
  children,
}: {
  titulo: string;
  accion?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
        {accion}
      </div>
      {children}
    </Card>
  );
}

function calcularDelta(
  actual: number,
  previo: number,
): { texto: string; tone: "success" | "danger" | "neutral" } {
  if (previo === 0) {
    return actual === 0
      ? { texto: "Sin cambios vs período anterior", tone: "neutral" }
      : { texto: "Sin datos previos para comparar", tone: "neutral" };
  }
  const variacion = ((actual - previo) / previo) * 100;
  if (Math.abs(variacion) < 0.5) {
    return { texto: "Sin cambios vs período anterior", tone: "neutral" };
  }
  const signo = variacion > 0 ? "+" : "";
  return {
    texto: `${signo}${numero(Math.round(variacion))}% vs período anterior`,
    tone: variacion > 0 ? "success" : "danger",
  };
}

function KpisContenido() {
  const { user } = useSession();
  const [preset, setPreset] = useState<Preset>("7d");
  const [desde, setDesde] = useState(() => restarDias(HOY, 29));
  const [hasta, setHasta] = useState(HOY);
  const [dimension, setDimension] = useState<BppDimension>("cobrador");
  const [modoBpp, setModoBpp] = useState<BppModo>("base");
  const [metricaVentas, setMetricaVentas] = useState<"usd" | "unidades">("usd");
  const [grupoVentas, setGrupoVentas] = useState<"promotor" | "supervisor">("promotor");
  const [config, setConfig] = useState<AppConfig>(CONFIG_DEFAULTS);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cobros, setCobros] = useState<Cobro[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [cargando, setCargando] = useState(true);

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
      setPedidos(p);
      setCobros(co);
      setClientes(cl);
      setProfiles(pr);
      setZonas(z);
      setMunicipios(m);
      setEstados(e);
      setConfig(construirConfig(cfg));
      setCargando(false);
    });
  }, []);

  const { inicio, fin } = useMemo(() => {
    switch (preset) {
      case "hoy":
        return { inicio: HOY, fin: HOY };
      case "7d":
        return { inicio: restarDias(HOY, 6), fin: HOY };
      case "30d":
        return { inicio: restarDias(HOY, 29), fin: HOY };
      case "mes":
        return { inicio: primerDiaMes(HOY), fin: HOY };
      default:
        return desde <= hasta ? { inicio: desde, fin: hasta } : { inicio: hasta, fin: desde };
    }
  }, [preset, desde, hasta]);

  const cortePeriodo = fin < HOY ? fin : HOY;
  const corteCohorte = useMemo(() => {
    const ideal = sumarDias(fin, config.plazoCreditoDefault);
    return ideal < HOY ? ideal : HOY;
  }, [fin, config.plazoCreditoDefault]);

  const dias = useMemo(() => rangoDias(inicio, fin), [inicio, fin]);
  const etiquetasDias = useMemo(
    () => dias.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
    [dias],
  );

  const perfiles = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const nombrePerfil = useCallback(
    (id: string): string => perfiles.get(id)?.name ?? "Usuario",
    [perfiles],
  );

  const mapaClientes = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);
  const nombreCliente = useCallback(
    (id: string): string => mapaClientes.get(id)?.nombre ?? "Cliente",
    [mapaClientes],
  );

  const pedidosAlcance = useMemo<Pedido[]>(() => {
    if (!user) return [];
    if (user.role === "owner" || user.role === "admin") return pedidos;
    if (user.role === "supervisor") {
      return pedidos.filter((p) => p.supervisor_id === user.id);
    }
    if (user.role === "cobrador") {
      return pedidos.filter((p) => p.cobrador_asignado_id === user.id);
    }
    return pedidos.filter((p) => p.promotor_id === user.id);
  }, [pedidos, user]);

  const pedidosIdsAlcance = useMemo(
    () => new Set(pedidosAlcance.map((p) => p.id)),
    [pedidosAlcance],
  );

  const cobrosAlcance = useMemo<Cobro[]>(() => {
    if (!user) return [];
    if (user.role === "owner" || user.role === "admin") return cobros;
    if (user.role === "supervisor") {
      return cobros.filter(
        (c) => pedidosIdsAlcance.has(c.pedido_id) || c.supervisor_id === user.id,
      );
    }
    if (user.role === "cobrador") {
      return cobros.filter(
        (c) =>
          pedidosIdsAlcance.has(c.pedido_id) ||
          c.cobrador_id === user.id ||
          c.registrado_por === user.id,
      );
    }
    return [];
  }, [cobros, pedidosIdsAlcance, user]);

  const clientesAlcance = useMemo(
    () => filtrarClientes(user?.role ?? "promotor", user?.id ?? "", clientes, pedidosAlcance),
    [user, clientes, pedidosAlcance],
  );

  const pedidosPeriodo = useMemo(
    () =>
      pedidosAlcance.filter(
        (p) => p.fecha_entrega !== null && enRangoFecha(p.fecha_entrega, inicio, fin),
      ),
    [pedidosAlcance, inicio, fin],
  );

  const cobrosPeriodo = useMemo(
    () => cobrosAlcance.filter((c) => enRangoFecha(c.fecha_cobro, inicio, fin)),
    [cobrosAlcance, inicio, fin],
  );

  const bpp = useMemo(
    () =>
      calcularBpp({
        pedidos: pedidosAlcance,
        cobros: cobrosAlcance,
        desde: inicio,
        hasta: fin,
        corte: corteCohorte,
        hoy: HOY,
        config: {
          recargoMoraPct: config.recargoMoraPct,
          ventanaContadoDias: config.ventanaContadoDias,
          plazoCreditoDias: config.plazoCreditoDefault,
          diasMora: config.diasMora,
        },
        dimension,
      }),
    [pedidosAlcance, cobrosAlcance, inicio, fin, corteCohorte, config, dimension],
  );

  const aging = useMemo(
    () =>
      calcularAging({
        pedidos: pedidosAlcance,
        cobros: cobrosAlcance,
        corte: cortePeriodo,
        hoy: HOY,
        config: {
          recargoMoraPct: config.recargoMoraPct,
          ventanaContadoDias: config.ventanaContadoDias,
          plazoCreditoDias: config.plazoCreditoDefault,
          diasMora: config.diasMora,
        },
      }),
    [pedidosAlcance, cobrosAlcance, config, cortePeriodo],
  );

  const nuevosReactivados = useMemo(
    () =>
      calcularNuevosReactivados({
        clientes: clientesAlcance,
        pedidos: pedidosAlcance,
        inicio,
        fin,
      }),
    [clientesAlcance, pedidosAlcance, inicio, fin],
  );

  const metricas = useMemo(() => {
    const ventas = pedidosPeriodo.reduce((s, p) => s + basePedido(p), 0);
    const unidadesDespachadas = pedidosPeriodo.reduce((s, p) => s + p.cantidad, 0);
    const cobranza = cobrosPeriodo.reduce((s, c) => s + c.monto_usd, 0);
    const carteraVencida = aging.total;
    const pedidosPorCliente = new Map<string, number>();
    for (const pedido of pedidosPeriodo) {
      pedidosPorCliente.set(
        pedido.cliente_id,
        (pedidosPorCliente.get(pedido.cliente_id) ?? 0) + 1,
      );
    }
    const clientesActivos = pedidosPorCliente.size;
    const clientesRecurrentes = [...pedidosPorCliente.values()].filter((n) => n > 1).length;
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
  }, [aging, cobrosPeriodo, pedidosPeriodo]);

  const ventaPromotor = useMemo(() => {
    const propios = pedidosAlcance.filter(
      (p) => enRangoFecha(p.fecha_pedido, inicio, fin) && !ESTADOS_TERMINALES.has(p.estado),
    );
    return {
      unidades: propios.reduce((s, p) => s + p.cantidad, 0),
      pedidos: propios.length,
      clientes: new Set(propios.map((p) => p.cliente_id)).size,
    };
  }, [pedidosAlcance, inicio, fin]);

  const actividadUsuario = useMemo(
    () =>
      user
        ? diasActivos({
            pedidos: pedidosAlcance,
            cobros: cobrosAlcance,
            userId: user.id,
            rol: user.role,
            inicio,
            fin,
          })
        : new Set<string>(),
    [user, pedidosAlcance, cobrosAlcance, inicio, fin],
  );

  const misCobrosPeriodo = useMemo(
    () =>
      user
        ? cobrosAlcance.filter(
            (c) => c.registrado_por === user.id && enRangoFecha(c.fecha_cobro, inicio, fin),
          )
        : [],
    [cobrosAlcance, user, inicio, fin],
  );

  const metricasPrevias = useMemo(() => {
    const duracion = Math.max(
      1,
      Math.round((new Date(fin).getTime() - new Date(inicio).getTime()) / 86400000) + 1,
    );
    const inicioPrev = restarDias(inicio, duracion);
    const finPrev = restarDias(inicio, 1);
    const pedidosPrev = pedidosAlcance.filter(
      (p) => p.fecha_entrega !== null && enRangoFecha(p.fecha_entrega, inicioPrev, finPrev),
    );
    const cobrosPrev = cobrosAlcance.filter((c) =>
      enRangoFecha(c.fecha_cobro, inicioPrev, finPrev),
    );
    return {
      ventas: pedidosPrev.reduce((s, p) => s + basePedido(p), 0),
      cobranza: cobrosPrev.reduce((s, c) => s + c.monto_usd, 0),
    };
  }, [pedidosAlcance, cobrosAlcance, inicio, fin]);

  const serieVentas = useMemo(
    () =>
      sumarPorDia(
        dias,
        pedidosPeriodo.map((p) => ({ fecha: p.fecha_entrega ?? "", valor: basePedido(p) })),
      ),
    [dias, pedidosPeriodo],
  );
  const serieCobranza = useMemo(
    () =>
      sumarPorDia(
        dias,
        cobrosPeriodo.map((c) => ({ fecha: c.fecha_cobro, valor: c.monto_usd })),
      ),
    [dias, cobrosPeriodo],
  );

  const ventasPorGrupo = useMemo(() => {
    const clave: "promotor_id" | "supervisor_id" =
      grupoVentas === "promotor" ? "promotor_id" : "supervisor_id";
    const mapa = new Map<string, { usd: number; unidades: number }>();
    for (const p of pedidosPeriodo) {
      const id = p[clave];
      if (!id) continue;
      const actual = mapa.get(id) ?? { usd: 0, unidades: 0 };
      actual.usd += basePedido(p);
      actual.unidades += p.cantidad;
      mapa.set(id, actual);
    }
    return [...mapa.entries()].map(([id, v]) => ({
      label: primerNombre(nombrePerfil(id)),
      usd: v.usd,
      unidades: v.unidades,
    }));
  }, [pedidosPeriodo, nombrePerfil, grupoVentas]);

  const clientesEnRiesgo = useMemo(() => {
    const ultimoPedidoPorCliente = new Map<string, string>();
    for (const p of pedidosAlcance) {
      if (ESTADOS_TERMINALES.has(p.estado)) continue;
      const prev = ultimoPedidoPorCliente.get(p.cliente_id);
      if (!prev || p.fecha_pedido > prev) {
        ultimoPedidoPorCliente.set(p.cliente_id, p.fecha_pedido);
      }
    }
    const lista: { cliente: Cliente; ultimo: string }[] = [];
    for (const cliente of clientesAlcance) {
      if (!cliente.activo) continue;
      const ultimo = ultimoPedidoPorCliente.get(cliente.id);
      if (!ultimo) continue;
      if (diasDesde(ultimo) > 21) lista.push({ cliente, ultimo });
    }
    return lista.sort((a, b) => (a.ultimo < b.ultimo ? -1 : 1));
  }, [clientesAlcance, pedidosAlcance]);

  const pedidosHuerfanos = useMemo(
    () =>
      pedidosAlcance.filter(
        (p) =>
          p.fecha_entrega !== null &&
          p.cobrador_asignado_id === null &&
          soloFecha(p.fecha_vencimiento) < cortePeriodo &&
          saldoPendienteUsd(p) > 0,
      ),
    [pedidosAlcance, cortePeriodo],
  );

  const alertas = useMemo<KpiActionAlert[]>(() => {
    const lista: KpiActionAlert[] = [];
    if (aging.total > 0) {
      lista.push({
        id: "cartera-vencida",
        titulo: "Cartera vencida crítica",
        detalle: `${usd(aging.total)} en ${numero(aging.pedidos)} pedidos vencidos al ${fecha(cortePeriodo)}.`,
        tone: "danger",
        href: "/pedidos?deuda=vencido",
        accion: "Ver pedidos morosos",
      });
    }

    const sinVerificar = cobrosPeriodo.filter((c) => !c.verificado).length;
    if (sinVerificar > 0) {
      lista.push({
        id: "verificar-cobros",
        titulo: "Conciliación pendiente",
        detalle: `${numero(sinVerificar)} ${sinVerificar === 1 ? "cobro espera" : "cobros esperan"} verificación.`,
        tone: "warning",
        href: "/cobros?verificado=no",
        accion: "Verificar pagos",
      });
    }

    if (clientesEnRiesgo.length > 0) {
      const primero = clientesEnRiesgo[0].cliente;
      lista.push({
        id: "clientes-riesgo",
        titulo: "Clientes en riesgo",
        detalle: `${numero(clientesEnRiesgo.length)} ${clientesEnRiesgo.length === 1 ? "cliente lleva" : "clientes llevan"} más de 21 días sin pedidos.`,
        tone: "warning",
        href: `/clientes/${primero.id}`,
        accion: "Contactar cliente",
      });
    }

    if (pedidosHuerfanos.length > 0) {
      const monto = pedidosHuerfanos.reduce((s, p) => s + saldoPendienteUsd(p), 0);
      lista.push({
        id: "deuda-huerfana",
        titulo: "Deuda huérfana",
        detalle: `${usd(monto)} en ${numero(pedidosHuerfanos.length)} ${pedidosHuerfanos.length === 1 ? "pedido" : "pedidos"} sin cobrador asignado.`,
        tone: "warning",
        href:
          pedidosHuerfanos.length === 1
            ? `/pedidos/${pedidosHuerfanos[0].id}`
            : "/pedidos?sinCobrador=1",
        accion: "Asignar cobrador",
      });
    }

    const estancados = pedidosAlcance.filter(
      (p) => p.estado === "captado" && diasDesde(p.fecha_pedido) > 3,
    ).length;
    if (estancados > 0) {
      lista.push({
        id: "pedidos-sin-aprobar",
        titulo: "Pedidos sin aprobar",
        detalle: `${numero(estancados)} captados hace más de 3 días.`,
        tone: "warning",
        href: "/pedidos?estado=captado",
        accion: "Revisar pedidos",
      });
    }
    return lista;
  }, [
    aging,
    clientesEnRiesgo,
    cobrosPeriodo,
    cortePeriodo,
    pedidosHuerfanos,
    pedidosAlcance,
  ]);

  const promotoresMora = useMemo(
    () =>
      calcularMoraPorPromotores({
        pedidos: pedidosAlcance,
        cobros: cobrosAlcance,
        hoy: HOY,
        diasMora: config.diasMora,
      }),
    [pedidosAlcance, cobrosAlcance, config.diasMora],
  );

  const proyeccion7Dias = useMemo(
    () =>
      calcularProyeccionVencimientos7Dias({
        pedidos: pedidosAlcance,
        cobros: cobrosAlcance,
        hoy: HOY,
        clientes,
        zonas,
      }),
    [pedidosAlcance, cobrosAlcance, clientes, zonas],
  );

  const alertasPreventivas = useMemo(
    () =>
      calcularAlertasPreventivas({
        pedidos: pedidosAlcance,
        cobros: cobrosAlcance,
        hoy: HOY,
      }),
    [pedidosAlcance, cobrosAlcance],
  );

  if (!user) return <LoadingScreen />;
  if (cargando) return <LoadingScreen label="Cargando KPIs…" />;

  const esGerencia = user.role === "owner" || user.role === "admin";
  const esPromotor = user.role === "promotor";
  const mostrarBpp = !esPromotor;
  const alertasVisibles = esPromotor
    ? alertas.filter((a) => a.id === "pedidos-sin-aprobar" || a.id === "clientes-riesgo")
    : alertas;
  const etiquetaPeriodo =
    preset === "personalizado"
      ? "Personalizado"
      : (PRESETS.find((p) => p.clave === preset)?.etiqueta ?? "");
  const seriesVentasCobranza: Serie[] = [
    { label: "Ventas", color: "primary", values: serieVentas },
    { label: "Cobranza", color: "success", values: serieCobranza },
  ];
  const datosVentas: BarDato[] = ventasPorGrupo
    .map((v) => ({ label: v.label, value: metricaVentas === "usd" ? v.usd : v.unidades }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const toggleVentas = (
    <Segmented
      ariaLabel="Métrica de ventas"
      value={metricaVentas}
      onChange={setMetricaVentas}
      options={[
        { value: "usd", label: "USD" },
        { value: "unidades", label: "Unidades" },
      ]}
    />
  );

  const toggleGrupoVentas = (
    <Segmented
      ariaLabel="Agrupar ventas por"
      value={grupoVentas}
      onChange={setGrupoVentas}
      options={[
        { value: "promotor", label: "Promotor" },
        { value: "supervisor", label: "Supervisor" },
      ]}
    />
  );

  const modoBppLabel = modoBpp === "base" ? "Sin recargos" : "Con recargos";
  const cobradoBpp = modoBpp === "base" ? bpp.cobradoBase : bpp.cobrado;
  const porCobrarBpp = modoBpp === "base" ? bpp.porCobrarBase : bpp.porCobrar;
  const facturadoCohorte =
    modoBpp === "base" ? bpp.facturadoBase : bpp.facturadoBase + bpp.recargoGenerado;
  const indiceRecaudacion =
    modoBpp === "base" ? bpp.porcentajeCobrado : bpp.porcentajeCobradoTotal;
  const ticketPromedio =
    modoBpp === "base" ? bpp.ticketPromedioBase : bpp.ticketPromedioTotal;
  const bppValor = modoBpp === "base" ? (bpp.bppBase ?? 0) : (bpp.bpp ?? 0);
  const cohorteAbierta = sumarDias(fin, config.plazoCreditoDefault) > HOY;

  const resumenTexto = esPromotor
    ? [
        `Resumen de actividad — ${etiquetaPeriodo} (${fecha(inicio)} – ${fecha(fin)})`,
        "",
        `Unidades vendidas: ${numero(ventaPromotor.unidades)}`,
        `Pedidos captados: ${numero(ventaPromotor.pedidos)}`,
        `Clientes atendidos: ${numero(ventaPromotor.clientes)}`,
        `Clientes nuevos: ${numero(nuevosReactivados.nuevos)}`,
        `Clientes reactivados: ${numero(nuevosReactivados.reactivados)}`,
        `Días con actividad: ${numero(actividadUsuario.size)}`,
        "",
        "Alertas",
        ...(alertasVisibles.length > 0
          ? alertasVisibles.map((a) => `- ${a.titulo}: ${a.detalle}`)
          : ["- Sin alertas"]),
      ].join("\n")
    : [
        `Resumen ejecutivo — ${etiquetaPeriodo} (${fecha(inicio)} – ${fecha(fin)})`,
        "",
        "Actividad confirmada por entrega",
        `Ventas: ${usd(metricas.ventas)}`,
        `Cobranza: ${usd(metricas.cobranza)} · efectividad: ${pct(metricas.efectividadCobranza)}`,
        `Cartera vencida al cierre: ${usd(metricas.carteraVencida)}`,
        `Clientes activos: ${numero(metricas.clientesActivos)} · recompra: ${pct(metricas.tasaRecompra)}`,
        `Clientes nuevos: ${numero(nuevosReactivados.nuevos)}`,
        `Clientes reactivados: ${numero(nuevosReactivados.reactivados)}`,
        `Unidades despachadas: ${numero(metricas.unidadesDespachadas)}`,
        "",
        `Índice de recaudación por cohorte — entregada ${fecha(inicio)} a ${fecha(fin)}, corte ${fecha(bpp.corte)}${cohorteAbierta ? " (parcial)" : ""}`,
        `Cálculo: ${modoBppLabel}`,
        `Índice de recaudación: ${pct(indiceRecaudacion)} · ${numero(bpp.pedidos)} pedidos entregados · ${numero(bpp.clientes)} clientes`,
        `BPP: ${usd(bppValor)} por pedido (cobranza ÷ pedidos) · Ticket promedio: ${usd(ticketPromedio)} (ventas ÷ pedidos) · tasa a tiempo: ${pct(bpp.tasaCobroAlVencer)}`,
        `Cobrado: ${usd(cobradoBpp)} · pendiente: ${usd(porCobrarBpp)} · facturado: ${usd(facturadoCohorte)}`,
        `Facturado base: ${usd(bpp.facturadoBase)} · recuperación posterior: ${usd(bpp.recuperacionPosterior)}`,
        `Recargo generado: ${usd(bpp.recargoGenerado)} · recargo cobrado: ${usd(bpp.recargoCobrado)} · verificado: ${pct(bpp.tasaVerificacion)}`,
        `Sin pagos al vencer: ${numero(bpp.sinAbonoAlVencer)} · sin pagos al corte: ${numero(bpp.sinAbonoAlCorte)} · vencidos: ${numero(bpp.vencidos)} · morosos: ${numero(bpp.morosos)}`,
        "",
        `Cobranza por ${dimension} (${modoBppLabel})`,
        "Responsable | Pedidos | Facturado | Cobrado | Pendiente | % Cumplimiento",
        ...bpp.personas.map((p) => {
          const nombre = p.id === "sin_asignar" ? "Sin asignar" : nombrePerfil(p.id);
          const facturado =
            modoBpp === "base" ? p.facturadoBase : p.facturadoBase + p.recargoGenerado;
          const cobrado = modoBpp === "base" ? p.cobradoBase : p.cobrado;
          const pendiente = modoBpp === "base" ? p.porCobrarBase : p.porCobrar;
          const cumplimiento = facturado > 0 ? Math.round((cobrado / facturado) * 100) : 0;
          return [
            nombre,
            numero(p.pedidos),
            usd(facturado),
            usd(cobrado),
            usd(pendiente),
            `${numero(cumplimiento)}%`,
          ].join(" | ");
        }),
        "",
        `Antigüedad de deudas vencidas al ${fecha(cortePeriodo)}`,
        ...aging.buckets.map((b) => `${b.label}: ${usd(b.monto)} (${numero(b.pedidos)} pedidos)`),
        "",
        "Alertas",
        ...(alertas.length > 0
          ? alertas.map((a) => `- ${a.titulo}: ${a.detalle}`)
          : ["- Sin alertas"]),
      ].join("\n");

  function descargarResumen() {
    const blob = new Blob([resumenTexto], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `resumen-${inicio}_${fin}.txt`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="KPIs"
        subtitle={`${esGerencia ? "Negocio" : "Mi desempeño"} · ${etiquetaPeriodo} (${fecha(inicio)} – ${fecha(fin)})`}
      />

      <div className="flex flex-col gap-3">
        <Segmented
          ariaLabel="Período"
          className="self-start"
          value={preset}
          onChange={setPreset}
          options={[
            ...PRESETS.map((p) => ({ value: p.clave, label: p.etiqueta })),
            { value: "personalizado" as Preset, label: "Rango" },
          ]}
        />

        {preset === "personalizado" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="kpi-desde">
              <Input
                id="kpi-desde"
                type="date"
                value={desde}
                max={hasta}
                onChange={(e) => setDesde(e.target.value)}
              />
            </Field>
            <Field label="Hasta" htmlFor="kpi-hasta">
              <Input
                id="kpi-hasta"
                type="date"
                value={hasta}
                min={desde}
                onChange={(e) => setHasta(e.target.value)}
              />
            </Field>
          </div>
        ) : null}
      </div>

      {esGerencia ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Resumen del negocio</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiSummaryCard
              label="Ventas entregadas"
              value={usd(metricas.ventas)}
              info="Total facturado en dólares de los pedidos entregados con éxito durante el período seleccionado. No incluye pedidos pendientes ni recargos por mora."
              trend={calcularDelta(metricas.ventas, metricasPrevias.ventas)}
              secondary={`${numero(metricas.unidadesDespachadas)} cajas despachadas`}
            />
            <KpiSummaryCard
              label="Cobranza efectiva"
              value={usd(metricas.cobranza)}
              info="Dinero real que ingresó a caja o cuenta bancaria en este período (sin importar la fecha en que se despachó el pedido)."
              secondary={`${pct(metricas.efectividadCobranza)} de cobro sobre la deuda vencida`}
              tone={metricas.efectividadCobranza >= 60 ? "success" : "neutral"}
            />
            <KpiSummaryCard
              label="Cartera vencida"
              value={usd(metricas.carteraVencida)}
              info="Saldo adeudado por clientes cuyo plazo de crédito ya expiró al cierre del período. Incluye el recargo de mora del 16% si ya superó los 15 días de atraso."
              secondary={`${numero(aging.pedidos)} pedidos vencidos al ${fecha(cortePeriodo)}`}
              tone={metricas.carteraVencida > 0 ? "danger" : "success"}
            />
            <KpiSummaryCard
              label="Frecuencia de clientes"
              value={`${numero(metricas.clientesActivos)} activos`}
              info="Clientes que compraron en este período. Recompra = porcentaje que realizó 2 o más pedidos. Reactivados = clientes antiguos que tenían más de 15 días inactivos y volvieron a comprar."
              secondary={`${pct(metricas.tasaRecompra)} recompra · ${numero(nuevosReactivados.reactivados)} reactivados (>15d)`}
              tone={metricas.tasaRecompra >= 30 ? "success" : "neutral"}
            />
          </div>
        </section>
      ) : null}

      {mostrarBpp ? (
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
                value={modoBpp}
                onChange={setModoBpp}
                options={[
                  { value: "base", label: "Sin recargos" },
                  { value: "total", label: "Con recargos" },
                ]}
              />
            </div>
            <p className="text-sm text-muted">
              Cohorte de pedidos entregados del {fecha(inicio)} al {fecha(fin)}. Corte de cobranza:{" "}
              {fecha(bpp.corte)}.
            </p>
            {cohorteAbierta ? (
              <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">
                Cohorte abierta: el corte se calculó hasta hoy ({fecha(HOY)}). Los pagos posteriores no cambian este índice.
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiSummaryCard
                label="BPP (Cobranza/pedido)"
                value={usd(bppValor)}
                size="lg"
                info="Dinero cobrado dividido entre los pedidos entregados. Indica cuánto efectivo real ha recuperado la empresa por cada pedido despachado."
                secondary={`${usd(cobradoBpp)} cobrados en ${numero(bpp.pedidos)} pedidos`}
                tone={bppValor > 0 ? "success" : "neutral"}
              />
              <KpiSummaryCard
                label="Ticket promedio"
                value={usd(ticketPromedio)}
                info="Valor facturado dividido entre los pedidos despachados. Refleja el monto promedio de venta por despacho."
                secondary={`${usd(facturadoCohorte)} facturados en ${numero(bpp.pedidos)} pedidos`}
              />
              <KpiSummaryCard
                label="Índice de recaudación"
                value={pct(indiceRecaudacion)}
                info="Porcentaje del total vendido en este grupo que ya se logró cobrar hasta la fecha de corte. Evalúa la efectividad de cobranza del lote."
                secondary={`${numero(bpp.pedidos)} pedidos · ${numero(bpp.clientes)} clientes · ${modoBppLabel.toLowerCase()}`}
                tone={
                  indiceRecaudacion >= 80
                    ? "success"
                    : indiceRecaudacion >= 50
                      ? "warning"
                      : "danger"
                }
              />
              <KpiSummaryCard
                label="Cobrado al corte"
                value={usd(cobradoBpp)}
                info="Total de dinero recuperado de este lote de pedidos hasta la fecha límite establecida."
                secondary={`Pendiente: ${usd(porCobrarBpp)}`}
                tone={porCobrarBpp > 0 ? "warning" : "success"}
              />
            </div>

            <CohortSummaryBlocks bpp={bpp} modo={modoBpp} />
          </section>

          {esGerencia || user.role === "supervisor" ? (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <h2 className="text-lg font-semibold text-foreground">Cobranza por responsable</h2>
                  <InfoHint
                    texto="Cada fila agrupa los pedidos de la cohorte por cobrador o supervisor asignado. % Cumplimiento = cobrado ÷ facturado × 100. Si aparece «Sin asignar», reasigna esos pedidos para que tengan responsable."
                    label="Cómo leer la cobranza por responsable"
                  />
                </div>
                {esGerencia ? (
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
                  perfiles={perfiles}
                  dimension={dimension}
                  modo={modoBpp}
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
              Saldo vencido al {fecha(cortePeriodo)}, agrupado por tiempo desde el vencimiento.
            </p>
            <AgingDebtChart aging={aging} />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ProyeccionVencimientosCard proyeccion={proyeccion7Dias} />
            <PromotoresMoraCard
              promotores={promotoresMora}
              nombrePerfil={nombrePerfil}
            />
          </section>
        </>
      ) : null}

      {!esGerencia ? (
        <MiDesempenoSection
          rol={user.role}
          modoBpp={modoBpp}
          onChangeModoBpp={setModoBpp}
          modoBppLabel={modoBppLabel}
          indiceRecaudacion={indiceRecaudacion}
          cobradoBpp={cobradoBpp}
          porCobrarBpp={porCobrarBpp}
          bpp={bpp}
          unidadesDespachadas={metricas.unidadesDespachadas}
          cobranzaPeriodo={metricas.cobranza}
          misCobrosPeriodo={misCobrosPeriodo}
          ventaPromotor={ventaPromotor}
          nuevosReactivados={nuevosReactivados}
          diasConActividad={actividadUsuario.size}
        />
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Resumen ejecutivo</h2>
        <ResumenEjecutivoCard
          rol={user.role}
          etiquetaPeriodo={etiquetaPeriodo}
          rangoFechas={{ inicio, fin }}
          diasEvaluados={dias.length}
          metricas={metricas}
          ventaPromotor={ventaPromotor}
          nuevosReactivados={nuevosReactivados}
          mostrarBpp={mostrarBpp}
          modoBppLabel={modoBppLabel}
          bppValor={bppValor}
          indiceRecaudacion={indiceRecaudacion}
          ticketPromedio={ticketPromedio}
          resumenTexto={resumenTexto}
          onDescargar={descargarResumen}
        />
      </section>

      {!esPromotor ? (
        <section className="flex flex-col gap-3">
          <DesgloseCanalesCard cobros={cobrosPeriodo} />
        </section>
      ) : null}

      {!esPromotor && user.role !== "cobrador" ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Evolución</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SeccionGrafico titulo="Ventas entregadas y cobranza por día">
              <LineChart
                labels={etiquetasDias}
                series={seriesVentasCobranza}
                formatValor={usd}
                ariaLabel="Ventas entregadas y cobranza por día"
              />
            </SeccionGrafico>
            {esGerencia ? (
              <SeccionGrafico
                titulo={grupoVentas === "promotor" ? "Ventas por promotor" : "Ventas por supervisor"}
                accion={
                  <div className="flex flex-wrap justify-end gap-1">
                    {toggleGrupoVentas}
                    {toggleVentas}
                  </div>
                }
              >
                {datosVentas.length > 0 ? (
                  <BarChart
                    data={datosVentas}
                    tone="primary"
                    formatValor={metricaVentas === "usd" ? usd : numero}
                    ariaLabel="Ventas entregadas por persona"
                  />
                ) : (
                  <p className="py-6 text-center text-sm text-muted">
                    Sin ventas entregadas en el período.
                  </p>
                )}
              </SeccionGrafico>
            ) : null}
          </div>
        </section>
      ) : null}

      {!esPromotor ? (
        <CarteraVencidaZonaCard
          pedidos={pedidosAlcance}
          clientes={clientesAlcance}
          zonas={zonas}
          municipios={municipios}
          estados={estados}
          cortePeriodo={cortePeriodo}
        />
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Mi actividad</h2>
        {esGerencia ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SeccionGrafico titulo="Ventas despachadas por día (USD)">
              <LineChart
                labels={etiquetasDias}
                series={[{ label: "Ventas despachadas", color: "primary", values: serieVentas }]}
                formatValor={usd}
                ariaLabel="Ventas despachadas por día"
              />
            </SeccionGrafico>
            <SeccionGrafico titulo="Cobranza recaudada por día (USD)">
              <LineChart
                labels={etiquetasDias}
                series={[{ label: "Cobranza total", color: "success", values: serieCobranza }]}
                formatValor={usd}
                ariaLabel="Cobranza recaudada por día"
              />
            </SeccionGrafico>
          </div>
        ) : null}
        {user.role === "supervisor" ? (
          <SeccionGrafico titulo="Cobranza por día">
            <LineChart
              labels={etiquetasDias}
              series={[{ label: "Cobranza", color: "success", values: serieCobranza }]}
              formatValor={usd}
              ariaLabel="Cobranza por día"
            />
          </SeccionGrafico>
        ) : null}
        {user.role === "cobrador" ? (
          <SeccionGrafico titulo="Mis cobros por día">
            <LineChart
              labels={etiquetasDias}
              series={[
                {
                  label: "Mis cobros",
                  color: "success",
                  values: sumarPorDia(
                    dias,
                    misCobrosPeriodo.map((c) => ({ fecha: c.fecha_cobro, valor: c.monto_usd })),
                  ),
                },
              ]}
              formatValor={usd}
              ariaLabel="Mis cobros por día"
            />
          </SeccionGrafico>
        ) : null}
        {user.role === "promotor" ? (
          <SeccionGrafico titulo="Pedidos captados por día">
            <BarChart
              data={etiquetasDias.map((label, i) => ({
                label,
                value:
                  sumarPorDia(
                    dias,
                    pedidosAlcance
                      .filter((p) => enRangoFecha(p.fecha_pedido, inicio, fin))
                      .map((p) => ({ fecha: p.fecha_pedido, valor: 1 })),
                  )[i] ?? 0,
              }))}
              tone="primary"
              formatValor={numero}
              ariaLabel="Pedidos captados por día"
            />
          </SeccionGrafico>
        ) : null}
      </section>

      {!esPromotor && alertasPreventivas.length > 0 ? (
        <section className="flex flex-col gap-3">
          <VencimientosProximosCard
            alertas={alertasPreventivas}
            nombreCliente={nombreCliente}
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
        <ActionableAlerts alertas={alertasVisibles} />
      </section>
    </div>
  );
}

export default function KpisPage() {
  return (
    <RoleGuard roles={["promotor", "supervisor", "cobrador", "admin", "owner"]}>
      <KpisContenido />
    </RoleGuard>
  );
}
