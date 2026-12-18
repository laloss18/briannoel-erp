"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { useSession } from "@/lib/session/session-provider";
import type { Customer, Estado, Municipio, Order, Profile, Zona } from "@/types";

export type ZoneSortOption = "name-asc" | "name-desc" | "customers-desc" | "debt-desc";

export interface ZoneStats {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  totalDebtUsd: number;
}

export interface UseZonesPageReturn {
  user: Profile | null;
  loading: boolean;
  canManage: boolean;
  zones: Zona[];
  sortedStates: Estado[];
  municipalitiesMap: Map<string, Municipio>;
  statesMap: Map<string, Estado>;
  zoneStats: Map<string, ZoneStats>;
  sortedAndFilteredZones: Zona[];
  searchText: string;
  setSearchText: (value: string) => void;
  stateFilter: string;
  setStateFilter: (value: string) => void;
  sortBy: ZoneSortOption;
  setSortBy: (value: ZoneSortOption) => void;
  filtersOpen: boolean;
  setFiltersOpen: (value: boolean) => void;
  activeFiltersCount: number;
  clearFilters: () => void;
  modalOpen: boolean;
  setModalOpen: (value: boolean) => void;
  editingZone: Zona | null;
  formName: string;
  setFormName: (value: string) => void;
  formStateId: string;
  formStateText: string;
  formMunicipalityId: string;
  formMunicipalityText: string;
  stateComboboxOptions: { value: string; label: string }[];
  municipalityComboboxOptions: { value: string; label: string }[];
  saving: boolean;
  formError: string | null;
  openCreateModal: () => void;
  openEditModal: (zone: Zona) => void;
  handleStateTextChange: (txt: string) => void;
  handleSelectState: (option: { value: string; label: string }) => void;
  handleMunicipalityTextChange: (txt: string) => void;
  handleSelectMunicipality: (option: { value: string; label: string }) => void;
  handleSaveZone: (e: React.FormEvent) => Promise<void>;
  zoneToDelete: Zona | null;
  setZoneToDelete: (zone: Zona | null) => void;
  deleting: boolean;
  handleConfirmDelete: () => Promise<void>;
  loadData: () => Promise<void>;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Encapsulates data loading, KPI aggregation, filtering, sorting, and CRUD state
 * for the zones management page (`/mas/zonas`).
 */
export function useZonesPage(initialUser?: Profile | null): UseZonesPageReturn {
  const session = useSession();
  const user = initialUser !== undefined ? initialUser : session.user;

  const [zones, setZones] = useState<Zona[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipio[]>([]);
  const [states, setStates] = useState<Estado[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchText, setSearchText] = useState("");
  const deferredSearchText = useDeferredValue(searchText);
  const [stateFilter, setStateFilter] = useState("");
  const [sortBy, setSortBy] = useState<ZoneSortOption>("name-asc");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<Zona | null>(null);
  const [formName, setFormName] = useState("");
  const [formStateId, setFormStateId] = useState("");
  const [formStateText, setFormStateText] = useState("");
  const [formMunicipalityId, setFormMunicipalityId] = useState("");
  const [formMunicipalityText, setFormMunicipalityText] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [zoneToDelete, setZoneToDelete] = useState<Zona | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreateModalRef = useRef<() => void>(() => {});

  const canManage =
    user?.role === "owner" || user?.role === "admin" || user?.role === "supervisor";

  async function loadData() {
    const provider = getDataProvider();
    const [z, m, e, c, o] = await Promise.all([
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listClientes(),
      provider.listPedidos(),
    ]);
    setZones(z);
    setMunicipalities(m);
    setStates(e);
    setCustomers(c);
    setOrders(o);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    const provider = getDataProvider();
    Promise.all([
      provider.listZonas(),
      provider.listMunicipios(),
      provider.listEstados(),
      provider.listClientes(),
      provider.listPedidos(),
    ]).then(([z, m, e, c, o]) => {
      if (!active) return;
      setZones(z);
      setMunicipalities(m);
      setStates(e);
      setCustomers(c);
      setOrders(o);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // FAB Speed Dial integration
  useEffect(() => {
    function handleFabAction(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "nueva-zona") {
        openCreateModalRef.current();
      }
    }
    window.addEventListener("fab-zonas-action", handleFabAction);
    return () => window.removeEventListener("fab-zonas-action", handleFabAction);
  }, []);

  const municipalitiesMap = useMemo(
    () => new Map(municipalities.map((m) => [m.id, m])),
    [municipalities],
  );

  const statesMap = useMemo(
    () => new Map(states.map((e) => [e.id, e])),
    [states],
  );

  const sortedStates = useMemo(
    () =>
      [...states].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
      ),
    [states],
  );

  const sortedMunicipalities = useMemo(
    () =>
      [...municipalities].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
      ),
    [municipalities],
  );

  const zoneStats = useMemo(() => {
    const stats = new Map<string, ZoneStats>();
    const customerZoneMap = new Map<string, string>();

    for (const c of customers) {
      if (c.deleted_at === null && c.zona_id) {
        customerZoneMap.set(c.id, c.zona_id);
        const current = stats.get(c.zona_id) ?? {
          totalCustomers: 0,
          activeCustomers: 0,
          inactiveCustomers: 0,
          totalDebtUsd: 0,
        };
        current.totalCustomers += 1;
        if (c.activo) {
          current.activeCustomers += 1;
        } else {
          current.inactiveCustomers += 1;
        }
        stats.set(c.zona_id, current);
      }
    }

    for (const o of orders) {
      if (o.deleted_at !== null || o.estado === "cancelado" || o.deuda_estado === "pagado") {
        continue;
      }
      const zoneId = customerZoneMap.get(o.cliente_id);
      if (zoneId) {
        const current = stats.get(zoneId);
        if (current) {
          const debt = Math.max(0, o.monto_total_usd - o.monto_pagado_usd);
          current.totalDebtUsd += debt;
        }
      }
    }

    return stats;
  }, [customers, orders]);

  const filteredZones = useMemo(() => {
    return zones.filter((z) => {
      if (stateFilter) {
        if (!z.municipio_id) return false;
        const m = municipalitiesMap.get(z.municipio_id);
        if (!m || m.estado_id !== stateFilter) return false;
      }
      if (deferredSearchText.trim()) {
        const q = deferredSearchText.trim().toLowerCase();
        const matchesName = z.nombre.toLowerCase().includes(q);
        const m = z.municipio_id ? municipalitiesMap.get(z.municipio_id) : null;
        const matchesMun = m ? m.nombre.toLowerCase().includes(q) : false;
        const est = m?.estado_id ? statesMap.get(m.estado_id) : null;
        const matchesEst = est ? est.nombre.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesMun && !matchesEst) return false;
      }
      return true;
    });
  }, [zones, stateFilter, deferredSearchText, municipalitiesMap, statesMap]);

  const sortedAndFilteredZones = useMemo(() => {
    return [...filteredZones].sort((a, b) => {
      if (sortBy === "name-asc") {
        return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
      }
      if (sortBy === "name-desc") {
        return b.nombre.localeCompare(a.nombre, "es", { sensitivity: "base" });
      }
      if (sortBy === "customers-desc") {
        const aCount = zoneStats.get(a.id)?.totalCustomers ?? 0;
        const bCount = zoneStats.get(b.id)?.totalCustomers ?? 0;
        return bCount - aCount || a.nombre.localeCompare(b.nombre, "es");
      }
      if (sortBy === "debt-desc") {
        const aDebt = zoneStats.get(a.id)?.totalDebtUsd ?? 0;
        const bDebt = zoneStats.get(b.id)?.totalDebtUsd ?? 0;
        return bDebt - aDebt || a.nombre.localeCompare(b.nombre, "es");
      }
      return 0;
    });
  }, [filteredZones, sortBy, zoneStats]);

  const stateComboboxOptions = useMemo(
    () => sortedStates.map((st) => ({ value: st.id, label: st.nombre })),
    [sortedStates],
  );

  const municipalityComboboxOptions = useMemo(() => {
    if (!formStateId) return [];
    return sortedMunicipalities
      .filter((m) => m.estado_id === formStateId)
      .map((m) => ({ value: m.id, label: m.nombre }));
  }, [sortedMunicipalities, formStateId]);

  function openCreateModal() {
    setEditingZone(null);
    setFormName("");
    setFormStateId("");
    setFormStateText("");
    setFormMunicipalityId("");
    setFormMunicipalityText("");
    setFormError(null);
    setModalOpen(true);
  }

  useEffect(() => {
    openCreateModalRef.current = openCreateModal;
  });

  function openEditModal(zone: Zona) {
    setEditingZone(zone);
    setFormName(zone.nombre);
    const m = zone.municipio_id ? municipalitiesMap.get(zone.municipio_id) : null;
    const stateId = m ? m.estado_id : "";
    const stateObj = statesMap.get(stateId);
    setFormStateId(stateId);
    setFormStateText(stateObj ? stateObj.nombre : "");
    setFormMunicipalityId(zone.municipio_id ?? "");
    setFormMunicipalityText(m ? m.nombre : "");
    setFormError(null);
    setModalOpen(true);
  }

  function handleStateTextChange(txt: string) {
    setFormStateText(txt);
    const match = sortedStates.find(
      (s) => s.nombre.toLowerCase() === txt.trim().toLowerCase(),
    );
    if (match) {
      setFormStateId(match.id);
      const currentMun = sortedMunicipalities.find((m) => m.id === formMunicipalityId);
      if (currentMun && currentMun.estado_id !== match.id) {
        setFormMunicipalityId("");
        setFormMunicipalityText("");
      }
    } else if (!txt.trim()) {
      setFormStateId("");
      setFormMunicipalityId("");
      setFormMunicipalityText("");
    }
  }

  function handleSelectState(option: { value: string; label: string }) {
    setFormStateId(option.value);
    setFormStateText(option.label);
    if (formStateId !== option.value) {
      setFormMunicipalityId("");
      setFormMunicipalityText("");
    }
  }

  function handleMunicipalityTextChange(txt: string) {
    setFormMunicipalityText(txt);
    const match = municipalityComboboxOptions.find(
      (m) => m.label.toLowerCase() === txt.trim().toLowerCase(),
    );
    if (match) {
      setFormMunicipalityId(match.value);
    } else if (!txt.trim()) {
      setFormMunicipalityId("");
    }
  }

  function handleSelectMunicipality(option: { value: string; label: string }) {
    setFormMunicipalityId(option.value);
    setFormMunicipalityText(option.label);
  }

  async function handleSaveZone(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError("El nombre de la zona es obligatorio.");
      return;
    }
    if (!formStateId) {
      setFormError("Debes seleccionar un estado geográfico.");
      return;
    }
    if (!formMunicipalityId) {
      setFormError("Debes seleccionar un municipio correspondiente al estado.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const provider = getDataProvider();
      if (editingZone) {
        await provider.updateZona(editingZone.id, {
          nombre: formName.trim(),
          municipio_id: formMunicipalityId || null,
        });
      } else {
        await provider.createZona({
          nombre: formName.trim(),
          municipio_id: formMunicipalityId || null,
        });
      }
      await loadData();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Error al guardar la zona.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!zoneToDelete) return;
    setDeleting(true);
    try {
      const provider = getDataProvider();
      await provider.deleteZona(zoneToDelete.id);
      await loadData();
      setZoneToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  function clearFilters() {
    setSearchText("");
    setStateFilter("");
    setSortBy("name-asc");
  }

  const activeFiltersCount = (stateFilter ? 1 : 0) + (sortBy !== "name-asc" ? 1 : 0);

  return {
    user,
    loading,
    canManage,
    zones,
    sortedStates,
    municipalitiesMap,
    statesMap,
    zoneStats,
    sortedAndFilteredZones,
    searchText,
    setSearchText,
    stateFilter,
    setStateFilter,
    sortBy,
    setSortBy,
    filtersOpen,
    setFiltersOpen,
    activeFiltersCount,
    clearFilters,
    modalOpen,
    setModalOpen,
    editingZone,
    formName,
    setFormName,
    formStateId,
    formStateText,
    formMunicipalityId,
    formMunicipalityText,
    stateComboboxOptions,
    municipalityComboboxOptions,
    saving,
    formError,
    openCreateModal,
    openEditModal,
    handleStateTextChange,
    handleSelectState,
    handleMunicipalityTextChange,
    handleSelectMunicipality,
    handleSaveZone,
    zoneToDelete,
    setZoneToDelete,
    deleting,
    handleConfirmDelete,
    loadData,
    reload: loadData,
    refresh: loadData,
  };
}
