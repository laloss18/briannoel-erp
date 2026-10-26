"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Package,
  PackageOpen,
  Pencil,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { CardMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IdChip } from "@/components/ui/id-chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { getDataProvider } from "@/lib/data";
import {
  TIPO_MOVIMIENTO_STOCK_LABELS,
  TIPO_MOVIMIENTO_STOCK_TONE,
} from "@/lib/labels";
import { puedeGestionarStock } from "@/lib/permisos";
import { movimientosDe, stockActual } from "@/lib/stock";
import { fecha } from "@/lib/format";
import { useSession } from "@/lib/session/session-provider";
import { PRODUCTO, type Profile, type StockVehiculo } from "@/types";

export default function StockPage() {
  const { user } = useSession();
  const [movimientos, setMovimientos] = useState<StockVehiculo[] | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [seleccionado, setSeleccionado] = useState<string>("");
  const [modal, setModal] = useState(false);
  const [tipo, setTipo] = useState<"carga" | "descarga" | "ajuste" | "transferencia">("carga");
  const [cantidad, setCantidad] = useState("");
  const [notas, setNotas] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<StockVehiculo | null>(null);
  const [editCantidad, setEditCantidad] = useState("");
  const [editNotas, setEditNotas] = useState("");
  const [eliminando, setEliminando] = useState<StockVehiculo | null>(null);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    const provider = getDataProvider();
    Promise.all([provider.listStock(), provider.listProfiles()]).then(([s, p]) => {
      setMovimientos(s);
      setProfiles(p);
    });
  }, []);

  const supervisors = useMemo(
    () => profiles.filter((p) => p.role === "supervisor"),
    [profiles],
  );

  const supervisorId =
    user?.role === "supervisor" ? user.id : seleccionado || supervisors[0]?.id || "";

  if (!user) return <LoadingScreen />;

  if (!puedeGestionarStock(user.role)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Stock del vehículo" />
        <EmptyState
          icon={PackageOpen}
          title="No tienes acceso"
          description="El stock del vehículo lo gestiona el supervisor."
        />
      </div>
    );
  }

  if (movimientos === null) return <LoadingScreen label="Cargando stock…" />;

  const actual = supervisorId ? stockActual(movimientos, supervisorId) : 0;
  const lista = supervisorId ? movimientosDe(movimientos, supervisorId) : [];
  const destinos = supervisors.filter((s) => s.id !== supervisorId);
  const nombreOrigen =
    user.role === "supervisor"
      ? user.name
      : supervisors.find((s) => s.id === supervisorId)?.name ?? "";

  async function refrescar() {
    const s = await getDataProvider().listStock();
    setMovimientos(s);
  }

  async function registrar() {
    const valor = Number(cantidad);
    if (!Number.isFinite(valor) || valor === 0) {
      setError("Ingresa una cantidad distinta de cero.");
      return;
    }
    if (!supervisorId) {
      setError("Selecciona un supervisor.");
      return;
    }
    const provider = getDataProvider();

    if (tipo === "transferencia") {
      const n = Math.abs(valor);
      if (!destinoId) {
        setError("Selecciona el supervisor destino.");
        return;
      }
      if (destinoId === supervisorId) {
        setError("Elige un supervisor distinto al actual.");
        return;
      }
      if (!notas.trim()) {
        setError("Escribe el motivo de la transferencia.");
        return;
      }
      if (n > actual) {
        setError(`Solo hay ${actual} unidades disponibles para transferir.`);
        return;
      }
      const nombreDestino = supervisors.find((s) => s.id === destinoId)?.name ?? "";
      await provider.createStockMovimiento({
        supervisor_id: supervisorId,
        tipo_movimiento: "transferencia",
        cantidad: -n,
        notas: `Transferido a ${nombreDestino}: ${notas.trim()}`,
      });
      await provider.createStockMovimiento({
        supervisor_id: destinoId,
        tipo_movimiento: "transferencia",
        cantidad: n,
        notas: `Transferido desde ${nombreOrigen}: ${notas.trim()}`,
      });
      setModal(false);
      setCantidad("");
      setNotas("");
      setDestinoId("");
      setError(null);
      await refrescar();
      return;
    }

    const firmada =
      tipo === "carga" ? Math.abs(valor) : tipo === "descarga" ? -Math.abs(valor) : valor;
    await provider.createStockMovimiento({
      supervisor_id: supervisorId,
      tipo_movimiento: tipo,
      cantidad: firmada,
      notas: notas.trim() || null,
    });
    setModal(false);
    setCantidad("");
    setNotas("");
    setError(null);
    await refrescar();
  }

  async function guardarEdicion() {
    if (!editando) return;
    const valor = Number(editCantidad);
    if (!Number.isFinite(valor) || valor === 0) {
      setError("Ingresa una cantidad distinta de cero.");
      return;
    }
    setProcesando(true);
    try {
      await getDataProvider().updateStockMovimiento(editando.id, {
        cantidad: valor,
        notas: editNotas.trim() || null,
      });
      setEditando(null);
      setError(null);
      await refrescar();
    } finally {
      setProcesando(false);
    }
  }

  async function confirmarEliminacion() {
    if (!eliminando) return;
    setProcesando(true);
    try {
      await getDataProvider().deleteStockMovimiento(eliminando.id);
      setEliminando(null);
      await refrescar();
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Stock del vehículo" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          {user.role !== "supervisor" && (
            <Field label="Supervisor" htmlFor="supervisor">
              <Select
                id="supervisor"
                value={supervisorId}
                onChange={(e) => setSeleccionado(e.target.value)}
              >
                {supervisors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {/* Tarjeta Hero de inventario disponible */}
          <Card className="flex flex-col gap-3 p-5 sm:p-6 bg-surface border border-border/80 shadow-card rounded-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Package className="h-4 w-4 text-primary" aria-hidden />
                {PRODUCTO}
              </span>
              {actual >= 50 ? (
                <Badge tone="success" size="sm">
                  Stock disponible
                </Badge>
              ) : actual > 0 ? (
                <Badge tone="warning" size="sm">
                  Stock bajo (&lt;50)
                </Badge>
              ) : (
                <Badge tone="danger" size="sm">
                  Sin stock
                </Badge>
              )}
            </div>

            <div className="flex items-baseline gap-2.5 my-1">
              <span className="text-5xl sm:text-6xl font-black font-mono tabular-nums tracking-tight text-foreground">
                {actual}
              </span>
              <span className="text-base sm:text-lg font-bold text-muted">cajas</span>
            </div>

            <p className="text-xs text-muted border-t border-border/50 pt-2.5">
              Stock actual disponible en el vehículo para entrega inmediata en ruta
            </p>
          </Card>

          {/* Operaciones de stock: Cuadrícula 2x2 táctil con min-h-12 (48px) */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setTipo("carga");
                setError(null);
                setModal(true);
              }}
              className="min-h-12 text-xs font-bold gap-2"
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden />
              Cargar stock
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setTipo("descarga");
                setError(null);
                setModal(true);
              }}
              className="min-h-12 text-xs font-bold gap-2"
            >
              <ArrowUpFromLine className="h-4 w-4" aria-hidden />
              Descargar
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setTipo("transferencia");
                setError(null);
                setModal(true);
              }}
              className="min-h-12 text-xs font-bold gap-2"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden />
              Transferir
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setTipo("ajuste");
                setError(null);
                setModal(true);
              }}
              className="min-h-12 text-xs font-bold gap-2"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Ajuste manual
            </Button>
          </div>
        </div>

        <section className="flex flex-col gap-3 lg:col-span-7">
          <h2 className="text-base font-bold text-foreground">Movimientos ({lista.length})</h2>
          {lista.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="Sin movimientos"
              description="Registra una carga para comenzar a llevar el stock."
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {lista.map((m) => (
                <li key={m.id}>
                  <Card className="flex flex-col gap-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span
                          className={`text-xl font-extrabold font-mono tabular-nums ${
                            m.cantidad >= 0 ? "text-success" : "text-danger"
                          }`}
                        >
                          {m.cantidad >= 0 ? "+" : ""}
                          {m.cantidad}
                        </span>
                        <span className="text-xs font-semibold text-muted">cajas</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={TIPO_MOVIMIENTO_STOCK_TONE[m.tipo_movimiento]}>
                          {TIPO_MOVIMIENTO_STOCK_LABELS[m.tipo_movimiento]}
                        </Badge>
                        <CardMenu
                          items={[
                            {
                              key: "editar",
                              label: "Editar",
                              icon: Pencil,
                              ariaLabel: `Editar movimiento del ${fecha(m.created_at)}`,
                              onSelect: () => {
                                setEditando(m);
                                setEditCantidad(String(m.cantidad));
                                setEditNotas(m.notas ?? "");
                                setError(null);
                              },
                            },
                            {
                              key: "eliminar",
                              label: "Eliminar",
                              icon: Trash2,
                              tone: "danger",
                              ariaLabel: `Eliminar movimiento del ${fecha(m.created_at)}`,
                              onSelect: () => setEliminando(m),
                            },
                          ]}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span>{fecha(m.created_at)}</span>
                      {m.notas ? (
                        <>
                          <span>·</span>
                          <span className="truncate">{m.notas}</span>
                        </>
                      ) : null}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        titulo={
          tipo === "carga"
            ? "Registrar carga"
            : tipo === "descarga"
              ? "Registrar descarga"
              : tipo === "transferencia"
                ? "Transferir unidades"
                : "Registrar ajuste"
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label={
              tipo === "carga"
                ? "Unidades a cargar"
                : tipo === "descarga"
                  ? "Unidades a descargar (se restan)"
                  : tipo === "transferencia"
                    ? "Unidades a transferir"
                    : "Unidades (usa − para restar)"
            }
            htmlFor="cantidad"
          >
            <Input
              id="cantidad"
              type="number"
              inputMode="numeric"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder="0"
            />
          </Field>

          {tipo === "transferencia" ? (
            destinos.length === 0 ? (
              <p className="rounded-xl bg-warning-soft p-3 text-sm font-medium text-warning">
                No hay otro supervisor disponible para recibir la transferencia.
              </p>
            ) : (
              <Field
                label="Supervisor destino"
                htmlFor="destino"
                hint="Recibe las unidades en su vehículo."
              >
                <Select
                  id="destino"
                  value={destinoId}
                  onChange={(e) => setDestinoId(e.target.value)}
                >
                  <option value="">Selecciona el destino</option>
                  {destinos.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )
          ) : null}

          <Field
            label={tipo === "transferencia" ? "Notas" : "Notas (opcional)"}
            htmlFor="notas"
            required={tipo === "transferencia"}
            hint={
              tipo === "transferencia"
                ? "Escribe el motivo de la transferencia. Es obligatorio."
                : "Observaciones del movimiento."
            }
          >
            <Input
              id="notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder={
                tipo === "transferencia" ? "Ej: Préstamo para la ruta de Valencia" : "Observaciones"
              }
            />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button size="lg" fullWidth onClick={registrar}>
            Guardar
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(editando)}
        titulo="Editar movimiento"
        onClose={() => {
          setEditando(null);
          setError(null);
        }}
      >
        {editando ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              {TIPO_MOVIMIENTO_STOCK_LABELS[editando.tipo_movimiento]} · {fecha(editando.created_at)}
            </p>
            <Field label="Unidades (+ para sumar, − para restar)" htmlFor="edit-cantidad">
              <Input
                id="edit-cantidad"
                type="number"
                inputMode="numeric"
                value={editCantidad}
                onChange={(e) => setEditCantidad(e.target.value)}
              />
            </Field>
            <Field label="Notas" htmlFor="edit-notas">
              <Input
                id="edit-notas"
                value={editNotas}
                onChange={(e) => setEditNotas(e.target.value)}
                placeholder="Observaciones"
              />
            </Field>
            {error && <p className="text-sm text-danger">{error}</p>}
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setEditando(null);
                  setError(null);
                }}
                disabled={procesando}
              >
                Cancelar
              </Button>
              <Button className="flex-1" onClick={guardarEdicion} disabled={procesando}>
                {procesando ? <Spinner className="h-5 w-5" /> : null}
                Guardar
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(eliminando)} titulo="Eliminar movimiento" onClose={() => setEliminando(null)}>
        {eliminando ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              ¿Eliminar el movimiento de {eliminando.cantidad >= 0 ? "+" : ""}
              {eliminando.cantidad} unidades del {fecha(eliminando.created_at)}? El stock se
              recalculará al instante.
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setEliminando(null)} disabled={procesando}>
                No, volver
              </Button>
              <Button variant="danger" className="flex-1" onClick={confirmarEliminacion} disabled={procesando}>
                {procesando ? <Spinner className="h-5 w-5" /> : null}
                Sí, eliminar
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
