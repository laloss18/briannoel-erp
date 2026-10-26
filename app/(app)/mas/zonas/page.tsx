"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Edit2,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { numero } from "@/lib/format";
import { useSession } from "@/lib/session/session-provider";
import type { Cliente, Estado, Municipio, Zona } from "@/types";

export default function GestionZonasPage() {
  const router = useRouter();
  const { user } = useSession();

  const [zonas, setZonas] = useState<Zona[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [estados, setEstados] = useState<Estado[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);

  // Filtros de búsqueda
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");

  // Modal Crear / Editar
  const [modalAbierto, setModalAbierto] = useState(false);
  const [zonaEnEdicion, setZonaEnEdicion] = useState<Zona | null>(null);
  const [formNombre, setFormNombre] = useState("");
  const [formEstadoId, setFormEstadoId] = useState("");
  const [formMunicipioId, setFormMunicipioId] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  // Modal Advertencia / Eliminar
  const [zonaAEliminar, setZonaAEliminar] = useState<Zona | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const puedeGestionar =
    user?.role === "owner" || user?.role === "admin" || user?.role === "supervisor";

  async function cargarDatos() {
    const provider = getDataProvider();
    const [z, m, e, c] = await Promise.all([
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listClientes(),
    ]);
    setZonas(z);
    setMunicipios(m);
    setEstados(e);
    setClientes(c);
    setCargando(false);
  }

  useEffect(() => {
    let activo = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listClientes(),
    ]).then(([z, m, e, c]) => {
      if (!activo) return;
      setZonas(z);
      setMunicipios(m);
      setEstados(e);
      setClientes(c);
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  const mapaMunicipios = useMemo(
    () => new Map(municipios.map((m) => [m.id, m])),
    [municipios],
  );
  const mapaEstados = useMemo(
    () => new Map(estados.map((e) => [e.id, e])),
    [estados],
  );

  // Conteo de clientes por zona
  const clientesPorZona = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const c of clientes) {
      if (c.deleted_at === null && c.zona_id) {
        mapa.set(c.zona_id, (mapa.get(c.zona_id) ?? 0) + 1);
      }
    }
    return mapa;
  }, [clientes]);

  // Lista ordenada alfabéticamente (A-Z)
  const zonasOrdenadas = useMemo(() => {
    return [...zonas].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
  }, [zonas]);

  // Filtrado dinámico
  const zonasFiltradas = useMemo(() => {
    return zonasOrdenadas.filter((z) => {
      if (estadoFiltro) {
        if (!z.municipio_id) return false;
        const m = mapaMunicipios.get(z.municipio_id);
        if (!m || m.estado_id !== estadoFiltro) return false;
      }
      if (busqueda.trim()) {
        const q = busqueda.trim().toLowerCase();
        const coincideNombre = z.nombre.toLowerCase().includes(q);
        const m = z.municipio_id ? mapaMunicipios.get(z.municipio_id) : null;
        const coincideMun = m ? m.nombre.toLowerCase().includes(q) : false;
        if (!coincideNombre && !coincideMun) return false;
      }
      return true;
    });
  }, [zonasOrdenadas, estadoFiltro, busqueda, mapaMunicipios]);

  // Municipios filtrados según el estado seleccionado en el modal de formulario
  const municipiosParaForm = useMemo(() => {
    if (!formEstadoId) return municipios;
    return municipios.filter((m) => m.estado_id === formEstadoId);
  }, [municipios, formEstadoId]);

  function abrirCrear() {
    setZonaEnEdicion(null);
    setFormNombre("");
    const primerEstado = estados[0]?.id ?? "";
    setFormEstadoId(primerEstado);
    const primerMun = municipios.find((m) => m.estado_id === primerEstado)?.id ?? "";
    setFormMunicipioId(primerMun);
    setErrorForm(null);
    setModalAbierto(true);
  }

  function abrirEditar(zona: Zona) {
    setZonaEnEdicion(zona);
    setFormNombre(zona.nombre);
    const m = zona.municipio_id ? mapaMunicipios.get(zona.municipio_id) : null;
    const estId = m ? m.estado_id : estados[0]?.id ?? "";
    setFormEstadoId(estId);
    setFormMunicipioId(zona.municipio_id ?? "");
    setErrorForm(null);
    setModalAbierto(true);
  }

  async function guardarZona(e: React.FormEvent) {
    e.preventDefault();
    if (!formNombre.trim()) {
      setErrorForm("El nombre de la zona es obligatorio.");
      return;
    }

    setGuardando(true);
    setErrorForm(null);
    try {
      const provider = getDataProvider();
      if (zonaEnEdicion) {
        // Actualizar zona existente (corrección de nombre o reasignación)
        await provider.updateZona(zonaEnEdicion.id, {
          nombre: formNombre.trim(),
          municipio_id: formMunicipioId || null,
        });
      } else {
        // Crear nueva zona
        await provider.createZona({
          nombre: formNombre.trim(),
          municipio_id: formMunicipioId || null,
        });
      }
      await cargarDatos();
      setModalAbierto(false);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : "Error al guardar la zona.");
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarEliminar() {
    if (!zonaAEliminar) return;
    setEliminando(true);
    try {
      const provider = getDataProvider();
      await provider.deleteZona(zonaAEliminar.id);
      await cargarDatos();
      setZonaAEliminar(null);
    } finally {
      setEliminando(false);
    }
  }

  if (!user || cargando) return <LoadingScreen label="Cargando zonas..." />;

  if (!puedeGestionar) {
    return (
      <div className="flex flex-col gap-4 p-4 text-center">
        <EmptyState
          icon={AlertTriangle}
          title="Acceso restringido"
          description="Solo dueños, administradores o supervisores pueden gestionar las zonas comerciales."
          action={
            <Button onClick={() => router.push("/clientes")}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Volver a Clientes
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestión de Zonas"
        subtitle={`${numero(zonas.length)} zonas registradas · Organizadas alfabéticamente`}
        action={
          <Button size="sm" onClick={abrirCrear}>
            <Plus className="h-4 w-4" aria-hidden />
            Nueva Zona
          </Button>
        }
      />

      {/* Barra de Filtros y Búsqueda */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre de zona o municipio..."
            className="pl-9 text-xs"
            aria-label="Buscar zonas"
          />
        </div>
        <div>
          <Select
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value)}
            className="text-xs"
            aria-label="Filtrar por estado geográfico"
          >
            <option value="">Todos los estados</option>
            {estados.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Lista de Zonas */}
      {zonasFiltradas.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={busqueda || estadoFiltro ? "Sin resultados" : "No hay zonas registradas"}
          description={
            busqueda || estadoFiltro
              ? "Prueba cambiando el término de búsqueda o el estado seleccionado."
              : "Registra la primera zona para asignar clientes en ruta."
          }
          action={
            !busqueda && !estadoFiltro ? (
              <Button onClick={abrirCrear}>
                <Plus className="h-4 w-4" aria-hidden />
                Registrar primera zona
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {zonasFiltradas.map((z) => {
            const mun = z.municipio_id ? mapaMunicipios.get(z.municipio_id) : null;
            const est = mun?.estado_id ? mapaEstados.get(mun.estado_id) : null;
            const cantClientes = clientesPorZona.get(z.id) ?? 0;

            return (
              <li key={z.id}>
                <Card className="flex items-center justify-between p-3.5 sm:p-4 gap-3 hover:border-primary/40 transition-all">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary mt-0.5">
                      <MapPin className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="truncate text-base font-bold text-foreground">
                        {z.nombre}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted mt-0.5">
                        <span>{mun ? mun.nombre : "Sin municipio"}</span>
                        <span>·</span>
                        <span className="font-medium text-subtle">{est ? est.nombre : "Sin estado"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted mt-1.5">
                        <Users className="h-3.5 w-3.5 text-muted" aria-hidden />
                        <span>
                          {cantClientes === 0
                            ? "Sin clientes asignados"
                            : `${numero(cantClientes)} ${cantClientes === 1 ? "cliente" : "clientes"}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Acciones con icono + texto visible para claridad en campo */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => abrirEditar(z)}
                      aria-label={`Editar zona ${z.nombre}`}
                      title="Editar nombre o municipio"
                      className="min-h-[44px] px-3 text-xs font-semibold"
                    >
                      <Edit2 className="h-3.5 w-3.5 text-primary" aria-hidden />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setZonaAEliminar(z)}
                      aria-label={`Eliminar zona ${z.nombre}`}
                      title="Eliminar zona"
                      className="min-h-[44px] px-3 text-xs font-semibold text-danger hover:bg-danger-soft"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden />
                      Eliminar
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Crear / Editar Zona */}
      <Modal
        open={modalAbierto}
        titulo={zonaEnEdicion ? "Corregir / Editar Zona" : "Nueva Zona"}
        onClose={() => !guardando && setModalAbierto(false)}
      >
        <form onSubmit={guardarZona} className="flex flex-col gap-4">
          <p className="text-xs text-muted">
            {zonaEnEdicion
              ? "Corrige cualquier error ortográfico en el nombre o reasigna el municipio si fue guardada incorrectamente."
              : "Registra una nueva zona territorial para la venta en ruta."}
          </p>

          <Field label="Nombre de la zona" htmlFor="form-zona-nombre" error={errorForm ?? undefined}>
            <Input
              id="form-zona-nombre"
              value={formNombre}
              onChange={(e) => setFormNombre(e.target.value)}
              placeholder="Ej: Petare Centro, La Hoyada, Sabana Grande"
              required
              autoFocus
            />
          </Field>

          <Field label="Estado geográfico" htmlFor="form-zona-estado">
            <Select
              id="form-zona-estado"
              value={formEstadoId}
              onChange={(e) => {
                const nuevoEst = e.target.value;
                setFormEstadoId(nuevoEst);
                const primerM = municipios.find((m) => m.estado_id === nuevoEst)?.id ?? "";
                setFormMunicipioId(primerM);
              }}
            >
              {estados.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Municipio" htmlFor="form-zona-municipio">
            <Select
              id="form-zona-municipio"
              value={formMunicipioId}
              onChange={(e) => setFormMunicipioId(e.target.value)}
            >
              <option value="">Selecciona un municipio...</option>
              {municipiosParaForm.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </Select>
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalAbierto(false)}
              disabled={guardando}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={guardando}>
              {guardando ? "Guardando..." : zonaEnEdicion ? "Guardar cambios" : "Crear zona"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirmación de Eliminación */}
      {zonaAEliminar ? (
        <Modal
          open={Boolean(zonaAEliminar)}
          titulo="Eliminar Zona"
          onClose={() => !eliminando && setZonaAEliminar(null)}
        >
          <div className="flex flex-col gap-4">
            {(clientesPorZona.get(zonaAEliminar.id) ?? 0) > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-danger-soft p-4 text-xs text-danger">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertTriangle className="h-5 w-5" aria-hidden />
                  Zona en uso activo
                </div>
                <p>
                  La zona <strong>&ldquo;{zonaAEliminar.nombre}&rdquo;</strong> tiene actualmente{" "}
                  <strong>{clientesPorZona.get(zonaAEliminar.id)} clientes</strong> asociados.
                </p>
                <p>
                  Para proteger la integridad de los datos de cobranza y ruta, reasigna primero
                  esos clientes a otra zona antes de eliminarla. Si solo deseas corregir el nombre,
                  utiliza la opción de edición.
                </p>
                <div className="flex justify-end pt-2">
                  <Button variant="secondary" onClick={() => setZonaAEliminar(null)}>
                    Entendido
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-sm">
                <p>
                  ¿Estás seguro de que deseas eliminar la zona{" "}
                  <strong>&ldquo;{zonaAEliminar.nombre}&rdquo;</strong>?
                </p>
                <p className="text-xs text-muted">
                  Esta zona no tiene clientes asociados actualmente. Esta acción es segura.
                </p>
                <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
                  <Button
                    variant="secondary"
                    onClick={() => setZonaAEliminar(null)}
                    disabled={eliminando}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    onClick={confirmarEliminar}
                    disabled={eliminando}
                  >
                    {eliminando ? "Eliminando..." : "Eliminar zona"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
