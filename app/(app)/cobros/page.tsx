"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  CheckSquare,
  CreditCard,
  Pencil,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { CobroCard } from "@/components/cobros/cobro-card";
import { CobroForm } from "@/components/cobros/cobro-form";
import { ComprobanteModal } from "@/components/cobros/comprobante-modal";
import { CierreCajaResumen } from "@/components/cobros/cierre-caja-resumen";
import { BarraConciliacionLote } from "@/components/cobros/barra-conciliacion-lote";
import { ModalVerificacionLote } from "@/components/cobros/modal-verificacion-lote";
import type { CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { coincideTelefono, numero, usd } from "@/lib/format";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import { resumirConciliacion } from "@/lib/conciliacion";
import {
  filtrarPedidos,
  puedeEditarCobro,
  puedeRegistrarCobroCliente,
  puedeVerificarCobro,
} from "@/lib/permisos";
import { cobradoPorId } from "@/lib/cobros";
import { esCobrable } from "@/lib/pedidos";
import { useSession } from "@/lib/session/session-provider";
import { saldoPendienteUsd, type Cliente, type Cobro, type Pedido, type Profile } from "@/types";

interface FiltrosCobros {
  desde: string;
  hasta: string;
  banco: string;
  metodo: string;
  referencia: string;
  verificado: "" | "si" | "no";
}

const FILTROS_INICIALES: FiltrosCobros = {
  desde: "",
  hasta: "",
  banco: "",
  metodo: "",
  referencia: "",
  verificado: "",
};

export default function CobrosPage() {
  const { user } = useSession();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cobros, setCobros] = useState<Cobro[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [modal, setModal] = useState(false);
  const [pedidoInicial, setPedidoInicial] = useState<string>("");
  const [cobroEditar, setCobroEditar] = useState<Cobro | null>(null);
  const [cobroComprobante, setCobroComprobante] = useState<Cobro | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaQuery, setBusquedaQuery] = useState("");
  const [, startTransition] = useTransition();
  const [filtros, setFiltros] = useState<FiltrosCobros>(() => {
    if (typeof window === "undefined") return FILTROS_INICIALES;
    const verificado = new URLSearchParams(window.location.search).get("verificado");
    return verificado === "si" || verificado === "no"
      ? { ...FILTROS_INICIALES, verificado }
      : FILTROS_INICIALES;
  });
  const [modalFiltros, setModalFiltros] = useState(false);
  const [cobroEliminar, setCobroEliminar] = useState<Cobro | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());
  const [modalConfirmarLote, setModalConfirmarLote] = useState(false);
  const [procesandoLote, setProcesandoLote] = useState(false);

  useEffect(() => {
    const provider = getDataProvider();
    Promise.all([
      provider.listPedidos(),
      provider.listClientes(),
      provider.listCobros(),
      provider.listProfiles(),
    ]).then(([p, c, co, pr]) => {
      setPedidos(p);
      setClientes(c);
      setCobros(co);
      setProfiles(pr);
    });
  }, []);

  const mapaClientes = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  const nombreCliente = useMemo(() => {
    return (id: string) => mapaClientes.get(id)?.nombre ?? "Cliente";
  }, [mapaClientes]);

  const nombrePerfil = useMemo(() => {
    const mapa = new Map(profiles.map((p) => [p.id, p.name]));
    return (id: string) => mapa.get(id) ?? "—";
  }, [profiles]);

  const pedidosVisibles = useMemo(() => {
    if (!user || !pedidos) return [];
    return filtrarPedidos(user.role, user.id, pedidos);
  }, [user, pedidos]);

  const enCartera = useMemo(
    () => pedidosVisibles.filter((p) => saldoPendienteUsd(p) > 0 && esCobrable(p.estado)),
    [pedidosVisibles],
  );

  const bancosUsados = useMemo(() => {
    const set = new Set<string>();
    cobros.forEach((c) => {
      if (c.banco_emisor) set.add(c.banco_emisor);
    });
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [cobros]);

  const cobrosVisibles = useMemo(() => {
    const ids = new Set(pedidosVisibles.map((p) => p.id));
    const q = busquedaQuery.trim().toLowerCase();
    const f = filtros;
    return cobros
      .filter((c) => ids.has(c.pedido_id))
      .filter((c) => {
        if (q) {
          const coincideRecibo = (c.numero_recibo ?? "").toLowerCase().includes(q);
          const coincideTransaccion = (c.numero_transaccion ?? "").toLowerCase().includes(q);
          const cliente = mapaClientes.get(c.cliente_id);
          const coincideCliente = cliente
            ? cliente.nombre.toLowerCase().includes(q) ||
              coincideTelefono(cliente.telefono, q) ||
              cliente.cedula_numero.includes(q)
            : false;
          if (!coincideRecibo && !coincideTransaccion && !coincideCliente) return false;
        }

        const dia = c.fecha_cobro.slice(0, 10);
        if (f.desde && dia < f.desde) return false;
        if (f.hasta && dia > f.hasta) return false;
        if (f.banco && (c.banco_emisor ?? "") !== f.banco) return false;
        if (f.metodo && c.metodo_pago !== f.metodo) return false;
        if (f.verificado === "si" && !c.verificado) return false;
        if (f.verificado === "no" && c.verificado) return false;
        if (f.referencia) {
          const ref = (c.numero_transaccion ?? "").replace(/\D/g, "");
          const pedida = f.referencia.replace(/\D/g, "");
          if (pedida && !ref.includes(pedida)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1));
  }, [pedidosVisibles, cobros, mapaClientes, busquedaQuery, filtros]);

  const chips = useMemo(() => {
    const lista: { clave: keyof FiltrosCobros; etiqueta: string }[] = [];
    const f = filtros;
    if (f.desde) lista.push({ clave: "desde", etiqueta: `Desde ${f.desde}` });
    if (f.hasta) lista.push({ clave: "hasta", etiqueta: `Hasta ${f.hasta}` });
    if (f.banco) lista.push({ clave: "banco", etiqueta: f.banco });
    if (f.metodo) lista.push({ clave: "metodo", etiqueta: METODO_PAGO_LABELS[f.metodo as keyof typeof METODO_PAGO_LABELS] });
    if (f.referencia) lista.push({ clave: "referencia", etiqueta: `Ref. ${f.referencia}` });
    if (f.verificado)
      lista.push({ clave: "verificado", etiqueta: f.verificado === "si" ? "Verificados" : "Sin verificar" });
    return lista;
  }, [filtros]);

  const resumenConciliacion = useMemo(() => {
    const ids = new Set(pedidosVisibles.map((p) => p.id));
    return resumirConciliacion(cobros.filter((c) => ids.has(c.pedido_id)));
  }, [cobros, pedidosVisibles]);

  const totalSeleccionadoUsd = useMemo(() => {
    if (seleccionados.size === 0) return 0;
    const mapaCobros = new Map(cobros.map((c) => [c.id, c]));
    let suma = 0;
    for (const id of seleccionados) {
      const c = mapaCobros.get(id);
      if (c) suma += c.monto_usd;
    }
    return Math.round(suma * 100) / 100;
  }, [seleccionados, cobros]);

  const hayFiltros = chips.length > 0;

  function setFiltro<K extends keyof FiltrosCobros>(clave: K, valor: FiltrosCobros[K]) {
    setFiltros((prev) => ({ ...prev, [clave]: valor }));
  }

  function quitarChip(clave: keyof FiltrosCobros) {
    setFiltros((prev) => ({ ...prev, [clave]: FILTROS_INICIALES[clave] }));
  }

  if (!user) return <LoadingScreen />;

  if (!puedeRegistrarCobroCliente(user.role)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Cobros" />
        <EmptyState
          icon={Wallet}
          title="No tienes acceso"
          description="Los cobros los registran el supervisor y el cobrador."
        />
      </div>
    );
  }

  if (pedidos === null) return <LoadingScreen label="Cargando cobros…" />;

  async function refrescar() {
    const provider = getDataProvider();
    const [p, co] = await Promise.all([provider.listPedidos(), provider.listCobros()]);
    setPedidos(p);
    setCobros(co);
  }

  function abrir() {
    setPedidoInicial(enCartera[0]?.id ?? "");
    setModal(true);
  }

  const editaCobros = puedeEditarCobro(user.role);
  const verificaCobros = puedeVerificarCobro(user.role);

  function accionesCobro(c: Cobro): CardAction[] {
    if (!editaCobros) return [];
    return [
      {
        key: "editar",
        label: "Editar",
        icon: Pencil,
        ariaLabel: `Editar cobro de ${nombreCliente(c.cliente_id)}`,
        onSelect: () => {
          setModal(false);
          setCobroEditar(c);
        },
      },
      {
        key: "eliminar",
        label: "Eliminar",
        icon: Trash2,
        tone: "danger",
        ariaLabel: `Eliminar cobro de ${nombreCliente(c.cliente_id)}`,
        onSelect: () => setCobroEliminar(c),
      },
    ];
  }

  async function alternarVerificado(c: Cobro) {
    if (!user) return;
    await getDataProvider().verificarCobro(c.id, !c.verificado, user.id);
    void refrescar();
  }

  async function confirmarEliminar() {
    if (!cobroEliminar) return;
    setEliminando(true);
    try {
      await getDataProvider().deleteCobro(cobroEliminar.id);
      setCobroEliminar(null);
      void refrescar();
    } finally {
      setEliminando(false);
    }
  }

  function toggleModoSeleccion() {
    setModoSeleccion((prev) => {
      if (prev) {
        setSeleccionados(new Set());
      }
      return !prev;
    });
  }

  function toggleSeleccionCobro(c: Cobro) {
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(c.id)) {
        next.delete(c.id);
      } else {
        next.add(c.id);
      }
      return next;
    });
  }

  function marcarPendientesVisibles() {
    const pendientes = cobrosVisibles.filter((c) => !c.verificado);
    setSeleccionados(new Set(pendientes.map((c) => c.id)));
  }

  function deseleccionarTodos() {
    setSeleccionados(new Set());
  }

  async function ejecutarVerificacionLote() {
    if (!user || seleccionados.size === 0) return;
    setProcesandoLote(true);
    try {
      await getDataProvider().verificarCobrosLote(
        Array.from(seleccionados),
        true,
        user.id,
      );
      setModalConfirmarLote(false);
      setSeleccionados(new Set());
      setModoSeleccion(false);
      await refrescar();
    } finally {
      setProcesandoLote(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Cobros"
        subtitle="Historial de pagos registrados"
        action={
          <Button size="sm" onClick={() => abrir()} disabled={enCartera.length === 0}>
            <CreditCard className="h-4 w-4" aria-hidden />
            Registrar cobro
          </Button>
        }
      />

      {verificaCobros && resumenConciliacion.totalCobros > 0 ? (
        <CierreCajaResumen
          resumen={resumenConciliacion}
          onFiltrarPendientes={() => setFiltro("verificado", "no")}
        />
      ) : null}

      <section className="flex flex-col gap-3">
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
                aria-label="Buscar cobros"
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
                  onClick={() => quitarChip(c.clave)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
                >
                  {c.etiqueta}
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFiltros(FILTROS_INICIALES)}
                className="inline-flex min-h-9 items-center rounded-full px-2 text-xs font-medium text-primary"
              >
                Limpiar
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-muted">Cobros recientes</h2>
            <span className="text-xs text-muted">
              {numero(cobrosVisibles.length)} {cobrosVisibles.length === 1 ? "cobro" : "cobros"}
            </span>
          </div>

          {verificaCobros && cobrosVisibles.length > 0 ? (
            <div className="flex items-center gap-1.5 ml-auto">
              {modoSeleccion ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={marcarPendientesVisibles}
                  className="min-h-[44px] text-xs font-semibold text-primary hover:bg-primary-soft active:scale-[0.98]"
                >
                  Marcar pendientes
                </Button>
              ) : null}

              <Button
                type="button"
                variant={modoSeleccion ? "primary" : "secondary"}
                size="sm"
                onClick={toggleModoSeleccion}
                className="min-h-[44px] text-xs font-semibold gap-1.5 active:scale-[0.98]"
              >
                {modoSeleccion ? (
                  <>
                    <CheckSquare className="h-4 w-4" aria-hidden />
                    <span>Listo</span>
                  </>
                ) : (
                  <>
                    <Square className="h-4 w-4" aria-hidden />
                    <span>Seleccionar</span>
                  </>
                )}
              </Button>
            </div>
          ) : null}
        </div>
        {cobrosVisibles.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={hayFiltros || busqueda ? "Sin resultados" : "Sin cobros registrados"}
            description={
              hayFiltros || busqueda
                ? "Prueba con otra búsqueda o quita alguno de los filtros."
                : "Los cobros que registres aparecerán aquí."
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {cobrosVisibles.map((c) => (
              <li key={c.id}>
                <CobroCard
                  cobro={c}
                  clienteNombre={nombreCliente(c.cliente_id)}
                  nombrePerfil={nombrePerfil}
                  menuItems={accionesCobro(c)}
                  puedeVerificar={verificaCobros}
                  modoSeleccion={modoSeleccion}
                  seleccionado={seleccionados.has(c.id)}
                  onToggleSeleccion={toggleSeleccionCobro}
                  onAlternarVerificado={(cobro) => void alternarVerificado(cobro)}
                  onVerComprobante={(cobro) => setCobroComprobante(cobro)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={modal} titulo="Registrar cobro" onClose={() => setModal(false)}>
        <CobroForm
          pedidos={enCartera}
          pedidoIdInicial={pedidoInicial}
          nombreCliente={nombreCliente}
          onGuardado={() => {
            setModal(false);
            void refrescar();
          }}
        />
      </Modal>

      <Modal open={Boolean(cobroEditar)} titulo="Editar cobro" onClose={() => setCobroEditar(null)}>
        {cobroEditar ? (
          <CobroForm
            pedidos={pedidos ?? []}
            cobroInicial={cobroEditar}
            nombreCliente={nombreCliente}
            onGuardado={() => {
              setCobroEditar(null);
              void refrescar();
            }}
            onCancelar={() => setCobroEditar(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={modalFiltros}
        titulo="Filtros de cobros"
        onClose={() => setModalFiltros(false)}
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="fc-desde">
              <Input
                id="fc-desde"
                type="date"
                value={filtros.desde}
                onChange={(e) => setFiltro("desde", e.target.value)}
              />
            </Field>
            <Field label="Hasta" htmlFor="fc-hasta">
              <Input
                id="fc-hasta"
                type="date"
                value={filtros.hasta}
                onChange={(e) => setFiltro("hasta", e.target.value)}
              />
            </Field>
          </div>

          <Field label="Banco emisor" htmlFor="fc-banco">
            <Select id="fc-banco" value={filtros.banco} onChange={(e) => setFiltro("banco", e.target.value)}>
              <option value="">Todos los bancos</option>
              {bancosUsados.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Método de pago" htmlFor="fc-metodo">
            <Select id="fc-metodo" value={filtros.metodo} onChange={(e) => setFiltro("metodo", e.target.value)}>
              <option value="">Todos los métodos</option>
              {Object.entries(METODO_PAGO_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Referencia" htmlFor="fc-referencia">
              <Input
                id="fc-referencia"
                inputMode="numeric"
                value={filtros.referencia}
                onChange={(e) => setFiltro("referencia", e.target.value)}
                placeholder="Nro. transacción"
              />
            </Field>
            <Field label="Verificación" htmlFor="fc-verificado">
              <Select
                id="fc-verificado"
                value={filtros.verificado}
                onChange={(e) => setFiltro("verificado", e.target.value as FiltrosCobros["verificado"])}
              >
                <option value="">Todas</option>
                <option value="si">Verificados</option>
                <option value="no">Sin verificar</option>
              </Select>
            </Field>
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setFiltros(FILTROS_INICIALES)}
              disabled={!hayFiltros}
            >
              Limpiar filtros
            </Button>
            <Button className="flex-[2]" onClick={() => setModalFiltros(false)}>
              Ver {numero(cobrosVisibles.length)} cobros
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(cobroEliminar)}
        titulo="Eliminar cobro"
        onClose={() => setCobroEliminar(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el cobro de{" "}
            <span className="font-semibold">{nombreCliente(cobroEliminar?.cliente_id ?? "")}</span> por{" "}
            <span className="font-semibold">{usd(cobroEliminar?.monto_usd ?? 0)}</span>. El saldo del
            pedido se recalculará.
          </p>
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setCobroEliminar(null)}
              disabled={eliminando}
            >
              Cancelar
            </Button>
            <Button variant="danger" className="flex-1" onClick={() => void confirmarEliminar()} disabled={eliminando}>
              {eliminando ? <Spinner className="h-5 w-5" /> : null}
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>

      <ComprobanteModal
        isOpen={Boolean(cobroComprobante)}
        onClose={() => setCobroComprobante(null)}
        cobro={cobroComprobante}
        cliente={cobroComprobante ? mapaClientes.get(cobroComprobante.cliente_id) : null}
        pedido={
          cobroComprobante && pedidos
            ? pedidos.find((p) => p.id === cobroComprobante.pedido_id)
            : null
        }
        cobradorNombre={
          cobroComprobante ? nombrePerfil(cobradoPorId(cobroComprobante)) : undefined
        }
      />

      {verificaCobros ? (
        <>
          <BarraConciliacionLote
            cantidadSeleccionada={seleccionados.size}
            totalSeleccionadoUsd={totalSeleccionadoUsd}
            procesando={procesandoLote}
            onVerificar={() => setModalConfirmarLote(true)}
            onDeseleccionar={deseleccionarTodos}
          />

          <ModalVerificacionLote
            open={modalConfirmarLote}
            cantidad={seleccionados.size}
            totalUsd={totalSeleccionadoUsd}
            procesando={procesandoLote}
            onConfirmar={() => void ejecutarVerificacionLote()}
            onClose={() => setModalConfirmarLote(false)}
          />
        </>
      ) : null}
    </div>
  );
}
