"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Edit2,
  Package,
  Plus,
  Power,
  Search,
  Trash2,
} from "lucide-react";
import { CardMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { IdChip } from "@/components/ui/id-chip";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { CardGridSkeleton, Skeleton } from "@/components/ui/skeleton";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { usePrizesPage } from "@/lib/hooks/use-prizes-page";
import { useProductsPage } from "@/lib/hooks/use-products-page";

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);
const PrizesCatalogSection = dynamic(
  () => import("@/components/prizes/prizes-catalog-section").then((m) => m.PrizesCatalogSection),
  { ssr: false },
);

export default function GestionProductosPage() {
  const router = useRouter();
  const { formatRef } = useCurrencyRef();
  const [catalogTab, setCatalogTab] = useState<"productos" | "premios">(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "premios") return "premios";
    }
    return "productos";
  });
  const prizesState = usePrizesPage();
  const {
    isAdmin,
    products,
    loading,
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    filteredProducts,
    modalOpen,
    setModalOpen,
    editingProduct,
    formName,
    setFormName,
    formSku,
    setFormSku,
    formDescription,
    setFormDescription,
    formCashPrice,
    setFormCashPrice,
    formCreditPrice,
    setFormCreditPrice,
    formPrizePrice,
    setFormPrizePrice,
    formActive,
    setFormActive,
    saving,
    formError,
    openCreateModal,
    openEditModal,
    handleSaveProduct,
    toggleActiveStatus,
    productToDelete,
    setProductToDelete,
    deleting,
    handleConfirmDelete,
  } = useProductsPage();

  const canViewAny = isAdmin || prizesState.canView;
  const activeSection: "productos" | "premios" = isAdmin ? catalogTab : "premios";
  const isInitialLoading = activeSection === "productos" ? loading : prizesState.loading;

  if (isInitialLoading && canViewAny) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Catálogo" subtitle="Cargando catálogo..." />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Skeleton className="h-11 sm:col-span-2 rounded-xl" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
        <CardGridSkeleton count={4} />
      </div>
    );
  }

  if (!canViewAny) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Catálogo" />
        <Card className="p-6 text-center">
          <p className="text-sm text-muted">
            No tienes permisos para consultar el catálogo de productos y premios.
          </p>
          <Button
            className="mt-4 min-h-[44px]"
            onClick={() => router.push("/")}
          >
            Volver al inicio
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={isAdmin ? "Catálogo" : "Catálogo de Premios"}
        subtitle={
          activeSection === "productos"
            ? `${products.length} ${products.length === 1 ? "producto registrado" : "productos registrados"} · Multi-catálogo`
            : `${prizesState.prizes.length} ${prizesState.prizes.length === 1 ? "premio registrado" : "premios registrados"}`
        }
        action={
          activeSection === "productos" ? (
            isAdmin ? (
              <Button size="sm" onClick={openCreateModal} className="min-h-[44px] font-bold">
                <Plus className="h-4 w-4" aria-hidden />
                Nuevo Producto
              </Button>
            ) : undefined
          ) : prizesState.canManage ? (
            <Button
              size="sm"
              onClick={prizesState.openCreateModal}
              className="min-h-[44px] font-bold"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Nuevo Premio
            </Button>
          ) : undefined
        }
      />

      {isAdmin ? (
        <div className="w-full sm:w-fit">
          <CapsuleToggle<"productos" | "premios">
            ariaLabel="Sección del catálogo"
            value={activeSection}
            onChange={setCatalogTab}
            className="w-full sm:w-auto [&_button]:flex-1 sm:[&_button]:flex-initial [&_button]:min-h-[44px] sm:[&_button]:min-h-[38px]"
            options={[
              { value: "productos", label: "Productos" },
              { value: "premios", label: "Premios" },
            ]}
          />
        </div>
      ) : null}

      {activeSection === "premios" ? (
        <PrizesCatalogSection state={prizesState} />
      ) : (
        <>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Buscar por nombre de producto o SKU..."
            className="pl-9 text-xs min-h-[44px]"
            aria-label="Buscar productos"
          />
        </div>
        <CapsuleToggle
          value={statusFilter}
          onChange={setStatusFilter}
          size="md"
          fullWidth
          className="[&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
          options={[
            { value: "todos", label: "Todos" },
            { value: "activos", label: "Activos" },
            { value: "inactivos", label: "Inactivos" },
          ]}
        />
      </div>

      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title={searchText || statusFilter !== "todos" ? "Sin resultados" : "No hay productos registrados"}
          description={
            searchText || statusFilter !== "todos"
              ? "Prueba cambiando el término de búsqueda o el filtro de estado."
              : "Registra los productos que formarán parte de tu catálogo de ventas."
          }
          action={
            !searchText && statusFilter === "todos" ? (
              <Button onClick={openCreateModal} className="min-h-[44px]">
                <Plus className="h-4 w-4" aria-hidden />
                Registrar primer producto
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredProducts.map((p) => {
            return (
              <li key={p.id}>
                <Card className="flex flex-col justify-between p-4 gap-3 hover:border-border-strong hover:bg-surface-hover transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary mt-0.5">
                        <Package className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1 gap-1">
                        <span className="text-base font-bold text-foreground leading-snug break-words">
                          {p.nombre}
                        </span>
                        <IdChip tone="primary" className="font-mono tracking-wide w-fit">
                          {p.sku}
                        </IdChip>
                        {p.descripcion ? (
                          <p className="text-xs text-muted line-clamp-2 mt-0.5 leading-relaxed">
                            {p.descripcion}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <CardMenu
                      items={[
                        {
                          key: "editar",
                          label: "Editar",
                          icon: Edit2,
                          ariaLabel: `Editar producto ${p.nombre}`,
                          onSelect: () => openEditModal(p),
                        },
                        {
                          key: "alternar_activo",
                          label: p.activo ? "Desactivar" : "Activar",
                          icon: Power,
                          ariaLabel: p.activo ? `Desactivar producto ${p.nombre}` : `Activar producto ${p.nombre}`,
                          onSelect: () => void toggleActiveStatus(p),
                        },
                        {
                          key: "eliminar",
                          label: "Eliminar",
                          icon: Trash2,
                          tone: "danger",
                          ariaLabel: `Eliminar producto ${p.nombre}`,
                          onSelect: () => setProductToDelete(p),
                        },
                      ]}
                      className="h-11 w-11 min-h-[44px] min-w-[44px] -mr-1.5 -mt-1.5 shrink-0"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col">
                        <span className="text-xs uppercase font-bold text-muted">Contado</span>
                        <span className="font-mono font-bold tabular-nums text-foreground sm:text-sm">
                          {formatRef(p.precio_base_contado, 4)}
                        </span>
                      </div>
                      <div className="h-6 w-px bg-border" />
                      <div className="flex flex-col">
                        <span className="text-xs uppercase font-bold text-muted">Crédito</span>
                        <span className="font-mono font-bold tabular-nums text-primary sm:text-sm">
                          {formatRef(p.precio_base_credito, 4)}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs uppercase font-bold text-muted">Con premio</span>
                        <span className="font-mono font-bold tabular-nums text-success sm:text-sm">
                          {formatRef(p.precio_base_credito_premio ?? 2, 4)}
                        </span>
                      </div>
                    </div>

                    <div>
                      {p.activo ? (
                        <Badge tone="success" size="sm">
                          <CheckCircle2 className="h-3 w-3 mr-1 inline-block" aria-hidden />
                          Activo
                        </Badge>
                      ) : (
                        <Badge tone="neutral" size="sm">
                          Inactivo
                        </Badge>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={modalOpen}
        title={editingProduct ? "Editar Producto" : "Nuevo Producto"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveProduct(e)} className="flex flex-col gap-4">
          {formError ? (
            <div className="rounded-xl bg-danger-soft p-3 text-xs text-danger font-medium">
              {formError}
            </div>
          ) : null}

          <Field label="Nombre del producto" htmlFor="prod-nombre" required>
            <Input
              id="prod-nombre"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ej: Galletas Trigo de Oro 90g"
              required
              className="min-h-[44px]"
            />
          </Field>

          <Field label="Código / SKU" htmlFor="prod-sku" required hint="Identificador único en catálogo">
            <Input
              id="prod-sku"
              value={formSku}
              onChange={(e) => setFormSku(e.target.value)}
              placeholder="Ej: GTO-90"
              required
              className="min-h-[44px]"
            />
          </Field>

          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Contado (USD)" htmlFor="prod-precio-contado" required>
                <Input
                  id="prod-precio-contado"
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  min="0.0001"
                  value={formCashPrice}
                  onChange={(e) => setFormCashPrice(e.target.value)}
                  placeholder="1.7500"
                  required
                  className="min-h-[44px] font-mono tabular-nums"
                />
              </Field>

              <Field label="Crédito normal (USD)" htmlFor="prod-precio-credito" required>
                <Input
                  id="prod-precio-credito"
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  min="0.0001"
                  value={formCreditPrice}
                  onChange={(e) => setFormCreditPrice(e.target.value)}
                  placeholder="1.4285"
                  required
                  className="min-h-[44px] font-mono tabular-nums"
                />
              </Field>

              <Field label="Crédito premio (USD)" htmlFor="prod-precio-premio" required>
                <Input
                  id="prod-precio-premio"
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  min="0.0001"
                  value={formPrizePrice}
                  onChange={(e) => setFormPrizePrice(e.target.value)}
                  placeholder="2.0000"
                  required
                  className="min-h-[44px] font-mono tabular-nums"
                />
              </Field>
            </div>
            <p className="text-xs text-muted">
              Puedes ingresar hasta 4 decimales por unidad (ej: 1.4285).
            </p>
          </div>

          <Field label="Descripción o presentación (opcional)" htmlFor="prod-descripcion">
            <Textarea
              id="prod-descripcion"
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Ej: Empaque individual de 90g, presentación de 24 paquetes"
            />
          </Field>

          <label className="flex items-center gap-3 min-h-[44px] text-xs font-semibold text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={formActive}
              onChange={(e) => setFormActive(e.target.checked)}
              className="h-5 w-5 rounded text-primary focus:ring-primary/25 cursor-pointer"
            />
            <span>Producto disponible para la venta (Activo)</span>
          </label>

          <FormActionBar
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Guardar"
            loading={saving}
            onCancel={() => setModalOpen(false)}
            className="pt-2 border-t border-border/50"
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(productToDelete)}
        title="Eliminar Producto"
        onClose={() => setProductToDelete(null)}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft/60 p-3 text-danger">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden />
            <div className="flex flex-col gap-1">
              <span className="font-bold text-sm">
                ¿Eliminar {productToDelete?.nombre}?
              </span>
              <p className="text-muted leading-relaxed">
                El producto dejará de estar disponible para nuevos pedidos. Los pedidos históricos y movimientos de inventario existentes preservarán su registro intacto.
              </p>
            </div>
          </div>

          <FormActionBar
            submitType="button"
            submitVariant="danger"
            size="md"
            cancelLabel="Cancelar"
            submitLabel="Eliminar"
            loading={deleting}
            onCancel={() => setProductToDelete(null)}
            onSubmit={() => void handleConfirmDelete()}
            className="pt-2"
          />
        </div>
      </Modal>
        </>
      )}
    </div>
  );
}
