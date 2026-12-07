"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownToLine,
  Check,
  ChevronDown,
  Edit2,
  Gift,
  Package,
  Plus,
  Power,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { formatShortId } from "@/lib/domain/orders";
import type { PrizesTab, usePrizesPage } from "@/lib/hooks/use-prizes-page";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber } from "@/lib/utils/format";
import {
  PRIZE_STOCK_MOVEMENT_LABELS,
  PRIZE_STOCK_MOVEMENT_TONES,
} from "@/lib/utils/labels";

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);

export interface PrizesCatalogSectionProps {
  state: ReturnType<typeof usePrizesPage>;
}

export function PrizesCatalogSection({ state }: PrizesCatalogSectionProps) {
  const {
    canManage,
    canDelete,
    trackStock,
    togglingTrackStock,
    toggleTrackStock,
    categories,
    addCategory,
    renameCategory,
    deleteCategory,
    prizes,
    filteredPrizes,
    movements,
    redemptions,
    stats,
    activeTab,
    setActiveTab,
    searchText,
    setSearchText,
    prizeNameById,
    customerNameById,
    profileNameById,
    prizeModalOpen,
    setPrizeModalOpen,
    editingPrize,
    formName,
    setFormName,
    formCategory,
    setFormCategory,
    formDescription,
    setFormDescription,
    formInitialStock,
    setFormInitialStock,
    formActive,
    setFormActive,
    savingPrize,
    prizeFormError,
    openCreateModal,
    openEditModal,
    handleSavePrize,
    togglePrizeActive,
    stockModalPrize,
    setStockModalPrize,
    stockMoveType,
    setStockMoveType,
    stockQty,
    setStockQty,
    stockNotes,
    setStockNotes,
    savingStock,
    stockError,
    openStockModal,
    handleSaveStockMovement,
    prizeToDelete,
    setPrizeToDelete,
    deletingPrize,
    handleConfirmDeletePrize,
  } = state;

  const [showCategoryPopover, setShowCategoryPopover] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState("");
  const [busyCategory, setBusyCategory] = useState(false);

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ id: c, label: c })),
    [categories],
  );
  const hasExactCategoryMatch = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return false;
    return categories.some((c) => c.toLowerCase() === q);
  }, [categories, categorySearch]);
  const prizeCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of prizes) {
      map.set(p.categoria, (map.get(p.categoria) ?? 0) + 1);
    }
    return map;
  }, [prizes]);

  const effectiveTab: PrizesTab =
    !trackStock && activeTab === "movimientos" ? "catalogo" : activeTab;

  return (
    <div className="flex flex-col gap-4">
      {canManage ? (
        <Card className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">Controlar inventario de premios</p>
            <p className="text-xs text-muted mt-0.5">
              {trackStock
                ? "Activo: los canjes validan y descuentan existencias del catálogo."
                : "Desactivado: gestiona y canjea premios sin llevar inventario por ahora."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={trackStock}
            aria-label="Controlar inventario de premios"
            disabled={togglingTrackStock}
            onClick={() => void toggleTrackStock()}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-60"
          >
            <span
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors duration-200",
                trackStock ? "bg-primary" : "bg-border",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow-2xs ring-0 transition duration-200",
                  trackStock ? "translate-x-5" : "translate-x-0",
                )}
              />
            </span>
          </button>
        </Card>
      ) : null}

      {/* KPIs */}
      <div className={cn("grid gap-2.5 sm:gap-4", trackStock ? "grid-cols-3" : "grid-cols-2")}>
        <Card className="p-3.5 sm:p-4 flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wider text-subtle">Activos</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-foreground">
            {formatNumber(stats.activePrizes)}
          </span>
        </Card>
        {trackStock ? (
          <Card className="p-3.5 sm:p-4 flex flex-col gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle">En stock</span>
            <span className="text-2xl font-extrabold font-mono tabular-nums text-success">
              {formatNumber(stats.totalStock)}
            </span>
          </Card>
        ) : null}
        <Card className="p-3.5 sm:p-4 flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wider text-subtle">Canjeados</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-primary">
            {formatNumber(stats.activeRedemptionsCount)}
          </span>
        </Card>
      </div>

      {/* Sub-tabs */}
      <CapsuleToggle
        size="sm"
        fullWidth
        options={
          trackStock
            ? [
                { value: "catalogo", label: "Catálogo y stock" },
                { value: "movimientos", label: "Movimientos" },
                { value: "canjes", label: "Canjes" },
              ]
            : [
                { value: "catalogo", label: "Catálogo" },
                { value: "canjes", label: "Canjes" },
              ]
        }
        value={effectiveTab}
        onChange={(v) => setActiveTab(v as PrizesTab)}
        className="w-full max-w-md [&_button]:min-h-[44px]"
      />

      {effectiveTab === "catalogo" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                aria-hidden="true"
              />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar premio por nombre o categoría…"
                className="pl-10 min-h-[44px]"
              />
            </div>
            {canManage ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setCategoriesModalOpen(true)}
                className="min-h-[44px] shrink-0"
              >
                <Tag className="h-4 w-4" aria-hidden="true" />
                <span>Categorías</span>
              </Button>
            ) : null}
          </div>

          {filteredPrizes.length === 0 ? (
            <EmptyState
              icon={Gift}
              title="Sin premios en catálogo"
              description="Registra los premios disponibles para que los clientes puedan canjear su ganancia."
              action={
                canManage ? (
                  <Button onClick={openCreateModal} className="min-h-[44px]">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Agregar premio
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredPrizes.map((prize) => (
                <li key={prize.id}>
                  <Card className="flex flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-foreground truncate">
                          {prize.nombre}
                        </h3>
                        <p className="text-xs text-muted mt-0.5">{prize.categoria}</p>
                        {prize.descripcion ? (
                          <p className="text-xs text-muted mt-1">{prize.descripcion}</p>
                        ) : null}
                      </div>
                      {trackStock ? (
                        <Badge
                          tone={
                            !prize.activo
                              ? "neutral"
                              : prize.stock_actual > 3
                                ? "success"
                                : prize.stock_actual > 0
                                  ? "warning"
                                  : "danger"
                          }
                          size="sm"
                          className="font-mono shrink-0 whitespace-nowrap"
                        >
                          Stock: {formatNumber(prize.stock_actual)}
                        </Badge>
                      ) : (
                        <Badge
                          tone={prize.activo ? "success" : "neutral"}
                          size="sm"
                          className="shrink-0 whitespace-nowrap"
                        >
                          {prize.activo ? "Activo" : "Inactivo"}
                        </Badge>
                      )}
                    </div>

                    {canManage ? (
                      <div className="flex items-center justify-end gap-1 pt-2 border-t border-border/50">
                        {trackStock ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openStockModal(prize)}
                            className="min-h-[44px] mr-auto"
                          >
                            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                            Stock
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(prize)}
                          aria-label={`Editar ${prize.nombre}`}
                          className="min-h-[44px] min-w-[44px] p-0"
                        >
                          <Edit2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void togglePrizeActive(prize)}
                          aria-label={
                            prize.activo ? `Desactivar ${prize.nombre}` : `Activar ${prize.nombre}`
                          }
                          className="min-h-[44px] min-w-[44px] p-0 text-muted"
                        >
                          <Power className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        {canDelete ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setPrizeToDelete(prize)}
                            aria-label={`Eliminar ${prize.nombre}`}
                            className="min-h-[44px] min-w-[44px] p-0 text-danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : effectiveTab === "movimientos" ? (
        movements.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Sin movimientos registrados"
            description="Las entradas, canjes y ajustes de inventario de premios aparecerán aquí."
          />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {movements.map((mov) => (
              <li key={mov.id}>
                <Card className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone={PRIZE_STOCK_MOVEMENT_TONES[mov.tipo_movimiento]} size="sm">
                        {PRIZE_STOCK_MOVEMENT_LABELS[mov.tipo_movimiento]}
                      </Badge>
                      <span className="text-sm font-bold text-foreground truncate">
                        {prizeNameById.get(mov.premio_id) ?? "Premio"}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">
                      {formatDate(mov.created_at)} · {profileNameById.get(mov.registrado_por) ?? "—"}
                      {mov.notas ? ` · ${mov.notas}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-base font-extrabold font-mono tabular-nums shrink-0 ${
                      mov.cantidad > 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {mov.cantidad > 0 ? `+${mov.cantidad}` : mov.cantidad}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        )
      ) : redemptions.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="Aún no hay canjes de premios"
          description="Cuando un cliente complete el pago de un pedido elegible y canjee su premio, aparecerá aquí."
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {redemptions.map((item) => (
            <li key={item.id}>
              <Card className="flex items-center justify-between gap-3 p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground">
                      {item.cantidad}× {item.premio_nombre}
                    </span>
                    {item.es_concesion ? (
                      <Badge tone="primary" size="sm">
                        Concesión
                      </Badge>
                    ) : null}
                    {item.anulado_at ? (
                      <Badge tone="danger" size="sm">
                        Anulado
                      </Badge>
                    ) : (
                      <Badge tone="success" size="sm">
                        Entregado
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted mt-1">
                    Cliente: {customerNameById.get(item.cliente_id) ?? "—"} · Pedido{" "}
                    <Link
                      href={`/pedidos/${item.pedido_id}`}
                      className="font-mono font-semibold text-primary hover:underline"
                    >
                      {formatShortId(item.pedido_id)}
                    </Link>{" "}
                    · {formatDate(item.fecha_canje)}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {/* Create / Edit Prize Modal */}
      <Modal
        open={prizeModalOpen}
        onClose={() => setPrizeModalOpen(false)}
        title={editingPrize ? "Editar premio" : "Nuevo premio"}
      >
        <form onSubmit={(e) => void handleSavePrize(e)} className="flex flex-col gap-3.5">
          {prizeFormError ? (
            <p className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">
              {prizeFormError}
            </p>
          ) : null}

          <Field label="Nombre del premio *" htmlFor="prize-name" required>
            <Input
              id="prize-name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ej: Licuadora Oster 2 Vel."
              required
              className="min-h-[44px]"
            />
          </Field>

          <div className="relative">
            <CompactFieldRow
              label="Categoría"
              icon={<Tag className="h-4 w-4 text-primary" />}
              onClick={() => {
                setCategorySearch("");
                setShowCategoryPopover((prev) => !prev);
              }}
            >
              <button
                type="button"
                id="prize-cat"
                aria-label="Categoría del premio"
                aria-haspopup="listbox"
                aria-expanded={showCategoryPopover}
                onClick={(e) => {
                  e.stopPropagation();
                  setCategorySearch("");
                  setShowCategoryPopover((prev) => !prev);
                }}
                className="inline-flex min-h-[44px] items-center justify-end gap-1.5 text-xs font-bold text-foreground min-w-0 max-w-full cursor-pointer"
              >
                <span className="truncate">{formCategory || "General"}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted transition-transform duration-150",
                    showCategoryPopover && "rotate-180 text-primary",
                  )}
                  aria-hidden="true"
                />
              </button>
            </CompactFieldRow>

            {showCategoryPopover ? (
              <SearchableListPopover
                title="Categoría del premio"
                closeAriaLabel="Cerrar selector de categoría"
                listboxAriaLabel="Categorías de premios"
                searchPlaceholder="Buscar o crear categoría…"
                searchAriaLabel="Buscar categoría"
                searchValue={categorySearch}
                onSearchChange={setCategorySearch}
                options={categoryOptions}
                selectedId={formCategory}
                emptyLabel="Sin coincidencias"
                onSelect={(id) => {
                  setFormCategory(id);
                  setShowCategoryPopover(false);
                }}
                onClose={() => setShowCategoryPopover(false)}
                className="left-0 right-0 sm:w-full"
                footerAction={
                  categorySearch.trim() && !hasExactCategoryMatch ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await addCategory(categorySearch.trim());
                        setCategorySearch("");
                        setShowCategoryPopover(false);
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Agregar categoría «{categorySearch.trim()}»
                      </span>
                    </button>
                  ) : undefined
                }
              />
            ) : null}
          </div>

          {trackStock && !editingPrize ? (
            <Field label="Stock inicial" htmlFor="prize-stock">
              <Input
                id="prize-stock"
                type="number"
                step="1"
                min="0"
                value={formInitialStock}
                onChange={(e) => setFormInitialStock(e.target.value)}
                className="min-h-[44px] font-mono tabular-nums"
              />
            </Field>
          ) : null}

          <Field label="Descripción (opcional)" htmlFor="prize-desc">
            <Textarea
              id="prize-desc"
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Detalles o especificaciones del premio..."
            />
          </Field>

          <label className="flex items-center gap-3 min-h-[44px] text-xs font-semibold text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={formActive}
              onChange={(e) => setFormActive(e.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            <span>Premio activo para canjes</span>
          </label>

          <FormActionBar
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Guardar"
            loading={savingPrize}
            onCancel={() => setPrizeModalOpen(false)}
            className="pt-2 border-t border-border/50"
          />
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={Boolean(stockModalPrize)}
        onClose={() => setStockModalPrize(null)}
        title={`Mover stock — ${stockModalPrize?.nombre ?? ""}`}
      >
        <form onSubmit={(e) => void handleSaveStockMovement(e)} className="flex flex-col gap-3.5">
          {stockError ? (
            <p className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">
              {stockError}
            </p>
          ) : null}

          <p className="text-xs text-muted">
            Stock actual:{" "}
            <strong className="font-mono text-foreground">
              {formatNumber(stockModalPrize?.stock_actual ?? 0)}
            </strong>{" "}
            unidades.
          </p>

          <Field label="Tipo de movimiento" htmlFor="prize-mov-type">
            <Select
              id="prize-mov-type"
              value={stockMoveType}
              onChange={(e) => setStockMoveType(e.target.value as "entrada" | "ajuste")}
              className="min-h-[44px]"
            >
              <option value="entrada">Entrada (compra / reposición)</option>
              <option value="ajuste">Ajuste manual (+ o -)</option>
            </Select>
          </Field>

          <Field
            label="Cantidad"
            htmlFor="prize-mov-qty"
            hint={
              stockMoveType === "ajuste"
                ? "Usa valores negativos para descontar merma o daño."
                : undefined
            }
          >
            <Input
              id="prize-mov-qty"
              type="number"
              step="1"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              className="min-h-[44px] font-mono tabular-nums"
            />
          </Field>

          <Field label="Notas (opcional)" htmlFor="prize-mov-notes">
            <Textarea
              id="prize-mov-notes"
              rows={2}
              value={stockNotes}
              onChange={(e) => setStockNotes(e.target.value)}
              placeholder="Ej: Reposición de inventario de mayo..."
            />
          </Field>

          <FormActionBar
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Guardar"
            loading={savingStock}
            onCancel={() => setStockModalPrize(null)}
            className="pt-2 border-t border-border/50"
          />
        </form>
      </Modal>

      {/* Delete Prize Modal */}
      <Modal
        open={Boolean(prizeToDelete)}
        onClose={() => setPrizeToDelete(null)}
        title="Eliminar premio"
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft/60 p-3 text-danger">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden />
            <div className="flex flex-col gap-1">
              <span className="font-bold text-sm">¿Eliminar {prizeToDelete?.nombre}?</span>
              <p className="text-muted leading-relaxed">
                El premio dejará de estar disponible para nuevos canjes o cargas. Los canjes
                históricos conservarán su registro.
              </p>
            </div>
          </div>

          <FormActionBar
            submitType="button"
            submitVariant="danger"
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Eliminar"
            loading={deletingPrize}
            onCancel={() => setPrizeToDelete(null)}
            onSubmit={() => void handleConfirmDeletePrize()}
          />
        </div>
      </Modal>

      {/* Manage Prize Categories Modal */}
      <Modal
        open={categoriesModalOpen}
        onClose={() => {
          setCategoriesModalOpen(false);
          setEditingCategory(null);
        }}
        title="Categorías de premios"
      >
        <div className="flex flex-col gap-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newCategoryName.trim() || busyCategory) return;
              setBusyCategory(true);
              try {
                await addCategory(newCategoryName.trim());
                setNewCategoryName("");
              } finally {
                setBusyCategory(false);
              }
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nueva categoría (ej: Cocina, Escolar…)"
              aria-label="Nueva categoría de premio"
              className="flex-1 min-w-0 min-h-[44px]"
            />
            <Button
              type="submit"
              size="md"
              disabled={!newCategoryName.trim() || busyCategory}
              className="min-h-[44px] shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Agregar
            </Button>
          </form>

          <ul className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5">
            {categories.map((cat) => {
              const count = prizeCountByCategory.get(cat) ?? 0;
              const isEditingCat = editingCategory === cat;
              const isDefaultGeneral = cat.toLowerCase() === "general";

              return (
                <li
                  key={cat}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-surface-muted/30 px-3 py-2"
                >
                  {isEditingCat ? (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <Input
                        value={editingCategoryValue}
                        onChange={(e) => setEditingCategoryValue(e.target.value)}
                        aria-label={`Nuevo nombre para ${cat}`}
                        className="h-10 min-h-[40px] text-xs flex-1 min-w-0"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={!editingCategoryValue.trim() || busyCategory}
                        onClick={async () => {
                          setBusyCategory(true);
                          try {
                            await renameCategory(cat, editingCategoryValue.trim());
                            setEditingCategory(null);
                          } finally {
                            setBusyCategory(false);
                          }
                        }}
                        aria-label="Guardar categoría"
                        className="min-h-[40px] min-w-[40px] p-0"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingCategory(null)}
                        aria-label="Cancelar edición de categoría"
                        className="min-h-[40px] min-w-[40px] p-0"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {cat}
                        </span>
                        <Badge tone="neutral" size="sm" className="shrink-0 font-mono">
                          {count}
                        </Badge>
                      </div>
                      {!isDefaultGeneral ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyCategory}
                            onClick={() => {
                              setEditingCategory(cat);
                              setEditingCategoryValue(cat);
                            }}
                            aria-label={`Renombrar categoría ${cat}`}
                            className="min-h-[40px] min-w-[40px] p-0"
                          >
                            <Edit2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyCategory}
                            onClick={async () => {
                              setBusyCategory(true);
                              try {
                                await deleteCategory(cat);
                              } finally {
                                setBusyCategory(false);
                              }
                            }}
                            aria-label={`Eliminar categoría ${cat}`}
                            className="min-h-[40px] min-w-[40px] p-0 text-danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </Modal>
    </div>
  );
}
