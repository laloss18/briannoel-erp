"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, MessageCircle, Phone, Plus, Search, SlidersHorizontal, Trash2, Users, X } from "lucide-react";
import { ClienteCard } from "@/components/clientes/cliente-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { cn } from "@/lib/cn";
import { getDataProvider } from "@/lib/data";
import { coincideTelefono, numero } from "@/lib/format";
import {
  filtrarClientes,
  puedeCapturarCliente,
  puedeEliminarCliente,
  puedeVerMontos,
} from "@/lib/permisos";
import type { CardAction } from "@/components/ui/action-menu";
import { useSession } from "@/lib/session/session-provider";
import { resumenCliente } from "@/lib/clientes";
import { DEUDA_ESTADO_LABELS } from "@/lib/labels";
import { calcularScore } from "@/lib/score";
import type { Cliente, DeudaEstado, Estado, Municipio, Pedido, Zona } from "@/types";

type Filtro = "todos" | "activos" | "inactivos";

const FILTROS: { id: Filtro; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "activos", label: "Activos" },
  { id: "inactivos", label: "Inactivos" },
];

type FiltroScore = "" | "alto" | "medio" | "bajo";
type FiltroNuevos = "" | "nuevos" | "conPedidos";

export type OrdenClientes =
  | "nombre_asc"
  | "nombre_desc"
  | "recientes"
  | "antiguos"
  | "score_desc"
  | "credito_desc";

interface FiltrosClientes {
  estadoGeoId: string;
  zonasIds: string[];
  deuda: DeudaEstado | "";
  score: FiltroScore;
  nuevos: FiltroNuevos;
  desde: string;
  hasta: string;
  orden: OrdenClientes;
}

const FILTROS_INICIALES: FiltrosClientes = {
  estadoGeoId: "",
  zonasIds: [],
  deuda: "",
  score: "",
  nuevos: "",
  desde: "",
  hasta: "",
  orden: "nombre_asc",
};

const DEUDAS: DeudaEstado[] = ["pendiente", "pagando", "vencido", "pagado"];

function clasificarScore(score: number): FiltroScore {
  if (score >= 70) return "alto";
  if (score >= 40) return "medio";
  return "bajo";
}

const SCORE_LABELS: Record<Exclude<FiltroScore, "">, string> = {
  alto: "Score alto (70-100)",
  medio: "Score medio (40-69)",
  bajo: "Score bajo (0-39)",
};

const NUEVOS_LABELS: Record<Exclude<FiltroNuevos, "">, string> = {
  nuevos: "Sin pedidos",
  conPedidos: "Con pedidos",
};


export default function ClientesPage() {
  const { user } = useSession();
  const router = useRouter();
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaQuery, setBusquedaQuery] = useState("");
  const [, startTransition] = useTransition();
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [modalFiltros, setModalFiltros] = useState(false);
  const [filtros, setFiltros] = useState<FiltrosClientes>(FILTROS_INICIALES);
  const [clienteEliminar, setClienteEliminar] = useState<Cliente | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  async function refrescar() {
    const provider = getDataProvider();
    const [c, p, z, e, m] = await Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listZonas(),
      provider.listEstados(),
      provider.listMunicipios(),
    ]);
    setClientes(c);
    setPedidos(p);
    setZonas(z);
    setEstados(e);
    setMunicipios(m);
  }

  async function confirmarEliminar() {
    if (!clienteEliminar) return;
    setEliminando(true);
    setErrorEliminar(null);
    try {
      await getDataProvider().deleteCliente(clienteEliminar.id);
      setClienteEliminar(null);
      await refrescar();
    } catch (e) {
      setErrorEliminar(e instanceof Error ? e.message : "No se pudo eliminar el cliente.");
    } finally {
      setEliminando(false);
    }
  }

  useEffect(() => {
    let activo = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listClientes(),
      provider.listPedidos(),
      provider.listZonas(),
      provider.listEstados(),
      provider.listMunicipios(),
    ]).then(([c, p, z, e, m]) => {
      if (!activo) return;
      setClientes(c);
      setPedidos(p);
      setZonas(z);
      setEstados(e);
      setMunicipios(m);
    });
    return () => {
      activo = false;
    };
  }, []);

  // Pre-agrupar pedidos por cliente en una pasada: O(P)
  const pedidosPorCliente = useMemo(() => {
    const mapa = new Map<string, Pedido[]>();
    for (const p of pedidos) {
      if (p.deleted_at === null) {
        const arr = mapa.get(p.cliente_id);
        if (arr) arr.push(p);
        else mapa.set(p.cliente_id, [p]);
      }
    }
    return mapa;
  }, [pedidos]);

  // Pre-calcular resúmenes de cliente para acceso O(1): O(C)
  const resumenesPorCliente = useMemo(() => {
    const mapa = new Map<string, ReturnType<typeof resumenCliente>>();
    if (!clientes) return mapa;
    for (const c of clientes) {
      const propios = pedidosPorCliente.get(c.id) ?? [];
      mapa.set(c.id, resumenCliente(c.id, propios));
    }
    return mapa;
  }, [clientes, pedidosPorCliente]);

  // Pre-calcular score de cliente para acceso O(1): O(C)
  const scoresPorCliente = useMemo(() => {
    const mapa = new Map<string, number>();
    if (!clientes) return mapa;
    for (const c of clientes) {
      const propios = pedidosPorCliente.get(c.id) ?? [];
      mapa.set(c.id, calcularScore(c.id, propios));
    }
    return mapa;
  }, [clientes, pedidosPorCliente]);

  // Mapa de municipios, estados y zonas
  const mapaZonas = useMemo(() => new Map(zonas.map((z) => [z.id, z])), [zonas]);
  const mapaMunicipios = useMemo(() => new Map(municipios.map((m) => [m.id, m])), [municipios]);
  const mapaEstados = useMemo(() => new Map(estados.map((e) => [e.id, e])), [estados]);

  // Zonas filtradas dinámicamente según el estado seleccionado (o todas si no hay selección)
  const zonasFiltradasPorEstado = useMemo(() => {
    if (!filtros.estadoGeoId) return zonas;
    return zonas.filter((z) => {
      if (!z.municipio_id) return false;
      const m = mapaMunicipios.get(z.municipio_id);
      return m && m.estado_id === filtros.estadoGeoId;
    });
  }, [zonas, filtros.estadoGeoId, mapaMunicipios]);

  const resultados = useMemo(() => {
    if (!user || !clientes) return [];
    const permitidos = filtrarClientes(user.role, user.id, clientes, pedidos).filter(
      (c) => c.deleted_at === null,
    );
    const porEstado = permitidos.filter((c) =>
      filtro === "todos" ? true : filtro === "activos" ? c.activo : !c.activo,
    );
    const porAvanzados = porEstado.filter((c) => {
      // Filtro por Estado Geográfico
      if (filtros.estadoGeoId) {
        if (!c.zona_id) return false;
        const z = mapaZonas.get(c.zona_id);
        if (!z || !z.municipio_id) return false;
        const m = mapaMunicipios.get(z.municipio_id);
        if (!m || m.estado_id !== filtros.estadoGeoId) return false;
      }
      // Filtro por Múltiples Zonas
      if (filtros.zonasIds.length > 0) {
        if (!c.zona_id || !filtros.zonasIds.includes(c.zona_id)) return false;
      }
      const res = resumenesPorCliente.get(c.id);
      if (filtros.deuda && res?.deudaEstado !== filtros.deuda) return false;
      if (filtros.score) {
        const sc = scoresPorCliente.get(c.id) ?? 50;
        if (clasificarScore(sc) !== filtros.score) return false;
      }
      if (filtros.nuevos === "nuevos" && (res?.pedidos ?? 0) > 0) return false;
      if (filtros.nuevos === "conPedidos" && (res?.pedidos ?? 0) === 0) return false;
      const creado = c.created_at.slice(0, 10);
      if (filtros.desde && creado < filtros.desde) return false;
      if (filtros.hasta && creado > filtros.hasta) return false;
      return true;
    });

    const q = busquedaQuery.trim().toLowerCase();
    const filtrados = !q
      ? porAvanzados
      : porAvanzados.filter((c) => {
          const zona = c.zona_id ? (mapaZonas.get(c.zona_id)?.nombre ?? "") : "";
          const doc = `${c.cedula_tipo}${c.cedula_numero}`.toLowerCase();
          return (
            c.nombre.toLowerCase().includes(q) ||
            c.direccion.toLowerCase().includes(q) ||
            coincideTelefono(c.telefono, q) ||
            c.cedula_numero.includes(q) ||
            doc.includes(q) ||
            zona.toLowerCase().includes(q)
          );
        });

    // Ordenamiento según filtros.orden
    return [...filtrados].sort((a, b) => {
      switch (filtros.orden) {
        case "nombre_asc":
          return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
        case "nombre_desc":
          return b.nombre.localeCompare(a.nombre, "es", { sensitivity: "base" });
        case "recientes":
          return b.created_at.localeCompare(a.created_at);
        case "antiguos":
          return a.created_at.localeCompare(b.created_at);
        case "score_desc": {
          const scA = scoresPorCliente.get(a.id) ?? 50;
          const scB = scoresPorCliente.get(b.id) ?? 50;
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
    clientes,
    pedidos,
    filtro,
    filtros,
    busquedaQuery,
    resumenesPorCliente,
    scoresPorCliente,
    mapaZonas,
    mapaMunicipios,
  ]);

  const zonasDisponibles = useMemo(() => {
    const lista = clientes ?? [];
    const ids = new Set(
      lista.filter((c) => c.deleted_at === null && c.zona_id).map((c) => c.zona_id as string),
    );
    return zonasFiltradasPorEstado.filter((z) => ids.has(z.id));
  }, [clientes, zonasFiltradasPorEstado]);

  if (!user) return <LoadingScreen />;
  if (clientes === null) return <LoadingScreen label="Cargando clientes…" />;

  const verMontos = puedeVerMontos(user.role);
  const puedeCapturar = puedeCapturarCliente(user.role);
  const puedeEliminar = puedeEliminarCliente(user.role);
  const puedeGestionarZonas = user.role === "owner" || user.role === "admin" || user.role === "supervisor";

  function setFiltroAvanzado<K extends keyof FiltrosClientes>(clave: K, valor: FiltrosClientes[K]) {
    setFiltros((prev) => ({ ...prev, [clave]: valor }));
  }

  function toggleZona(zonaId: string) {
    setFiltros((prev) => {
      const existe = prev.zonasIds.includes(zonaId);
      const nuevaLista = existe
        ? prev.zonasIds.filter((id) => id !== zonaId)
        : [...prev.zonasIds, zonaId];
      return { ...prev, zonasIds: nuevaLista };
    });
  }

  const chips: { clave: keyof FiltrosClientes | `zona-${string}`; etiqueta: string; onRemove: () => void }[] = [];
  if (filtros.estadoGeoId) {
    const est = mapaEstados.get(filtros.estadoGeoId);
    chips.push({
      clave: "estadoGeoId",
      etiqueta: est ? `Estado: ${est.nombre}` : "Estado",
      onRemove: () => setFiltros((prev) => ({ ...prev, estadoGeoId: "", zonasIds: [] })),
    });
  }
  if (filtros.zonasIds.length > 0) {
    filtros.zonasIds.forEach((zid) => {
      const z = mapaZonas.get(zid);
      chips.push({
        clave: `zona-${zid}`,
        etiqueta: z ? `Zona: ${z.nombre}` : "Zona",
        onRemove: () => toggleZona(zid),
      });
    });
  }
  if (filtros.deuda) {
    chips.push({
      clave: "deuda",
      etiqueta: `Deuda: ${DEUDA_ESTADO_LABELS[filtros.deuda]}`,
      onRemove: () => setFiltroAvanzado("deuda", ""),
    });
  }
  if (filtros.score) {
    chips.push({
      clave: "score",
      etiqueta: SCORE_LABELS[filtros.score],
      onRemove: () => setFiltroAvanzado("score", ""),
    });
  }
  if (filtros.nuevos) {
    chips.push({
      clave: "nuevos",
      etiqueta: NUEVOS_LABELS[filtros.nuevos],
      onRemove: () => setFiltroAvanzado("nuevos", ""),
    });
  }
  if (filtros.desde) {
    chips.push({
      clave: "desde",
      etiqueta: `Desde ${filtros.desde}`,
      onRemove: () => setFiltroAvanzado("desde", ""),
    });
  }
  if (filtros.hasta) {
    chips.push({
      clave: "hasta",
      etiqueta: `Hasta ${filtros.hasta}`,
      onRemove: () => setFiltroAvanzado("hasta", ""),
    });
  }
  const hayFiltros = chips.length > 0;

  function menuCliente(cliente: Cliente): CardAction[] {
    const items: CardAction[] = [];

    if (cliente.telefono) {
      const telLimpio = cliente.telefono.replace(/\D/g, "");
      const waNumero = telLimpio.startsWith("0")
        ? `58${telLimpio.slice(1)}`
        : telLimpio.startsWith("58")
          ? telLimpio
          : `58${telLimpio}`;

      items.push({
        key: "llamar",
        label: "Llamar al cliente",
        description: cliente.telefono,
        icon: Phone,
        ariaLabel: `Llamar a ${cliente.nombre}`,
        onSelect: () => {
          window.open(`tel:${cliente.telefono}`, "_self");
        },
      });

      items.push({
        key: "whatsapp",
        label: "Enviar WhatsApp",
        description: "Abrir conversación en chat",
        icon: MessageCircle,
        ariaLabel: `Escribir por WhatsApp a ${cliente.nombre}`,
        onSelect: () => {
          window.open(`https://wa.me/${waNumero}`, "_blank", "noopener,noreferrer");
        },
      });
    }

    if (puedeEliminar) {
      items.push({
        key: "eliminar",
        label: "Eliminar cliente",
        description: "Remover cliente de la cartera",
        icon: Trash2,
        tone: "danger",
        ariaLabel: `Eliminar cliente ${cliente.nombre}`,
        onSelect: () => {
          setErrorEliminar(null);
          setClienteEliminar(cliente);
        },
      });
    }

    return items;
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Clientes"
        subtitle={`${numero(resultados.length)} en tu cartera`}
        action={
          <div className="flex items-center gap-2">
            {puedeGestionarZonas ? (
              <Button variant="secondary" size="sm" onClick={() => router.push("/mas/zonas")}>
                <MapPin className="h-4 w-4" aria-hidden />
                Zonas
              </Button>
            ) : null}
            {puedeCapturar ? (
              <Button size="sm" onClick={() => router.push("/clientes/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Capturar
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              value={busqueda}
              onChange={(e) => {
                const val = e.target.value;
                setBusqueda(val);
                startTransition(() => {
                  setBusquedaQuery(val);
                });
              }}
              placeholder="Buscar por nombre, cédula o teléfono"
              className="pl-9"
              aria-label="Buscar clientes"
            />
          </div>
          <Button
            variant={hayFiltros ? "primary" : "secondary"}
            onClick={() => setModalFiltros(true)}
            className="shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            Filtros
            {hayFiltros ? (
              <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-surface">
                {chips.length}
              </span>
            ) : null}
          </Button>
        </div>

        {hayFiltros ? (
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <button
                key={c.clave}
                type="button"
                onClick={c.onRemove}
                aria-label={`Quitar filtro ${c.etiqueta}`}
                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary cursor-pointer hover:bg-primary-soft/80"
              >
                {c.etiqueta}
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFiltros(FILTROS_INICIALES)}
              className="inline-flex min-h-9 items-center rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-muted cursor-pointer hover:bg-surface-muted/80"
            >
              Limpiar todo
            </button>
          </div>
        ) : null}

        <div className="flex gap-2">
          {FILTROS.map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={filtro === f.id ? "primary" : "secondary"}
              onClick={() => setFiltro(f.id)}
              className={cn("flex-1")}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {resultados.length === 0 ? (
        <EmptyState
          icon={Users}
          title={busqueda || hayFiltros ? "Sin resultados" : "No hay clientes capturados aún"}
          description={
            busqueda || hayFiltros
              ? "Prueba con otra búsqueda o quita alguno de los filtros."
              : "Captura el primer cliente para empezar tu cartera."
          }
          action={
            !busqueda && !hayFiltros && puedeCapturar ? (
              <Button onClick={() => router.push("/clientes/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Capturar cliente
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {resultados.map((cliente) => (
            <li key={cliente.id}>
              <ClienteCard
                cliente={cliente}
                pedidos={pedidosPorCliente.get(cliente.id) ?? []}
                resumen={resumenesPorCliente.get(cliente.id)}
                score={scoresPorCliente.get(cliente.id)}
                zona={cliente.zona_id ? (mapaZonas.get(cliente.zona_id) ?? null) : null}
                verMontos={verMontos}
                menuItems={menuCliente(cliente)}
              />
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={modalFiltros}
        titulo="Filtros y orden de clientes"
        onClose={() => setModalFiltros(false)}
      >
        <div className="flex flex-col gap-4">
          {/* Orden de clientes */}
          <Field label="Ordenar lista por" htmlFor="f-orden">
            <Select
              id="f-orden"
              value={filtros.orden}
              onChange={(e) => setFiltroAvanzado("orden", e.target.value as OrdenClientes)}
            >
              <option value="nombre_asc">Alfabético: A → Z</option>
              <option value="nombre_desc">Alfabético: Z → A</option>
              <option value="recientes">Más recientes primero</option>
              <option value="antiguos">Más antiguos primero</option>
              <option value="score_desc">Mayor score crediticio</option>
              <option value="credito_desc">Mayor límite de crédito</option>
            </Select>
          </Field>

          {/* Filtro por Estado Geográfico */}
          <Field label="Estado geográfico" htmlFor="f-estado-geo">
            <Select
              id="f-estado-geo"
              value={filtros.estadoGeoId}
              onChange={(e) => {
                const val = e.target.value;
                setFiltros((prev) => ({
                  ...prev,
                  estadoGeoId: val,
                  zonasIds: [], // Reiniciar zonas al cambiar de estado
                }));
              }}
            >
              <option value="">Todos los estados</option>
              {estados.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </Select>
          </Field>

          {/* Selección Múltiple de Zonas con Selector Escalable */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted">
              Zonas {filtros.estadoGeoId ? "(del estado seleccionado)" : ""}
            </label>
            <ZoneMultiSelect
              zonas={zonasDisponibles}
              selectedIds={filtros.zonasIds}
              onChange={(ids) => setFiltros((prev) => ({ ...prev, zonasIds: ids }))}
              placeholder="Buscar zona por nombre..."
            />
          </div>

          <Field label="Estado de deuda" htmlFor="f-deuda">
            <Select
              id="f-deuda"
              value={filtros.deuda}
              onChange={(e) => setFiltroAvanzado("deuda", e.target.value as DeudaEstado | "")}
            >
              <option value="">Todos</option>
              {DEUDAS.map((d) => (
                <option key={d} value={d}>
                  {DEUDA_ESTADO_LABELS[d]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Score crediticio" htmlFor="f-score">
            <Select
              id="f-score"
              value={filtros.score}
              onChange={(e) => setFiltroAvanzado("score", e.target.value as FiltroScore)}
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
              value={filtros.nuevos}
              onChange={(e) => setFiltroAvanzado("nuevos", e.target.value as FiltroNuevos)}
            >
              <option value="">Todos</option>
              <option value="nuevos">{NUEVOS_LABELS.nuevos}</option>
              <option value="conPedidos">{NUEVOS_LABELS.conPedidos}</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Capturado desde" htmlFor="f-desde">
              <Input
                id="f-desde"
                type="date"
                value={filtros.desde}
                onChange={(e) => setFiltroAvanzado("desde", e.target.value)}
              />
            </Field>
            <Field label="Capturado hasta" htmlFor="f-hasta">
              <Input
                id="f-hasta"
                type="date"
                value={filtros.hasta}
                onChange={(e) => setFiltroAvanzado("hasta", e.target.value)}
              />
            </Field>
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setFiltros(FILTROS_INICIALES)}
              disabled={!hayFiltros && filtros.orden === "nombre_asc"}
            >
              Restablecer
            </Button>
            <Button className="flex-[2]" onClick={() => setModalFiltros(false)}>
              Ver {numero(resultados.length)} clientes
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(clienteEliminar)}
        titulo="Eliminar cliente"
        onClose={() => setClienteEliminar(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar a{" "}
            <span className="font-semibold">{clienteEliminar?.nombre}</span>. Esta acción no se puede
            deshacer.
          </p>
          {errorEliminar ? (
            <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{errorEliminar}</p>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setClienteEliminar(null)}
              disabled={eliminando}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={eliminando}
              onClick={() => void confirmarEliminar()}
            >
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
