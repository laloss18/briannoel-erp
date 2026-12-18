"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { buildAppConfig } from "@/lib/domain/config";
import {
  canDeletePrize,
  canManagePrizesCatalog,
  canViewPrizesCatalog,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import type {
  Customer,
  Prize,
  PrizeRedemption,
  PrizeStockMovement,
  Profile,
} from "@/types";

export type PrizesTab = "catalogo" | "movimientos" | "canjes";

const DEFAULT_PRIZE_CATEGORIES = ["Electrodomésticos", "Hogar", "Tecnología", "General"];
const PRIZE_CATEGORIES_CONFIG_KEY = "categorias_premios";

function parseStoredCategories(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw.trim()) return DEFAULT_PRIZE_CATEGORIES;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim());
      return cleaned.length > 0 ? cleaned : DEFAULT_PRIZE_CATEGORIES;
    }
  } catch {
    // Fallback to defaults if malformed
  }
  return DEFAULT_PRIZE_CATEGORIES;
}

export function usePrizesPage(initialUser?: Profile | null) {
  const session = useSession();
  const user = initialUser !== undefined ? initialUser : session.user;

  const canManage = user ? canManagePrizesCatalog(user.role) : false;
  const canDelete = user ? canDeletePrize(user.role) : false;
  const canView = user ? canViewPrizesCatalog(user.role) : false;

  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [movements, setMovements] = useState<PrizeStockMovement[]>([]);
  const [redemptions, setRedemptions] = useState<PrizeRedemption[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(Boolean(user && canView));
  const [trackStock, setTrackStock] = useState(false);
  const [togglingTrackStock, setTogglingTrackStock] = useState(false);
  const [storedCategories, setStoredCategories] = useState<string[]>(DEFAULT_PRIZE_CATEGORIES);
  const [activeTab, setActiveTab] = useState<PrizesTab>("catalogo");
  const [searchText, setSearchText] = useState("");
  const deferredSearchText = useDeferredValue(searchText);

  // Create / Edit Prize modal
  const [prizeModalOpen, setPrizeModalOpen] = useState(false);
  const [editingPrize, setEditingPrize] = useState<Prize | null>(null);
  const [formName, setFormName] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formCategory, setFormCategory] = useState("Electrodomésticos");
  const [formDescription, setFormDescription] = useState("");
  const [formCost, setFormCost] = useState("20.00");
  const [formInitialStock, setFormInitialStock] = useState("0");
  const [formActive, setFormActive] = useState(true);
  const [savingPrize, setSavingPrize] = useState(false);
  const [prizeFormError, setPrizeFormError] = useState<string | null>(null);

  // Stock Movement modal
  const [stockModalPrize, setStockModalPrize] = useState<Prize | null>(null);
  const [stockMoveType, setStockMoveType] = useState<"entrada" | "ajuste">("entrada");
  const [stockQty, setStockQty] = useState("1");
  const [stockNotes, setStockNotes] = useState("");
  const [savingStock, setSavingStock] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);

  // Delete Prize modal
  const [prizeToDelete, setPrizeToDelete] = useState<Prize | null>(null);
  const [deletingPrize, setDeletingPrize] = useState(false);

  const reload = useCallback(async () => {
    const provider = getDataProvider();
    try {
      const [prizeList, movList, redemptionList, custList, profList, cfgRows] = await Promise.all([
        provider.listPremios(),
        provider.listMovimientosPremios(),
        provider.listCanjesPremios(),
        provider.listClientes(),
        provider.listProfiles(),
        provider.getConfig(),
      ]);
      setPrizes(prizeList);
      setMovements(movList);
      setRedemptions(redemptionList);
      setCustomers(custList);
      setProfiles(profList);
      setTrackStock(buildAppConfig(cfgRows).controlarStockPremios);
      const catRow = cfgRows.find((r) => r.clave === PRIZE_CATEGORIES_CONFIG_KEY);
      setStoredCategories(parseStoredCategories(catRow?.valor));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !canView) return;
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listPremios(),
      provider.listMovimientosPremios(),
      provider.listCanjesPremios(),
      provider.listClientes(),
      provider.listProfiles(),
      provider.getConfig(),
    ])
      .then(([prizeList, movList, redemptionList, custList, profList, cfgRows]) => {
        if (!active) return;
        setPrizes(prizeList);
        setMovements(movList);
        setRedemptions(redemptionList);
        setCustomers(custList);
        setProfiles(profList);
        setTrackStock(buildAppConfig(cfgRows).controlarStockPremios);
        const catRow = cfgRows.find((r) => r.clave === PRIZE_CATEGORIES_CONFIG_KEY);
        setStoredCategories(parseStoredCategories(catRow?.valor));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, canView]);

  const prizeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of prizes) map.set(p.id, p.nombre);
    return map;
  }, [prizes]);

  const customerNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) map.set(c.id, c.nombre);
    return map;
  }, [customers]);

  const profileNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of profiles) map.set(p.id, p.name);
    return map;
  }, [profiles]);

  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const cat of storedCategories) {
      const trimmed = cat.trim();
      if (trimmed) seen.set(trimmed.toLowerCase(), trimmed);
    }
    for (const p of prizes) {
      const trimmed = p.categoria.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.set(trimmed.toLowerCase(), trimmed);
      }
    }
    if (!seen.has("general")) seen.set("general", "General");
    return [...seen.values()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
  }, [storedCategories, prizes]);

  const filteredPrizes = useMemo(() => {
    const q = deferredSearchText.trim().toLowerCase();
    if (!q) return prizes;
    return prizes.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q) ||
        (p.descripcion ?? "").toLowerCase().includes(q),
    );
  }, [prizes, deferredSearchText]);

  const stats = useMemo(() => {
    const activePrizes = prizes.filter((p) => p.activo).length;
    const totalStock = prizes.reduce((sum, p) => sum + p.stock_actual, 0);
    const activeRedemptionsCount = redemptions
      .filter((r) => r.anulado_at === null && r.deleted_at === null)
      .reduce((sum, r) => sum + r.cantidad, 0);
    return { activePrizes, totalStock, activeRedemptionsCount };
  }, [prizes, redemptions]);

  function openCreateModal() {
    setEditingPrize(null);
    setFormName("");
    setFormSku("");
    setFormCategory(categories[0] ?? "General");
    setFormDescription("");
    setFormCost("0");
    setFormInitialStock("0");
    setFormActive(true);
    setPrizeFormError(null);
    setPrizeModalOpen(true);
  }

  function openEditModal(prize: Prize) {
    setEditingPrize(prize);
    setFormName(prize.nombre);
    setFormSku(prize.sku);
    setFormCategory(prize.categoria);
    setFormDescription(prize.descripcion ?? "");
    setFormCost(String(prize.costo_referencial_usd));
    setFormInitialStock(String(prize.stock_actual));
    setFormActive(prize.activo);
    setPrizeFormError(null);
    setPrizeModalOpen(true);
  }

  async function persistCategories(nextList: string[]) {
    const unique = [...new Set(nextList.map((c) => c.trim()).filter(Boolean))];
    setStoredCategories(unique);
    await getDataProvider().updateConfigClave(
      PRIZE_CATEGORIES_CONFIG_KEY,
      JSON.stringify(unique),
    );
  }

  async function addCategory(name: string): Promise<string> {
    const clean = name.trim();
    if (!clean) return formCategory;
    const existing = categories.find((c) => c.toLowerCase() === clean.toLowerCase());
    if (existing) {
      setFormCategory(existing);
      return existing;
    }
    await persistCategories([...categories, clean]);
    setFormCategory(clean);
    return clean;
  }

  async function renameCategory(oldName: string, newName: string): Promise<void> {
    const clean = newName.trim();
    if (!clean || clean.toLowerCase() === oldName.toLowerCase()) return;
    const nextList = categories.map((c) => (c === oldName ? clean : c));
    await persistCategories(nextList);
    const provider = getDataProvider();
    const affected = prizes.filter((p) => p.categoria === oldName);
    await Promise.all(affected.map((p) => provider.updatePremio(p.id, { categoria: clean })));
    if (formCategory === oldName) setFormCategory(clean);
    await reload();
  }

  async function deleteCategory(name: string): Promise<void> {
    if (name.toLowerCase() === "general") return;
    const nextList = categories.filter((c) => c !== name);
    await persistCategories(nextList.length > 0 ? nextList : ["General"]);
    const provider = getDataProvider();
    const affected = prizes.filter((p) => p.categoria === name);
    await Promise.all(affected.map((p) => provider.updatePremio(p.id, { categoria: "General" })));
    if (formCategory === name) setFormCategory("General");
    await reload();
  }

  async function handleSavePrize(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!user) return;
    if (!formName.trim()) {
      setPrizeFormError("El nombre del premio es obligatorio.");
      return;
    }

    const cleanCategory = formCategory.trim() || "General";

    setSavingPrize(true);
    setPrizeFormError(null);
    try {
      const provider = getDataProvider();
      if (!categories.some((c) => c.toLowerCase() === cleanCategory.toLowerCase())) {
        await persistCategories([...categories, cleanCategory]);
      }
      if (editingPrize) {
        await provider.updatePremio(editingPrize.id, {
          nombre: formName.trim(),
          sku: editingPrize.sku,
          categoria: cleanCategory,
          descripcion: formDescription.trim() || null,
          costo_referencial_usd: editingPrize.costo_referencial_usd,
          activo: formActive,
        });
      } else {
        const autoSku = `PRZ-${Date.now().toString(36).toUpperCase().slice(-5)}`;
        await provider.createPremio({
          nombre: formName.trim(),
          sku: autoSku,
          categoria: cleanCategory,
          descripcion: formDescription.trim() || null,
          costo_referencial_usd: 0,
          stock_inicial: trackStock ? Math.max(0, Math.floor(Number(formInitialStock) || 0)) : 0,
          activo: formActive,
          registrado_por: user.id,
        });
      }
      await reload();
      setPrizeModalOpen(false);
    } catch (err) {
      setPrizeFormError(err instanceof Error ? err.message : "No se pudo guardar el premio.");
    } finally {
      setSavingPrize(false);
    }
  }

  function openStockModal(prize: Prize) {
    setStockModalPrize(prize);
    setStockMoveType("entrada");
    setStockQty("1");
    setStockNotes("");
    setStockError(null);
  }

  async function handleSaveStockMovement(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!user || !stockModalPrize) return;
    const qty = Math.trunc(Number(stockQty));
    if (!Number.isFinite(qty) || qty === 0) {
      setStockError("Ingresa una cantidad distinta de cero.");
      return;
    }
    if (stockMoveType === "entrada" && qty < 0) {
      setStockError("Una entrada de inventario debe ser positiva.");
      return;
    }

    setSavingStock(true);
    setStockError(null);
    try {
      await getDataProvider().registrarMovimientoPremio({
        premio_id: stockModalPrize.id,
        tipo_movimiento: stockMoveType,
        cantidad: qty,
        registrado_por: user.id,
        notas: stockNotes.trim() || undefined,
      });
      await reload();
      setStockModalPrize(null);
    } catch (err) {
      setStockError(err instanceof Error ? err.message : "No se pudo registrar el movimiento.");
    } finally {
      setSavingStock(false);
    }
  }

  async function togglePrizeActive(prize: Prize) {
    await getDataProvider().updatePremio(prize.id, { activo: !prize.activo });
    await reload();
  }

  async function handleConfirmDeletePrize() {
    if (!prizeToDelete || deletingPrize) return;
    setDeletingPrize(true);
    try {
      await getDataProvider().deletePremio(prizeToDelete.id);
      setPrizeToDelete(null);
      await reload();
    } finally {
      setDeletingPrize(false);
    }
  }

  async function toggleTrackStock() {
    if (togglingTrackStock) return;
    const next = !trackStock;
    setTogglingTrackStock(true);
    try {
      await getDataProvider().updateConfigClave("controlar_stock_premios", next);
      setTrackStock(next);
      if (!next && activeTab === "movimientos") {
        setActiveTab("catalogo");
      }
    } finally {
      setTogglingTrackStock(false);
    }
  }

  return {
    user,
    canManage,
    canDelete,
    canView,
    loading,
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
    formSku,
    setFormSku,
    formCategory,
    setFormCategory,
    formDescription,
    setFormDescription,
    formCost,
    setFormCost,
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
  };
}
