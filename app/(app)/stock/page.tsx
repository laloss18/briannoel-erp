"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ChevronDown,
  Gift,
  Minus,
  Package,
  PackageOpen,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  User,
} from "lucide-react";
import { CardMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input } from "@/components/ui/input";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { LoadingScreen } from "@/components/ui/spinner";
import { PageHeader } from "@/components/ui/page-header";
import {
  GIFT_RECIPIENT_LABELS,
  TIPO_MOVIMIENTO_STOCK_LABELS,
  TIPO_MOVIMIENTO_STOCK_TONE,
} from "@/lib/utils/labels";
import { canManageStock } from "@/lib/domain/permissions";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";
import { useSession } from "@/lib/session/session-provider";
import { useStockPage } from "@/lib/hooks/use-stock-page";
import { DEFAULT_PRODUCT_NAME, type GiftRecipientType, type StockMovementType } from "@/types";

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false }
);

const SheetDrawer = dynamic(
  () => import("@/components/ui/sheet-drawer").then((m) => m.SheetDrawer),
  { ssr: false }
);

const WarehouseAuditPanel = dynamic(
  () => import("@/components/stock/warehouse-audit-panel").then((m) => m.WarehouseAuditPanel),
  { ssr: false }
);

export default function StockPage() {
  const { user } = useSession();
  const [activeTab, setActiveTab] = useState<"operativo" | "arqueo" | null>(null);
  const [showSupervisorPopover, setShowSupervisorPopover] = useState(false);
  const [supervisorSearch, setSupervisorSearch] = useState("");
  const [showDestinationPopover, setShowDestinationPopover] = useState(false);
  const [destinationSearch, setDestinationSearch] = useState("");
  const [showPrizePopover, setShowPrizePopover] = useState(false);
  const [prizeSearch, setPrizeSearch] = useState("");
  const [creatingPrize, setCreatingPrize] = useState(false);

  const {
    movements,
    profiles,
    prizes,
    prizeRedemptions,
    warehouseAudits,
    canAudit,
    supervisors,
    supervisorId,
    setSelectedSupervisor,
    modalOpen,
    setModalOpen,
    movementType,
    setMovementType,
    itemKind,
    setItemKind,
    prizeLines,
    setPrizeLines,
    addPrizeLine,
    updatePrizeLineQty,
    removePrizeLine,
    recipientType,
    setRecipientType,
    quantity,
    setQuantity,
    notes,
    setNotes,
    destinationId,
    setDestinationId,
    error,
    setError,
    editingMovement,
    setEditingMovement,
    editQuantity,
    setEditQuantity,
    editNotes,
    setEditNotes,
    deletingMovement,
    setDeletingMovement,
    processing,
    currentStock,
    movementList,
    destinations,
    handleRegister,
    handleSaveEdit,
    handleConfirmDelete,
    handleCreateAudit,
    handleDeleteAudit,
    handleQuickCreatePrize,
  } = useStockPage(user);

  const activePrizeOptions = useMemo(
    () =>
      prizes
        .filter((p) => p.activo && p.deleted_at === null)
        .map((p) => ({ id: p.id, label: p.nombre })),
    [prizes],
  );
  const hasExactPrizeMatch = useMemo(() => {
    const q = prizeSearch.trim().toLowerCase();
    if (!q) return false;
    return activePrizeOptions.some((p) => p.label.trim().toLowerCase() === q);
  }, [activePrizeOptions, prizeSearch]);
  const supervisorOptions = useMemo(
    () => supervisors.map((s) => ({ id: s.id, label: s.name })),
    [supervisors],
  );
  const selectedSupervisorName =
    supervisorOptions.find((s) => s.id === supervisorId)?.label ?? "Seleccionar supervisor";
  const destinationOptions = useMemo(
    () => destinations.map((s) => ({ id: s.id, label: s.name })),
    [destinations],
  );
  const selectedDestinationName =
    destinationOptions.find((s) => s.id === destinationId)?.label ?? "";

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

  if (movements === null) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Stock del vehículo" />
        <CardGridSkeleton count={2} />
      </div>
    );
  }

  const effectiveTab: "operativo" | "arqueo" = canAudit
    ? (activeTab ?? (user.role === "almacen" ? "arqueo" : "operativo"))
    : "operativo";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Stock del vehículo" />

      {canAudit ? (
        <div className="w-full sm:w-fit">
          <CapsuleToggle<"operativo" | "arqueo">
            ariaLabel="Vista de stock"
            value={effectiveTab}
            onChange={setActiveTab}
            className="w-full sm:w-auto [&_button]:flex-1 sm:[&_button]:flex-initial [&_button]:min-h-[44px] sm:[&_button]:min-h-[38px]"
            options={[
              { value: "operativo", label: "Stock en vehículo" },
              { value: "arqueo", label: "Arqueo y Auditoría" },
            ]}
          />
        </div>
      ) : null}

      {canAudit && effectiveTab === "arqueo" ? (
        <WarehouseAuditPanel
          user={user}
          supervisors={supervisors}
          profiles={profiles}
          movements={movements}
          prizes={prizes}
          prizeRedemptions={prizeRedemptions}
          audits={warehouseAudits}
          onCreateAudit={handleCreateAudit}
          onDeleteAudit={user.role === "owner" ? handleDeleteAudit : undefined}
          onQuickCreatePrize={handleQuickCreatePrize}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          {user.role !== "supervisor" && (
            <div className="relative">
              <CompactFieldRow
                label="Supervisor"
                icon={<User className="h-4 w-4 text-primary" />}
                onClick={() => {
                  setSupervisorSearch("");
                  setShowSupervisorPopover((prev) => !prev);
                }}
              >
                <button
                  type="button"
                  id="supervisor"
                  aria-label="Supervisor"
                  aria-haspopup="listbox"
                  aria-expanded={showSupervisorPopover}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSupervisorSearch("");
                    setShowSupervisorPopover((prev) => !prev);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-end gap-1.5 text-xs font-bold text-foreground min-w-0 max-w-full cursor-pointer"
                >
                  <span className="truncate">{selectedSupervisorName}</span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                      showSupervisorPopover && "rotate-180 text-primary",
                    )}
                    aria-hidden="true"
                  />
                </button>
              </CompactFieldRow>

              {showSupervisorPopover ? (
                <SearchableListPopover
                  title="Seleccionar supervisor"
                  closeAriaLabel="Cerrar selector de supervisor"
                  listboxAriaLabel="Lista de supervisores"
                  searchPlaceholder="Buscar supervisor…"
                  searchAriaLabel="Buscar supervisor"
                  searchValue={supervisorSearch}
                  onSearchChange={setSupervisorSearch}
                  options={supervisorOptions}
                  selectedId={supervisorId}
                  emptyLabel="No se encontraron supervisores"
                  onSelect={(id) => {
                    setSelectedSupervisor(id);
                    setShowSupervisorPopover(false);
                  }}
                  onClose={() => setShowSupervisorPopover(false)}
                  className="left-0 right-0 sm:w-full"
                />
              ) : null}
            </div>
          )}

          <Card className="flex flex-col gap-3 p-5 sm:p-6 bg-surface border border-border/80 shadow-card rounded-2xl">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5 min-w-0">
                <Package className="h-4 w-4 text-primary shrink-0" aria-hidden />
                <span className="truncate">{DEFAULT_PRODUCT_NAME}</span>
              </span>
              {currentStock >= 50 ? (
                <Badge tone="success" size="sm" className="shrink-0 whitespace-nowrap">
                  Stock disponible
                </Badge>
              ) : currentStock > 0 ? (
                <Badge tone="warning" size="sm" className="shrink-0 whitespace-nowrap">
                  Stock bajo (&lt;50)
                </Badge>
              ) : (
                <Badge tone="danger" size="sm" className="shrink-0 whitespace-nowrap">
                  Sin stock
                </Badge>
              )}
            </div>

            <div className="flex items-baseline gap-2.5 my-1">
              <span className="text-5xl sm:text-6xl font-extrabold font-mono tabular-nums tracking-tight text-foreground">
                {currentStock}
              </span>
              <span className="text-base sm:text-lg font-bold text-muted">
                {currentStock === 1 ? "unidad" : "unidades"}
              </span>
            </div>

            <p className="text-xs text-muted border-t border-border/50 pt-2.5">
              Stock actual disponible en el vehículo para entrega inmediata en ruta
            </p>
          </Card>

          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setMovementType("carga");
                setError(null);
                setModalOpen(true);
              }}
              className="min-h-11 sm:min-h-12 text-xs font-bold gap-2"
            >
              <ArrowDownToLine className="h-4 w-4 shrink-0" aria-hidden />
              <span>Cargar</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setMovementType("descarga");
                setError(null);
                setModalOpen(true);
              }}
              className="min-h-11 sm:min-h-12 text-xs font-bold gap-2"
            >
              <ArrowUpFromLine className="h-4 w-4 shrink-0" aria-hidden />
              <span>Descargar</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setMovementType("transferencia");
                setError(null);
                setModalOpen(true);
              }}
              className="min-h-11 sm:min-h-12 text-xs font-bold gap-2"
            >
              <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden />
              <span>Transferir</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setMovementType("ajuste");
                setError(null);
                setModalOpen(true);
              }}
              className="min-h-11 sm:min-h-12 text-xs font-bold gap-2"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden />
              <span>Ajuste manual</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setMovementType("regalo");
                setItemKind("producto");
                setError(null);
                setModalOpen(true);
              }}
              className="col-span-2 min-h-11 sm:min-h-12 text-xs font-bold gap-2"
            >
              <Gift className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>Cortesía / Regalo</span>
            </Button>
          </div>
        </div>

        <section className="flex flex-col gap-3 lg:col-span-7">
          <h2 className="text-base font-bold text-foreground tabular-nums">Movimientos ({movementList.length})</h2>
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
                        <span className="text-xs font-semibold text-muted">
                          {m.premio_id
                            ? Math.abs(m.cantidad) === 1
                              ? "premio"
                              : "premios"
                            : Math.abs(m.cantidad) === 1
                              ? "unidad"
                              : "unidades"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <Badge tone={TIPO_MOVIMIENTO_STOCK_TONE[m.tipo_movimiento]} className="whitespace-nowrap">
                          {TIPO_MOVIMIENTO_STOCK_LABELS[m.tipo_movimiento]}
                        </Badge>
                        {m.premio_id ? (
                          <Badge tone="warning" size="sm" className="whitespace-nowrap">
                            Premio: {m.producto}
                          </Badge>
                        ) : null}
                        {m.tipo_movimiento === "regalo" && m.destinatario_tipo ? (
                          <Badge tone="neutral" size="sm" className="whitespace-nowrap">
                            {GIFT_RECIPIENT_LABELS[m.destinatario_tipo]}
                          </Badge>
                        ) : null}
                        <CardMenu
                          className="min-h-[44px] min-w-[44px] h-11 w-11"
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
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-muted">
                      <span className="font-mono tabular-nums shrink-0">{formatDate(m.created_at)}</span>
                      {m.notas ? (
                        <>
                          <span aria-hidden>·</span>
                          <span className="break-words">{m.notas}</span>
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
      )}

      <SheetDrawer
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setShowPrizePopover(false);
        }}
        title={
          movementType === "carga"
            ? "Registrar Carga"
            : movementType === "descarga"
              ? "Registrar Descarga"
              : movementType === "regalo"
                ? "Cortesía / Regalo"
                : movementType === "transferencia"
                  ? "Transferir Unidades"
                  : "Registrar Ajuste"
        }
        headerExtra={
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-raised border border-border text-xs font-bold text-foreground">
            <span
              className={`h-2 w-2 rounded-full ${
                movementType === "carga"
                  ? "bg-success"
                  : movementType === "descarga"
                    ? "bg-warning"
                    : movementType === "regalo"
                      ? "bg-info"
                      : movementType === "transferencia"
                        ? "bg-primary"
                        : "bg-info"
              }`}
            />
            <span>
              {movementType === "carga"
                ? "Carga"
                : movementType === "descarga"
                  ? "Descarga"
                  : movementType === "regalo"
                    ? "Cortesía"
                    : movementType === "transferencia"
                      ? "Transferencia"
                      : "Ajuste"}
            </span>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          {movementType === "carga" || movementType === "descarga" ? (
            <div className="flex flex-col gap-3">
              <CapsuleToggle<"producto" | "premio">
                size="xs"
                fullWidth
                ariaLabel="Tipo de artículo"
                value={itemKind}
                onChange={(next) => {
                  setItemKind(next);
                  setShowPrizePopover(false);
                  setError(null);
                }}
                className="w-full rounded-xl bg-surface-muted/80 p-1 min-h-0 [&>button]:rounded-lg [&>button]:min-h-[34px] [&>button]:h-8.5 [&>button]:py-0 [&>button]:text-xs"
                options={[
                  { value: "producto", label: "Producto" },
                  { value: "premio", label: "Premios" },
                ]}
              />

              {itemKind === "premio" ? (
                <div className="flex flex-col gap-2.5">
                  <div className="relative">
                    <CompactFieldRow
                      label="Agregar premio"
                      icon={<Gift className="h-4 w-4 text-warning" />}
                      onClick={() => {
                        setPrizeSearch("");
                        setShowPrizePopover((prev) => !prev);
                      }}
                    >
                      <button
                        type="button"
                        aria-label="Seleccionar premio"
                        aria-haspopup="listbox"
                        aria-expanded={showPrizePopover}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPrizeSearch("");
                          setShowPrizePopover((prev) => !prev);
                        }}
                        className="inline-flex min-h-[44px] items-center justify-end gap-1.5 text-xs font-bold text-primary min-w-0 max-w-full cursor-pointer"
                      >
                        <span className="truncate">
                          {prizeLines.length > 0
                            ? `${prizeLines.length} seleccionado${prizeLines.length === 1 ? "" : "s"} · Añadir otro`
                            : "Elegir del catálogo"}
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                            showPrizePopover && "rotate-180 text-primary",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    </CompactFieldRow>

                    {showPrizePopover ? (
                      <SearchableListPopover
                        title="Agregar premio"
                        closeAriaLabel="Cerrar selector de premio"
                        listboxAriaLabel="Premios del catálogo"
                        searchPlaceholder="Buscar o crear premio…"
                        searchAriaLabel="Buscar premio"
                        searchValue={prizeSearch}
                        onSearchChange={setPrizeSearch}
                        options={activePrizeOptions}
                        selectedId=""
                        emptyLabel="No hay premios activos"
                        onSelect={(id) => {
                          const found = activePrizeOptions.find((p) => p.id === id);
                          if (found) addPrizeLine({ id: found.id, nombre: found.label });
                          setShowPrizePopover(false);
                        }}
                        onClose={() => setShowPrizePopover(false)}
                        className="left-0 right-0 sm:w-full"
                        footerAction={
                          prizeSearch.trim() && !hasExactPrizeMatch ? (
                            <button
                              type="button"
                              disabled={creatingPrize}
                              onClick={async () => {
                                setCreatingPrize(true);
                                try {
                                  await handleQuickCreatePrize(prizeSearch.trim());
                                  setPrizeSearch("");
                                  setShowPrizePopover(false);
                                } finally {
                                  setCreatingPrize(false);
                                }
                              }}
                              className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer disabled:opacity-60"
                            >
                              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {creatingPrize
                                  ? "Creando premio…"
                                  : `Agregar premio «${prizeSearch.trim()}»`}
                              </span>
                            </button>
                          ) : undefined
                        }
                      />
                    ) : null}
                  </div>

                  {prizeLines.length > 0 ? (
                    <ul className="flex flex-col gap-2">
                      {prizeLines.map((line) => {
                        const qty = Math.max(1, parseInt(line.cantidad, 10) || 1);
                        return (
                          <li
                            key={line.premioId}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-surface-muted/40 px-3 py-2"
                          >
                            <span className="text-xs font-bold text-foreground truncate min-w-0 flex-1">
                              {line.nombre}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={`Restar ${line.nombre}`}
                                onClick={() =>
                                  updatePrizeLineQty(line.premioId, String(Math.max(1, qty - 1)))
                                }
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <Input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                aria-label={`Cantidad de ${line.nombre}`}
                                value={line.cantidad}
                                onChange={(e) => updatePrizeLineQty(line.premioId, e.target.value)}
                                className="h-10 min-h-[40px] w-14 px-2 text-center text-xs font-mono font-bold tabular-nums"
                              />
                              <button
                                type="button"
                                aria-label={`Sumar ${line.nombre}`}
                                onClick={() => updatePrizeLineQty(line.premioId, String(qty + 1))}
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Quitar ${line.nombre}`}
                                onClick={() => removePrizeLine(line.premioId)}
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-danger hover:bg-danger-soft cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted px-1">
                      Puedes agregar uno o varios premios con sus cantidades para registrarlos en un
                      solo movimiento.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {movementType === "regalo" ? (
            <Field label="Destinatario" htmlFor="destinatario-tipo">
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(GIFT_RECIPIENT_LABELS) as GiftRecipientType[]).map((key) => {
                  const active = recipientType === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRecipientType(key)}
                      className={cn(
                        "min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-primary-soft text-primary font-bold"
                          : "border-border/70 bg-surface text-foreground hover:bg-surface-muted",
                      )}
                    >
                      {GIFT_RECIPIENT_LABELS[key]}
                    </button>
                  );
                })}
              </div>
            </Field>
          ) : null}

          {!((movementType === "carga" || movementType === "descarga") && itemKind === "premio") ? (
          <div>
            <Field
              label={
                movementType === "carga"
                  ? "Unidades a cargar"
                  : movementType === "descarga"
                    ? "Unidades a descargar (se restan)"
                    : movementType === "regalo"
                      ? "Unidades a regalar (cortesía)"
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

            <div className="flex items-center gap-2 flex-wrap pt-2">
              <span className="text-xs font-semibold text-muted mr-1">Rápido:</span>
              {[6, 12, 24, 48].map((amt) => (
                <Button
                  key={amt}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const current = parseInt(quantity, 10) || 0;
                    setQuantity(String(current + amt));
                  }}
                  className="min-h-[44px] min-w-[44px] px-3 font-mono tabular-nums rounded-xl shadow-none"
                >
                  +{amt}
                </Button>
              ))}
              {quantity && Number(quantity) > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity("")}
                  className="min-h-[44px] px-3 font-medium rounded-xl"
                >
                  Limpiar
                </Button>
              ) : null}
            </div>
          </div>
          ) : null}

          {movementType === "transferencia" ? (
            destinations.length === 0 ? (
              <p className="rounded-xl bg-warning-soft p-3 text-sm font-medium text-warning">
                No hay otro supervisor disponible para recibir la transferencia.
              </p>
            ) : (
              <div className="relative">
                <CompactFieldRow
                  label="Supervisor destino"
                  icon={<User className="h-4 w-4 text-primary" />}
                  onClick={() => {
                    setDestinationSearch("");
                    setShowDestinationPopover((prev) => !prev);
                  }}
                >
                  <button
                    type="button"
                    id="destino"
                    aria-label="Supervisor destino"
                    aria-haspopup="listbox"
                    aria-expanded={showDestinationPopover}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDestinationSearch("");
                      setShowDestinationPopover((prev) => !prev);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-end gap-1.5 text-xs font-bold text-foreground min-w-0 max-w-full cursor-pointer"
                  >
                    <span
                      className={cn(
                        "truncate",
                        !selectedDestinationName && "font-semibold text-muted",
                      )}
                    >
                      {selectedDestinationName || "Selecciona el destino"}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                        showDestinationPopover && "rotate-180 text-primary",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </CompactFieldRow>

                {showDestinationPopover ? (
                  <SearchableListPopover
                    title="Supervisor destino"
                    closeAriaLabel="Cerrar selector de destino"
                    listboxAriaLabel="Supervisores destino"
                    searchPlaceholder="Buscar supervisor…"
                    searchAriaLabel="Buscar supervisor destino"
                    searchValue={destinationSearch}
                    onSearchChange={setDestinationSearch}
                    options={destinationOptions}
                    selectedId={destinationId}
                    emptyLabel="Sin supervisores disponibles"
                    onSelect={(id) => {
                      setDestinationId(id);
                      setShowDestinationPopover(false);
                    }}
                    onClose={() => setShowDestinationPopover(false)}
                    className="left-0 right-0 sm:w-full"
                  />
                ) : null}
              </div>
            )
          ) : null}

          <Field
            label={
              movementType === "regalo"
                ? "Nombre del destinatario / motivo"
                : movementType === "transferencia"
                  ? "Notas"
                  : "Notas (opcional)"
            }
            htmlFor="notas"
            required={movementType === "transferencia" || movementType === "regalo"}
            hint={
              movementType === "regalo"
                ? "Indica a quién se entregó la cortesía y el motivo. Es obligatorio."
                : movementType === "transferencia"
                  ? "Escribe el motivo de la transferencia. Es obligatorio."
                  : "Observaciones del movimiento."
            }
          >
            <Input
              id="notas"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                movementType === "regalo"
                  ? "Ej: Funcionario Juan Pérez — Cortesía"
                  : movementType === "transferencia"
                    ? "Ej: Préstamo para ruta"
                    : "Observaciones"
              }
            />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <FormActionBar
            submitType="button"
            cancelLabel="Cancelar"
            submitLabel="Guardar"
            onCancel={() => {
              setModalOpen(false);
              setPrizeLines([]);
              setShowPrizePopover(false);
              setShowDestinationPopover(false);
            }}
            onSubmit={handleRegister}
          />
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
            <FormActionBar
              submitType="button"
              cancelLabel="Cancelar"
              submitLabel="Guardar"
              loading={processing}
              onCancel={() => {
                setEditingMovement(null);
                setError(null);
              }}
              onSubmit={handleSaveEdit}
              className="pt-2"
            />
          </div>
        ) : null}
      </SheetDrawer>

      <Modal open={Boolean(deletingMovement)} title="Eliminar movimiento" onClose={() => setDeletingMovement(null)}>
        {deletingMovement ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              ¿Eliminar el movimiento de{" "}
              <span className="font-mono tabular-nums font-semibold text-foreground">
                {deletingMovement.cantidad >= 0 ? "+" : ""}
                {deletingMovement.cantidad}
              </span>{" "}
              unidades del{" "}
              <span className="font-mono tabular-nums">{formatDate(deletingMovement.created_at)}</span>? El stock se
              recalculará al instante.
            </p>
            <FormActionBar
              submitType="button"
              submitVariant="danger"
              cancelLabel="Cancelar"
              submitLabel="Eliminar"
              loading={processing}
              onCancel={() => setDeletingMovement(null)}
              onSubmit={handleConfirmDelete}
            />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
