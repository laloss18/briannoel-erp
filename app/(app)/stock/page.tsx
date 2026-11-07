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
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { Modal } from "@/components/ui/modal";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { PageHeader } from "@/components/ui/page-header";
import { getDataProvider } from "@/lib/data";
import {
  TIPO_MOVIMIENTO_STOCK_LABELS,
  TIPO_MOVIMIENTO_STOCK_TONE,
} from "@/lib/utils/labels";
import { canManageStock } from "@/lib/domain/permissions";
import { getSupervisorMovements, getCurrentStock } from "@/lib/domain/stock";
import { formatDate } from "@/lib/utils/format";
import { useSession } from "@/lib/session/session-provider";
import { DEFAULT_PRODUCT_NAME, type Profile, type VehicleStock, type StockMovementType } from "@/types";

type StockMovement = VehicleStock;

export default function StockPage() {
  const { user } = useSession();
  const [movements, setMovements] = useState<StockMovement[] | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [movementType, setMovementType] = useState<
    "carga" | "descarga" | "ajuste" | "transferencia"
  >("carga");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingMovement, setEditingMovement] = useState<StockMovement | null>(null);
  const [editQuantity, setEditQuantity] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [deletingMovement, setDeletingMovement] = useState<StockMovement | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    const provider = getDataProvider();
    Promise.all([provider.listStock(), provider.listProfiles()]).then(([s, p]) => {
      setMovements(s);
      setProfiles(p);
    });
  }, []);

  // FAB Speed Dial integration
  useEffect(() => {
    function handleFabStock(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "cargar") {
        setMovementType("carga");
        setError(null);
        setModalOpen(true);
      } else if (custom.detail?.action === "descargar") {
        setMovementType("descarga");
        setError(null);
        setModalOpen(true);
      } else if (custom.detail?.action === "ajuste") {
        setMovementType("ajuste");
        setError(null);
        setModalOpen(true);
      }
    }
    window.addEventListener("fab-stock-action", handleFabStock);
    return () => window.removeEventListener("fab-stock-action", handleFabStock);
  }, []);

  const supervisors = useMemo(
    () => profiles.filter((p) => p.role === "supervisor"),
    [profiles],
  );

  const supervisorId =
    user?.role === "supervisor" ? user.id : selectedSupervisor || supervisors[0]?.id || "";

  if (!user) return <LoadingScreen />;

  if (!canManageStock(user.role)) {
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

  if (movements === null) return <LoadingScreen label="Cargando stock…" />;

  const currentStock = supervisorId ? getCurrentStock(movements, supervisorId) : 0;
  const movementList = supervisorId ? getSupervisorMovements(movements, supervisorId) : [];
  const destinations = supervisors.filter((s) => s.id !== supervisorId);
  const originName =
    user.role === "supervisor"
      ? user.name
      : supervisors.find((s) => s.id === supervisorId)?.name ?? "";

  async function refreshStock() {
    const s = await getDataProvider().listStock();
    setMovements(s);
  }

  async function handleRegister() {
    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty === 0) {
      setError("Ingresa una cantidad distinta de cero.");
      return;
    }
    if (!supervisorId) {
      setError("Selecciona un supervisor.");
      return;
    }
    const provider = getDataProvider();

    if (movementType === "transferencia") {
      const absQty = Math.abs(parsedQty);
      if (!destinationId) {
        setError("Selecciona el supervisor destino.");
        return;
      }
      if (destinationId === supervisorId) {
        setError("Elige un supervisor distinto al actual.");
        return;
      }
      if (!notes.trim()) {
        setError("Escribe el motivo de la transferencia.");
        return;
      }
      if (absQty > currentStock) {
        setError(`Solo hay ${currentStock} unidades disponibles para transferir.`);
        return;
      }
      const destinationName = supervisors.find((s) => s.id === destinationId)?.name ?? "";
      await provider.createStockMovimiento({
        supervisor_id: supervisorId,
        tipo_movimiento: "transferencia",
        cantidad: -absQty,
        notas: `Transferido a ${destinationName}: ${notes.trim()}`,
      });
      await provider.createStockMovimiento({
        supervisor_id: destinationId,
        tipo_movimiento: "transferencia",
        cantidad: absQty,
        notas: `Transferido desde ${originName}: ${notes.trim()}`,
      });
      setModalOpen(false);
      setQuantity("");
      setNotes("");
      setDestinationId("");
      setError(null);
      await refreshStock();
      return;
    }

    const signedQty =
      movementType === "carga"
        ? Math.abs(parsedQty)
        : movementType === "descarga"
          ? -Math.abs(parsedQty)
          : parsedQty;
    await provider.createStockMovimiento({
      supervisor_id: supervisorId,
      tipo_movimiento: movementType,
      cantidad: signedQty,
      notas: notes.trim() || null,
    });
    setModalOpen(false);
    setQuantity("");
    setNotes("");
    setError(null);
    await refreshStock();
  }

  async function handleSaveEdit() {
    if (!editingMovement) return;
    const parsedQty = Number(editQuantity);
    if (!Number.isFinite(parsedQty) || parsedQty === 0) {
      setError("Ingresa una cantidad distinta de cero.");
      return;
    }
    setProcessing(true);
    try {
      await getDataProvider().updateStockMovimiento(editingMovement.id, {
        cantidad: parsedQty,
        notas: editNotes.trim() || null,
      });
      setEditingMovement(null);
      setError(null);
      await refreshStock();
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMovement) return;
    setProcessing(true);
    try {
      await getDataProvider().deleteStockMovimiento(deletingMovement.id);
      setDeletingMovement(null);
      await refreshStock();
    } finally {
      setProcessing(false);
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
                onChange={(e) => setSelectedSupervisor(e.target.value)}
              >
                {supervisors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Card className="flex flex-col gap-3 p-5 sm:p-6 bg-surface border border-border/80 shadow-card rounded-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Package className="h-4 w-4 text-primary" aria-hidden />
                {DEFAULT_PRODUCT_NAME}
              </span>
              {currentStock >= 50 ? (
                <Badge tone="success" size="sm">
                  Stock disponible
                </Badge>
              ) : currentStock > 0 ? (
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
                {currentStock}
              </span>
              <span className="text-base sm:text-lg font-bold text-muted">cajas</span>
            </div>

            <p className="text-xs text-muted border-t border-border/50 pt-2.5">
              Stock actual disponible en el vehículo para entrega inmediata en ruta
            </p>
          </Card>

          <div className="hidden md:grid grid-cols-2 gap-2.5">
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setMovementType("carga");
                setError(null);
                setModalOpen(true);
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
                setMovementType("descarga");
                setError(null);
                setModalOpen(true);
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
                setMovementType("transferencia");
                setError(null);
                setModalOpen(true);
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
                setMovementType("ajuste");
                setError(null);
                setModalOpen(true);
              }}
              className="min-h-12 text-xs font-bold gap-2"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Ajuste manual
            </Button>
          </div>
        </div>

        <section className="flex flex-col gap-3 lg:col-span-7">
          <h2 className="text-base font-bold text-foreground">Movimientos ({movementList.length})</h2>
          {movementList.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="Sin movimientos"
              description="Registra una carga para comenzar a llevar el stock."
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {movementList.map((m) => (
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
                              ariaLabel: `Editar movimiento del ${formatDate(m.created_at)}`,
                              onSelect: () => {
                                setEditingMovement(m);
                                setEditQuantity(String(m.cantidad));
                                setEditNotes(m.notas ?? "");
                                setError(null);
                              },
                            },
                            {
                              key: "eliminar",
                              label: "Eliminar",
                              icon: Trash2,
                              tone: "danger",
                              ariaLabel: `Eliminar movimiento del ${formatDate(m.created_at)}`,
                              onSelect: () => setDeletingMovement(m),
                            },
                          ]}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span>{formatDate(m.created_at)}</span>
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

      <SheetDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          movementType === "carga"
            ? "Registrar Carga"
            : movementType === "descarga"
              ? "Registrar Descarga"
              : movementType === "transferencia"
                ? "Transferir Unidades"
                : "Registrar Ajuste"
        }
        headerExtra={
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-raised border border-border-subtle text-xs font-bold text-foreground">
            <span
              className={`h-2 w-2 rounded-full ${
                movementType === "carga"
                  ? "bg-emerald-500"
                  : movementType === "descarga"
                    ? "bg-amber-500"
                    : movementType === "transferencia"
                      ? "bg-blue-500"
                      : "bg-purple-500"
              }`}
            />
            <span>
              {movementType === "carga"
                ? "Carga"
                : movementType === "descarga"
                  ? "Descarga"
                  : movementType === "transferencia"
                    ? "Transferencia"
                    : "Ajuste"}
            </span>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <Field
              label={
                movementType === "carga"
                  ? "Unidades a cargar"
                  : movementType === "descarga"
                    ? "Unidades a descargar (se restan)"
                    : movementType === "transferencia"
                      ? "Unidades a transferir"
                      : "Unidades (usa − para restar)"
              }
              htmlFor="cantidad"
            >
              <Input
                id="cantidad"
                type="number"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
              />
            </Field>

            <div className="flex items-center gap-1.5 flex-wrap pt-2">
              <span className="text-xs font-semibold text-muted mr-1">Rápido:</span>
              {[6, 12, 24, 48].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    const current = parseInt(quantity, 10) || 0;
                    setQuantity(String(current + amt));
                  }}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-surface-raised border border-border-subtle hover:border-brand-primary/40 text-foreground transition active:scale-95 cursor-pointer"
                >
                  +{amt}
                </button>
              ))}
              {quantity && Number(quantity) > 0 ? (
                <button
                  type="button"
                  onClick={() => setQuantity("")}
                  className="px-2 py-1 text-xs font-medium rounded-lg text-muted hover:text-foreground transition cursor-pointer"
                >
                  Limpiar
                </button>
              ) : null}
            </div>
          </div>

          {movementType === "transferencia" ? (
            destinations.length === 0 ? (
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
                  value={destinationId}
                  onChange={(e) => setDestinationId(e.target.value)}
                >
                  <option value="">Selecciona el destino</option>
                  {destinations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )
          ) : null}

          <Field
            label={movementType === "transferencia" ? "Notas" : "Notas (opcional)"}
            htmlFor="notas"
            required={movementType === "transferencia"}
            hint={
              movementType === "transferencia"
                ? "Escribe el motivo de la transferencia. Es obligatorio."
                : "Observaciones del movimiento."
            }
          >
            <Input
              id="notas"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                movementType === "transferencia" ? "Ej: Préstamo para ruta" : "Observaciones"
              }
            />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button size="lg" fullWidth onClick={handleRegister}>
            {movementType === "carga"
              ? "Confirmar Carga"
              : movementType === "descarga"
                ? "Confirmar Descarga"
                : movementType === "transferencia"
                  ? "Transferir Unidades"
                  : "Guardar Ajuste"}
          </Button>
        </div>
      </SheetDrawer>

      <SheetDrawer
        open={Boolean(editingMovement)}
        title="Editar Movimiento"
        onClose={() => {
          setEditingMovement(null);
          setError(null);
        }}
      >
        {editingMovement ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              {TIPO_MOVIMIENTO_STOCK_LABELS[editingMovement.tipo_movimiento as StockMovementType]} · {formatDate(editingMovement.created_at)}
            </p>
            <Field label="Unidades (+ para sumar, − para restar)" htmlFor="edit-cantidad">
              <Input
                id="edit-cantidad"
                type="number"
                inputMode="numeric"
                value={editQuantity}
                onChange={(e) => setEditQuantity(e.target.value)}
              />
            </Field>
            <Field label="Notas" htmlFor="edit-notas">
              <Input
                id="edit-notas"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Observaciones"
              />
            </Field>
            {error && <p className="text-sm text-danger">{error}</p>}
            <div className="flex gap-3 pt-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setEditingMovement(null);
                  setError(null);
                }}
                disabled={processing}
              >
                Cancelar
              </Button>
              <Button className="flex-1" onClick={handleSaveEdit} disabled={processing}>
                {processing ? <Spinner className="h-5 w-5" /> : null}
                Guardar
              </Button>
            </div>
          </div>
        ) : null}
      </SheetDrawer>

      <Modal open={Boolean(deletingMovement)} titulo="Eliminar movimiento" onClose={() => setDeletingMovement(null)}>
        {deletingMovement ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              ¿Eliminar el movimiento de {deletingMovement.cantidad >= 0 ? "+" : ""}
              {deletingMovement.cantidad} unidades del {formatDate(deletingMovement.created_at)}? El stock se
              recalculará al instante.
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setDeletingMovement(null)} disabled={processing}>
                No, volver
              </Button>
              <Button variant="danger" className="flex-1" onClick={handleConfirmDelete} disabled={processing}>
                {processing ? <Spinner className="h-5 w-5" /> : null}
                Sí, eliminar
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
