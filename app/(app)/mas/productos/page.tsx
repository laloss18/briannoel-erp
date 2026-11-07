"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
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
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { formatUsd } from "@/lib/utils/format";
import { useSession } from "@/lib/session/session-provider";
import type { Product } from "@/types";

export default function GestionProductosPage() {
  const router = useRouter();
  const { user } = useSession();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | "activos" | "inactivos">("todos");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCashPrice, setFormCashPrice] = useState("");
  const [formCreditPrice, setFormCreditPrice] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === "admin" || user?.role === "owner";

  useEffect(() => {
    async function loadProducts() {
      try {
        const provider = getDataProvider();
        const list = await provider.listProductos();
        setProducts(list);
      } catch (err) {
        console.error("Error loading products:", err);
      } finally {
        setLoading(false);
      }
    }
    void loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (statusFilter === "activos" && !p.activo) return false;
      if (statusFilter === "inactivos" && p.activo) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const matchesName = p.nombre.toLowerCase().includes(q);
        const matchesSku = p.sku.toLowerCase().includes(q);
        if (!matchesName && !matchesSku) return false;
      }
      return true;
    });
  }, [products, searchText, statusFilter]);

  function openCreateModal() {
    setEditingProduct(null);
    setFormName("");
    setFormSku("");
    setFormDescription("");
    setFormCashPrice("2.00");
    setFormCreditPrice("2.00");
    setFormActive(true);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(p: Product) {
    setEditingProduct(p);
    setFormName(p.nombre);
    setFormSku(p.sku);
    setFormDescription(p.descripcion ?? "");
    setFormCashPrice(String(p.precio_base_contado));
    setFormCreditPrice(String(p.precio_base_credito));
    setFormActive(p.activo);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError("El nombre del producto es obligatorio.");
      return;
    }
    if (!formSku.trim()) {
      setFormError("El código o SKU es obligatorio.");
      return;
    }
    const cashPrice = parseFloat(formCashPrice);
    const creditPrice = parseFloat(formCreditPrice);
    if (isNaN(cashPrice) || cashPrice <= 0) {
      setFormError("El precio base de contado debe ser un monto mayor a 0.");
      return;
    }
    if (isNaN(creditPrice) || creditPrice <= 0) {
      setFormError("El precio base de crédito debe ser un monto mayor a 0.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const provider = getDataProvider();
      if (editingProduct) {
        const updated = await provider.updateProducto(editingProduct.id, {
          nombre: formName.trim(),
          sku: formSku.trim().toUpperCase(),
          descripcion: formDescription.trim() || null,
          precio_base_contado: cashPrice,
          precio_base_credito: creditPrice,
          activo: formActive,
        });
        setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await provider.createProducto({
          nombre: formName.trim(),
          sku: formSku.trim().toUpperCase(),
          descripcion: formDescription.trim() || null,
          precio_base_contado: cashPrice,
          precio_base_credito: creditPrice,
          activo: formActive,
        });
        setProducts((prev) => [...prev, created]);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Error al guardar el producto.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActiveStatus(p: Product) {
    try {
      const provider = getDataProvider();
      const updated = await provider.updateProducto(p.id, { activo: !p.activo });
      setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      console.error("Error toggling product status:", err);
    }
  }

  async function handleConfirmDelete() {
    if (!productToDelete) return;
    setDeleting(true);
    try {
      const provider = getDataProvider();
      await provider.deleteProducto(productToDelete.id);
      setProducts((prev) => prev.filter((item) => item.id !== productToDelete.id));
      setProductToDelete(null);
    } catch (err) {
      console.error("Error deleting product:", err);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <LoadingScreen label="Cargando catálogo de productos..." />;

  if (!isAdmin) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Catálogo de Productos" />
        <Card className="p-4 text-center">
          <p className="text-sm text-muted">
            Solo el Dueño o Administrador tienen permisos para gestionar el catálogo de productos.
          </p>
          <Button className="mt-3" onClick={() => router.push("/mas")}>
            Volver a Más
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-10 w-10 p-0 text-muted hover:text-foreground"
          onClick={() => router.push("/mas")}
          aria-label="Volver al menú Más"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Button>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Configuración comercial
        </span>
      </div>

      <PageHeader
        title="Catálogo de Productos"
        subtitle={`${products.length} ${products.length === 1 ? "producto registrado" : "productos registrados"} · Multi-catálogo`}
        action={
          <Button size="sm" onClick={openCreateModal} className="min-h-11 font-bold">
            <Plus className="h-4 w-4" aria-hidden />
            Nuevo Producto
          </Button>
        }
      />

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
            className="pl-9 text-xs"
            aria-label="Buscar productos"
          />
        </div>
        <div className="flex gap-1.5 p-1 bg-surface-muted rounded-xl border border-border/60">
          <button
            type="button"
            onClick={() => setStatusFilter("todos")}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === "todos"
                ? "bg-surface text-foreground shadow-2xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("activos")}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === "activos"
                ? "bg-surface text-foreground shadow-2xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            Activos
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("inactivos")}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === "inactivos"
                ? "bg-surface text-foreground shadow-2xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            Inactivos
          </button>
        </div>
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
              <Button onClick={openCreateModal}>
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
                <Card className="flex flex-col justify-between p-4 gap-3 hover:border-primary/40 transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary mt-0.5">
                        <Package className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="truncate text-base font-bold text-foreground">
                            {p.nombre}
                          </span>
                          <span className="font-mono text-xs font-black text-primary bg-primary-soft px-2 py-0.5 rounded-md border border-primary/25 tracking-wide">
                            {p.sku}
                          </span>
                        </div>
                        {p.descripcion ? (
                          <p className="text-xs text-muted line-clamp-2 mt-1 leading-relaxed">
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
                      className="-mr-1 -mt-1 shrink-0"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col">
                        <span className="text-[11px] uppercase font-bold text-muted">Contado</span>
                        <span className="font-bold text-foreground sm:text-sm">
                          {formatUsd(p.precio_base_contado)}
                        </span>
                      </div>
                      <div className="h-6 w-px bg-border/80" />
                      <div className="flex flex-col">
                        <span className="text-[11px] uppercase font-bold text-muted">Crédito</span>
                        <span className="font-bold text-primary sm:text-sm">
                          {formatUsd(p.precio_base_credito)}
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
        titulo={editingProduct ? "Editar Producto" : "Nuevo Producto"}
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
            />
          </Field>

          <Field label="Código / SKU" htmlFor="prod-sku" required hint="Identificador único en catálogo">
            <Input
              id="prod-sku"
              value={formSku}
              onChange={(e) => setFormSku(e.target.value)}
              placeholder="Ej: GTO-90"
              required
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Precio base Contado (USD)" htmlFor="prod-precio-contado" required>
              <Input
                id="prod-precio-contado"
                type="number"
                step="0.01"
                min="0.01"
                value={formCashPrice}
                onChange={(e) => setFormCashPrice(e.target.value)}
                placeholder="2.00"
                required
              />
            </Field>

            <Field label="Precio base Crédito (USD)" htmlFor="prod-precio-credito" required>
              <Input
                id="prod-precio-credito"
                type="number"
                step="0.01"
                min="0.01"
                value={formCreditPrice}
                onChange={(e) => setFormCreditPrice(e.target.value)}
                placeholder="2.00"
                required
              />
            </Field>
          </div>

          <Field label="Descripción o presentación (opcional)" htmlFor="prod-descripcion">
            <Textarea
              id="prod-descripcion"
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Ej: Empaque individual de 90g, caja de 24 paquetes"
            />
          </Field>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={formActive}
              onChange={(e) => setFormActive(e.target.checked)}
              className="h-4 w-4 rounded text-primary focus:ring-primary/25 cursor-pointer"
            />
            <span>Producto disponible para la venta (Activo)</span>
          </label>

          <div className="flex gap-2 pt-2 border-t border-border/50">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" className="flex-1" disabled={saving}>
              {saving ? "Guardando..." : editingProduct ? "Actualizar" : "Crear Producto"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(productToDelete)}
        titulo="Eliminar Producto"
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

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setProductToDelete(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              className="flex-1"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? "Eliminando..." : "Sí, eliminar producto"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
