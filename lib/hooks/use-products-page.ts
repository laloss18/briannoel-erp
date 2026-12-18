"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { useSession } from "@/lib/session/session-provider";
import { hasAtMostDecimals, roundUnitPrice, type Product, type Profile } from "@/types";

export type ProductStatusFilter = "todos" | "activos" | "inactivos";

export interface UseProductsPageReturn {
  user: Profile | null;
  isAdmin: boolean;
  canManage: boolean;
  products: Product[];
  loading: boolean;
  error: string | null;

  // Filter & Search
  searchText: string;
  setSearchText: (value: string) => void;
  statusFilter: ProductStatusFilter;
  setStatusFilter: (value: ProductStatusFilter) => void;
  filteredProducts: Product[];
  activeFiltersCount: number;
  clearFilters: () => void;

  // Create / Edit modal & form
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  editingProduct: Product | null;
  setEditingProduct: (product: Product | null) => void;
  formName: string;
  setFormName: (value: string) => void;
  formSku: string;
  setFormSku: (value: string) => void;
  formDescription: string;
  setFormDescription: (value: string) => void;
  formCashPrice: string;
  setFormCashPrice: (value: string) => void;
  formCreditPrice: string;
  setFormCreditPrice: (value: string) => void;
  formPrizePrice: string;
  setFormPrizePrice: (value: string) => void;
  formActive: boolean;
  setFormActive: (value: boolean) => void;
  saving: boolean;
  formError: string | null;
  setFormError: (error: string | null) => void;
  openCreateModal: () => void;
  openEditModal: (product: Product) => void;
  closeModal: () => void;
  handleSaveProduct: (e?: React.FormEvent) => Promise<Product | null>;

  // Status toggle
  toggleActiveStatus: (product: Product) => Promise<Product | null>;

  // Delete modal & action
  productToDelete: Product | null;
  setProductToDelete: (product: Product | null) => void;
  deleting: boolean;
  deleteError: string | null;
  setDeleteError: (error: string | null) => void;
  handleConfirmDelete: () => Promise<boolean>;

  // Data reload
  loadProducts: () => Promise<void>;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Encapsulates catalog loading, search, status filtering, product CRUD operations,
 * and FAB speed dial integration for the product catalog page (`/mas/productos`).
 */
export function useProductsPage(initialUser?: Profile | null): UseProductsPageReturn {
  const session = useSession();
  const user = initialUser !== undefined ? initialUser : session.user;

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState("");
  const deferredSearchText = useDeferredValue(searchText);
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>("todos");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCashPrice, setFormCashPrice] = useState("1.75");
  const [formCreditPrice, setFormCreditPrice] = useState("1.4285");
  const [formPrizePrice, setFormPrizePrice] = useState("2.00");
  const [formActive, setFormActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openCreateModalRef = useRef<() => void>(() => {});

  const isAdmin = user?.role === "admin" || user?.role === "owner";
  const canManage = isAdmin;

  async function loadProducts() {
    setError(null);
    try {
      const provider = getDataProvider();
      const list = await provider.listProductos();
      setProducts(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error al cargar los productos.";
      setError(message);
      console.error("Error loading products:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    provider
      .listProductos()
      .then((list) => {
        if (!active) return;
        setProducts(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("Error loading products:", err);
        setError(err instanceof Error ? err.message : "Error al cargar los productos.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // FAB Speed Dial integration ("fab-productos-action")
  useEffect(() => {
    function handleFabAction(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (
        custom.detail?.action === "nuevo-producto" ||
        custom.detail?.action === "nuevo" ||
        custom.detail?.action === "crear"
      ) {
        openCreateModalRef.current();
      }
    }
    window.addEventListener("fab-productos-action", handleFabAction);
    return () => window.removeEventListener("fab-productos-action", handleFabAction);
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (statusFilter === "activos" && !p.activo) return false;
      if (statusFilter === "inactivos" && p.activo) return false;
      if (deferredSearchText.trim()) {
        const q = deferredSearchText.trim().toLowerCase();
        const matchesName = p.nombre.toLowerCase().includes(q);
        const matchesSku = p.sku.toLowerCase().includes(q);
        if (!matchesName && !matchesSku) return false;
      }
      return true;
    });
  }, [products, deferredSearchText, statusFilter]);

  const activeFiltersCount = (statusFilter !== "todos" ? 1 : 0) + (searchText.trim() ? 1 : 0);

  function clearFilters() {
    setSearchText("");
    setStatusFilter("todos");
  }

  function openCreateModal() {
    setEditingProduct(null);
    setFormName("");
    setFormSku("");
    setFormDescription("");
    setFormCashPrice("1.75");
    setFormCreditPrice("1.4285");
    setFormPrizePrice("2.00");
    setFormActive(true);
    setFormError(null);
    setModalOpen(true);
  }

  useEffect(() => {
    openCreateModalRef.current = openCreateModal;
  });

  function openEditModal(p: Product) {
    setEditingProduct(p);
    setFormName(p.nombre);
    setFormSku(p.sku);
    setFormDescription(p.descripcion ?? "");
    setFormCashPrice(String(p.precio_base_contado));
    setFormCreditPrice(String(p.precio_base_credito));
    setFormPrizePrice(String(p.precio_base_credito_premio ?? 2.0));
    setFormActive(p.activo);
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setFormError(null);
  }

  async function handleSaveProduct(e?: React.FormEvent): Promise<Product | null> {
    if (e) e.preventDefault();
    if (!formName.trim()) {
      setFormError("El nombre del producto es obligatorio.");
      return null;
    }
    if (!formSku.trim()) {
      setFormError("El código o SKU es obligatorio.");
      return null;
    }
    const cashPrice = Number(formCashPrice.trim().replace(",", "."));
    const creditPrice = Number(formCreditPrice.trim().replace(",", "."));
    const prizePrice = Number(formPrizePrice.trim().replace(",", "."));
    if (!Number.isFinite(cashPrice) || cashPrice <= 0) {
      setFormError("El precio base de contado debe ser un monto mayor a 0.");
      return null;
    }
    if (!hasAtMostDecimals(formCashPrice, 4)) {
      setFormError("El precio base de contado puede tener hasta 4 decimales.");
      return null;
    }
    if (!Number.isFinite(creditPrice) || creditPrice <= 0) {
      setFormError("El precio base de crédito debe ser un monto mayor a 0.");
      return null;
    }
    if (!hasAtMostDecimals(formCreditPrice, 4)) {
      setFormError("El precio base de crédito puede tener hasta 4 decimales.");
      return null;
    }
    if (!Number.isFinite(prizePrice) || prizePrice <= 0) {
      setFormError("El precio crédito con premio debe ser un monto mayor a 0.");
      return null;
    }
    if (!hasAtMostDecimals(formPrizePrice, 4)) {
      setFormError("El precio crédito con premio puede tener hasta 4 decimales.");
      return null;
    }
    const normalizedCashPrice = roundUnitPrice(cashPrice);
    const normalizedCreditPrice = roundUnitPrice(creditPrice);
    const normalizedPrizePrice = roundUnitPrice(prizePrice);

    setSaving(true);
    setFormError(null);
    try {
      const provider = getDataProvider();
      let savedProduct: Product;
      if (editingProduct) {
        savedProduct = await provider.updateProducto(editingProduct.id, {
          nombre: formName.trim(),
          sku: formSku.trim().toUpperCase(),
          descripcion: formDescription.trim() || null,
          precio_base_contado: normalizedCashPrice,
          precio_base_credito: normalizedCreditPrice,
          precio_base_credito_premio: normalizedPrizePrice,
          activo: formActive,
        });
        setProducts((prev) =>
          prev.map((item) => (item.id === savedProduct.id ? savedProduct : item)),
        );
      } else {
        savedProduct = await provider.createProducto({
          nombre: formName.trim(),
          sku: formSku.trim().toUpperCase(),
          descripcion: formDescription.trim() || null,
          precio_base_contado: normalizedCashPrice,
          precio_base_credito: normalizedCreditPrice,
          precio_base_credito_premio: normalizedPrizePrice,
          activo: formActive,
        });
        setProducts((prev) => [...prev, savedProduct]);
      }
      setModalOpen(false);
      return savedProduct;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al guardar el producto.";
      setFormError(msg);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function toggleActiveStatus(p: Product): Promise<Product | null> {
    try {
      const provider = getDataProvider();
      const updated = await provider.updateProducto(p.id, { activo: !p.activo });
      setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      return updated;
    } catch (err) {
      console.error("Error toggling product status:", err);
      return null;
    }
  }

  async function handleConfirmDelete(): Promise<boolean> {
    if (!productToDelete) return false;
    setDeleting(true);
    setDeleteError(null);
    try {
      const provider = getDataProvider();
      await provider.deleteProducto(productToDelete.id);
      setProducts((prev) => prev.filter((item) => item.id !== productToDelete.id));
      setProductToDelete(null);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al eliminar el producto.";
      setDeleteError(msg);
      console.error("Error deleting product:", err);
      return false;
    } finally {
      setDeleting(false);
    }
  }

  return {
    user,
    isAdmin,
    canManage,
    products,
    loading,
    error,
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    filteredProducts,
    activeFiltersCount,
    clearFilters,
    modalOpen,
    setModalOpen,
    editingProduct,
    setEditingProduct,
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
    setFormError,
    openCreateModal,
    openEditModal,
    closeModal,
    handleSaveProduct,
    toggleActiveStatus,
    productToDelete,
    setProductToDelete,
    deleting,
    deleteError,
    setDeleteError,
    handleConfirmDelete,
    loadProducts,
    reload: loadProducts,
    refresh: loadProducts,
  };
}
