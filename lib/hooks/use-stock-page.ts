"use client";

import { useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { getSupervisorMovements, getCurrentStock } from "@/lib/domain/stock";
import type { Profile, VehicleStock } from "@/types";

export type StockMovement = VehicleStock;

export function useStockPage(user: Profile | null | undefined) {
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

  const currentStock =
    movements && supervisorId ? getCurrentStock(movements, supervisorId) : 0;
  const movementList =
    movements && supervisorId ? getSupervisorMovements(movements, supervisorId) : [];
  const destinations = supervisors.filter((s) => s.id !== supervisorId);
  const originName =
    user?.role === "supervisor"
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

  return {
    movements,
    supervisors,
    supervisorId,
    setSelectedSupervisor,
    modalOpen,
    setModalOpen,
    movementType,
    setMovementType,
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
  };
}
