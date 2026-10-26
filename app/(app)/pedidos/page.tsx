"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { CobroForm } from "@/components/cobros/cobro-form";
import { PedidoCard } from "@/components/pedidos/pedido-card";
import { PedidosFiltrosModal } from "@/components/pedidos/pedidos-filtros-modal";
import type { CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import { getDataProvider } from "@/lib/data";
import { coincideTelefono, numero } from "@/lib/format";
import {
  DEUDA_ESTADO_LABELS,
  ESTADO_PEDIDO_LABELS,
  TIPO_VENTA_LABELS,
} from "@/lib/labels";
import { idCorto } from "@/lib/pedidos";
import {
  puedeCrearPedido,
  puedeEntregarPedido,
  puedeEvaluarPedido,
  puedeEliminarPedido,
  puedeRegistrarCobroCliente,
  puedeVerMontos,
  filtrarPedidos,
} from "@/lib/permisos";
import { useSession } from "@/lib/session/session-provider";
import type {
  Cliente,
  DeudaEstado,
  Estado,
  EstadoPedido,
  Municipio,
  Pedido,
  Profile,
  TipoVenta,
  Zona,
} from "@/types";

import {
  FILTROS_PEDIDOS_INICIALES as FILTROS_INICIALES,
  PRESETS_PEDIDOS,
  aplicarPresetPedidos,
  determinarPresetActivo,
  type FiltrosPedidos,
} from "@/lib/pedidos-filtros";

export default function PedidosPage() {
  const { user } = useSession();
  const router = useRouter();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaQuery, setBusquedaQuery] = useState("");
  const [, startTransition] = useTransition();
  const [filtros, setFiltros] = useState<FiltrosPedidos>(() => {
    if (typeof window === "undefined") return FILTROS_INICIALES;
    const params = new URLSearchParams(window.location.search);
    const deuda = params.get("deuda");
    const estado = params.get("estado");
    return {
      ...FILTROS_INICIALES,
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
  const presetActivo = determinarPresetActivo(filtros);
  const [modalFiltros, setModalFiltros] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [pedidoCobro, setPedidoCobro] = useState<Pedido | null>(null);
  const [pedidoEliminar, setPedidoEliminar] = useState<Pedido | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  const cargar = useCallback(() => {
    const provider = getDataProvider();
    return Promise.all([
      provider.listPedidos(),
      provider.listClientes(),
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listProfiles(),
    ]).then(([p, c, z, m, e, pr]) => {
      setPedidos(p);
      setClientes(c);
      setZonas(z);
      setMunicipios(m);
      setEstados(e);
      setProfiles(pr);
    });
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const nombreCliente = useMemo(() => {
    const mapa = new Map(clientes.map((c) => [c.id, c.nombre]));
    return (id: string) => mapa.get(id) ?? "Cliente";
  }, [clientes]);

  const mapaClientes = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);
  const mapaZonas = useMemo(() => new Map(zonas.map((z) => [z.id, z])), [zonas]);
  const mapaMunicipios = useMemo(() => new Map(municipios.map((m) => [m.id, m])), [municipios]);

  const zonasFiltradasPorEstado = useMemo(() => {
    if (!filtros.estadoCli) return zonas;
    return zonas.filter((z) => {
      if (!z.municipio_id) return false;
      return mapaMunicipios.get(z.municipio_id)?.estado_id === filtros.estadoCli;
    });
  }, [zonas, filtros.estadoCli, mapaMunicipios]);

  const estadoDeCliente = useMemo(() => {
    return (clienteId: string): string | null => {
      const cliente = mapaClientes.get(clienteId);
      if (!cliente?.zona_id) return null;
      const municipioId = mapaZonas.get(cliente.zona_id)?.municipio_id ?? null;
      if (!municipioId) return null;
      return mapaMunicipios.get(municipioId)?.estado_id ?? null;
    };
  }, [mapaClientes, mapaZonas, mapaMunicipios]);

  const resultados = useMemo(() => {
    if (!user || !pedidos) return [];
    const permitidos = filtrarPedidos(user.role, user.id, pedidos).filter(
      (p) => p.deleted_at === null,
    );
    const q = busquedaQuery.trim().toLowerCase();

    return permitidos
      .filter((p) => {
        const f = filtros;
        if (f.estado !== "todos" && p.estado !== f.estado) return false;
        if (f.tipoVenta && p.tipo_venta !== f.tipoVenta) return false;
        if (f.deuda && p.deuda_estado !== f.deuda) return false;
        if (f.sinCobrador && p.cobrador_asignado_id !== null) return false;
        if (f.estadoCli && estadoDeCliente(p.cliente_id) !== f.estadoCli) return false;

        if (f.entregaDesde || f.entregaHasta) {
          if (!p.fecha_entrega) return false;
          const fechaEntrega = p.fecha_entrega.slice(0, 10);
          if (f.entregaDesde && fechaEntrega < f.entregaDesde) return false;
          if (f.entregaHasta && fechaEntrega > f.entregaHasta) return false;
        }

        const fechaVenc = p.fecha_vencimiento.slice(0, 10);
        if (f.vencDesde && fechaVenc < f.vencDesde) return false;
        if (f.vencHasta && fechaVenc > f.vencHasta) return false;

        // Multi-select Promotores
        if (f.promotoresIds.length > 0 && !f.promotoresIds.includes(p.promotor_id)) {
          return false;
        }

        // Multi-select Supervisores
        if (f.supervisoresIds.length > 0) {
          if (!p.supervisor_id || !f.supervisoresIds.includes(p.supervisor_id)) {
            return false;
          }
        }

        const cliente = mapaClientes.get(p.cliente_id);
        if (cliente) {
          // Multi-select Zonas
          if (f.zonasIds.length > 0) {
            if (!cliente.zona_id || !f.zonasIds.includes(cliente.zona_id)) return false;
          }
          if (/\d/.test(f.telefono) && !coincideTelefono(cliente.telefono, f.telefono)) return false;
          if (f.documento && !cliente.cedula_numero.includes(f.documento.trim())) return false;
        }

        if (q) {
          const coincideNombre = nombreCliente(p.cliente_id).toLowerCase().includes(q);
          const coincideTel = cliente ? coincideTelefono(cliente.telefono, q) : false;
          const coincideDoc = cliente ? cliente.cedula_numero.includes(q) : false;
          if (!coincideNombre && !coincideTel && !coincideDoc) return false;
        }
        return true;
      })
      .sort((a, b) => (a.fecha_pedido < b.fecha_pedido ? 1 : -1));
  }, [user, pedidos, filtros, busquedaQuery, nombreCliente, mapaClientes, estadoDeCliente]);

  const totalCajas = useMemo(
    () => resultados.reduce((acc, p) => acc + p.cantidad, 0),
    [resultados]
  );

  const toggleFiltroArray = (campo: "zonasIds" | "promotoresIds" | "supervisoresIds", id: string) => {
    setFiltros((prev) => {
      const existe = prev[campo].includes(id);
      const nuevaLista = existe ? prev[campo].filter((item) => item !== id) : [...prev[campo], id];
      return { ...prev, [campo]: nuevaLista };
    });
  };

  const chips = useMemo(() => {
    const lista: { clave: string; etiqueta: string; onRemove: () => void }[] = [];
    const f = filtros;
    if (f.estado !== "todos")
      lista.push({
        clave: "estado",
        etiqueta: ESTADO_PEDIDO_LABELS[f.estado],
        onRemove: () => setFiltro("estado", "todos"),
      });
    if (f.tipoVenta)
      lista.push({
        clave: "tipoVenta",
        etiqueta: TIPO_VENTA_LABELS[f.tipoVenta],
        onRemove: () => setFiltro("tipoVenta", ""),
      });
    if (f.deuda)
      lista.push({
        clave: "deuda",
        etiqueta: `Deuda: ${DEUDA_ESTADO_LABELS[f.deuda]}`,
        onRemove: () => setFiltro("deuda", ""),
      });
    if (f.sinCobrador)
      lista.push({
        clave: "sinCobrador",
        etiqueta: "Sin cobrador",
        onRemove: () => setFiltro("sinCobrador", false),
      });
    if (f.estadoCli)
      lista.push({
        clave: "estadoCli",
        etiqueta: `Estado: ${estados.find((e) => e.id === f.estadoCli)?.nombre ?? ""}`,
        onRemove: () => setFiltros((prev) => ({ ...prev, estadoCli: "", zonasIds: [] })),
      });
    if (f.zonasIds.length > 0) {
      f.zonasIds.forEach((zid) => {
        const z = zonas.find((item) => item.id === zid);
        lista.push({
          clave: `zona-${zid}`,
          etiqueta: z ? `Zona: ${z.nombre}` : "Zona",
          onRemove: () => toggleFiltroArray("zonasIds", zid),
        });
      });
    }
    if (f.promotoresIds.length > 0) {
      f.promotoresIds.forEach((pid) => {
        const p = profiles.find((item) => item.id === pid);
        lista.push({
          clave: `promotor-${pid}`,
          etiqueta: p ? `Promotor: ${p.name}` : "Promotor",
          onRemove: () => toggleFiltroArray("promotoresIds", pid),
        });
      });
    }
    if (f.supervisoresIds.length > 0) {
      f.supervisoresIds.forEach((sid) => {
        const s = profiles.find((item) => item.id === sid);
        lista.push({
          clave: `supervisor-${sid}`,
          etiqueta: s ? `Supervisor: ${s.name}` : "Supervisor",
          onRemove: () => toggleFiltroArray("supervisoresIds", sid),
        });
      });
    }
    if (f.entregaDesde)
      lista.push({
        clave: "entregaDesde",
        etiqueta: `Entrega desde ${f.entregaDesde}`,
        onRemove: () => setFiltro("entregaDesde", ""),
      });
    if (f.entregaHasta)
      lista.push({
        clave: "entregaHasta",
        etiqueta: `Entrega hasta ${f.entregaHasta}`,
        onRemove: () => setFiltro("entregaHasta", ""),
      });
    if (f.vencDesde)
      lista.push({
        clave: "vencDesde",
        etiqueta: `Vence desde ${f.vencDesde}`,
        onRemove: () => setFiltro("vencDesde", ""),
      });
    if (f.vencHasta)
      lista.push({
        clave: "vencHasta",
        etiqueta: `Vence hasta ${f.vencHasta}`,
        onRemove: () => setFiltro("vencHasta", ""),
      });
    if (f.telefono)
      lista.push({
        clave: "telefono",
        etiqueta: `Tel: ${f.telefono}`,
        onRemove: () => setFiltro("telefono", ""),
      });
    if (f.documento)
      lista.push({
        clave: "documento",
        etiqueta: `Cédula: ${f.documento}`,
        onRemove: () => setFiltro("documento", ""),
      });
    return lista;
  }, [filtros, profiles, zonas, estados]);

  const hayFiltros = chips.length > 0;

  if (!user) return <LoadingScreen />;
  if (pedidos === null) return <LoadingScreen label="Cargando pedidos…" />;

  const verMontos = puedeVerMontos(user.role);
  const puedeCrear = puedeCrearPedido(user.role);
  const puedeEliminar = puedeEliminarPedido(user.role);
  const promotores = profiles.filter((p) => p.role === "promotor");
  const supervisores = profiles.filter((p) => p.role === "supervisor");

  function menuPedido(pedido: Pedido): CardAction[] {
    if (!puedeEliminar) return [];
    return [
      {
        key: "eliminar",
        label: "Eliminar",
        icon: Trash2,
        tone: "danger",
        ariaLabel: `Eliminar pedido ${idCorto(pedido.id)}`,
        onSelect: () => {
          setErrorEliminar(null);
          setPedidoEliminar(pedido);
        },
      },
    ];
  }

  async function confirmarEliminar() {
    if (!pedidoEliminar) return;
    setEliminando(true);
    setErrorEliminar(null);
    try {
      await getDataProvider().deletePedido(pedidoEliminar.id);
      setPedidoEliminar(null);
      await cargar();
    } catch (e) {
      setErrorEliminar(e instanceof Error ? e.message : "No se pudo eliminar el pedido.");
    } finally {
      setEliminando(false);
    }
  }

  function setFiltro<K extends keyof FiltrosPedidos>(clave: K, valor: FiltrosPedidos[K]) {
    setFiltros((prev) => ({ ...prev, [clave]: valor }));
  }

  async function cambiarEstado(pedido: Pedido, nuevo: Pedido["estado"]) {
    setProcesando(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: pedido.id,
        estado: nuevo,
        cambiado_por: user!.id,
        supervisor_id: user!.role === "supervisor" ? user!.id : pedido.supervisor_id,
      });
      await cargar();
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Pedidos"
        subtitle={`${numero(resultados.length)} pedidos · ${numero(totalCajas)} cajas`}
        action={
          puedeCrear ? (
            <Button size="sm" onClick={() => router.push("/pedidos/nuevo")}>
              <Plus className="h-4 w-4" aria-hidden />
              Nuevo
            </Button>
          ) : null
        }
      />

      {/* Presets rápidos de ruta */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
        {PRESETS_PEDIDOS.map((preset) => {
          const activo = presetActivo === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setFiltros((prev) => aplicarPresetPedidos(preset.id, prev))}
              className={cn(
                "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                activo
                  ? "bg-primary text-primary-foreground shadow-xs font-bold"
                  : "bg-surface text-muted border border-border/80 hover:border-primary/50 hover:text-foreground",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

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
              placeholder="Cliente, cédula o teléfono"
              className="pl-9"
              aria-label="Buscar pedidos"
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
              className="inline-flex min-h-9 items-center rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-muted"
            >
              Limpiar todo
            </button>
          </div>
        ) : null}
      </div>

      {pedidos === null ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="flex h-36 items-center justify-center p-4">
              <Spinner />
            </Card>
          ))}
        </div>
      ) : resultados.length === 0 ? (
        <EmptyState
          icon={Package}
          title={busqueda || hayFiltros ? "Sin resultados" : "No hay pedidos todavía"}
          description={
            busqueda || hayFiltros
              ? "Prueba con otra búsqueda o quita alguno de los filtros."
              : "Registra el primer pedido de uno de tus clientes."
          }
          action={
            !busqueda && !hayFiltros && puedeCrear ? (
              <Button onClick={() => router.push("/pedidos/nuevo")}>
                <Plus className="h-4 w-4" aria-hidden />
                Nuevo pedido
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full">
          {resultados.map((pedido) => {
            const cliente = mapaClientes.get(pedido.cliente_id);
            return (
              <li key={pedido.id}>
                <PedidoCard
                  pedido={pedido}
                  clienteNombre={nombreCliente(pedido.cliente_id)}
                  clienteTelefono={cliente?.telefono}
                  clienteLatitud={cliente?.latitud}
                  clienteLongitud={cliente?.longitud}
                  verMontos={verMontos}
                  procesando={procesando}
                  menuItems={menuPedido(pedido)}
                  onAprobar={
                    puedeEvaluarPedido(user.role) && !procesando
                      ? (p) => cambiarEstado(p, "evaluado")
                      : undefined
                  }
                  onEntregar={
                    puedeEntregarPedido(user.role) && !procesando
                      ? (p) => cambiarEstado(p, "entregado")
                      : undefined
                  }
                  onCobrar={
                    puedeRegistrarCobroCliente(user.role)
                      ? (p) => setPedidoCobro(p)
                      : undefined
                  }
                />
              </li>
            );
          })}
        </ul>
      )}

      <PedidosFiltrosModal
        open={modalFiltros}
        onClose={() => setModalFiltros(false)}
        filtros={filtros}
        onFiltrosChange={setFiltros}
        estados={estados}
        zonasFiltradasPorEstado={zonasFiltradasPorEstado}
        promotores={promotores}
        supervisores={supervisores}
        totalResultados={resultados.length}
        hayFiltros={hayFiltros}
        onLimpiarFiltros={() => setFiltros(FILTROS_INICIALES)}
      />

      <Modal
        open={pedidoCobro !== null}
        titulo="Registrar cobro"
        onClose={() => setPedidoCobro(null)}
      >
        {pedidoCobro ? (
          <CobroForm
            pedidos={[pedidoCobro]}
            pedidoIdInicial={pedidoCobro.id}
            nombreCliente={nombreCliente}
            onGuardado={() => {
              setPedidoCobro(null);
              void cargar();
            }}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(pedidoEliminar)}
        titulo="Eliminar pedido"
        onClose={() => setPedidoEliminar(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el pedido{" "}
            <span className="font-semibold">{idCorto(pedidoEliminar?.id ?? "")}</span> de{" "}
            <span className="font-semibold">
              {pedidoEliminar ? nombreCliente(pedidoEliminar.cliente_id) : ""}
            </span>
            . Esta acción no se puede deshacer.
          </p>
          {errorEliminar ? (
            <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{errorEliminar}</p>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setPedidoEliminar(null)}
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
