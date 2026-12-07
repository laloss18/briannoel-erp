"use client";

import { useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import type { CreateWarehouseAuditInput } from "@/lib/data/provider";
import { canAuditWarehouseStock } from "@/lib/domain/permissions";
import { getSupervisorMovements, getCurrentStock } from "@/lib/domain/stock";
import type {
  GiftRecipientType,
  Prize,
  PrizeRedemption,
  Profile,
  VehicleStock,
  WarehouseAudit,
} from "@/types";

export type StockMovement = VehicleStock;

export interface VehiclePrizeLineDraft {
  premioId: string;
  nombre: string;
  cantidad: string;
}

export function useStockPage(user: Profile | null | undefined) {
  const [movements, setMovements] = useState<StockMovement[] | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [prizeRedemptions, setPrizeRedemptions] = useState<PrizeRedemption[]>([]);
  const [warehouseAudits, setWarehouseAudits] = useState<WarehouseAudit[]>([]);
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [movementType, setMovementType] = useState<
    "carga" | "descarga" | "ajuste" | "transferencia" | "regalo"
  >("carga");
  const [itemKind, setItemKind] = useState<"producto" | "premio">("producto");
  const [prizeLines, setPrizeLines] = useState<VehiclePrizeLineDraft[]>([]);
  const [recipientType, setRecipientType] = useState<GiftRecipientType>("cliente");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingMovement, setEditingMovement] = useState<StockMovement | null>(null);
  const [editQuantity, setEditQuantity] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [deletingMovement, setDeletingMovement] = useState<StockMovement | null>(null);
  const [processing, setProcessing] = useState(false);

  const canAudit = Boolean(user && canAuditWarehouseStock(user.role));

  useEffect(() => {
    const provider = getDataProvider();
    if (canAudit) {
      Promise.all([
        provider.listStock(),
        provider.listProfiles(),
        provider.listPremios(),
        provider.listCanjesPremios(),
        provider.listArqueosAlmacen(),
      ]).then(([s, p, pr, cr, audits]) => {
        setMovements(s);
        setProfiles(p);
        setPrizes(pr);
        setPrizeRedemptions(cr);
        setWarehouseAudits(audits);
      });
    } else {
      Promise.all([
        provider.listStock(),
        provider.listProfiles(),
        provider.listPremios(),
      ]).then(([s, p, pr]) => {
        setMovements(s);
        setProfiles(p);
        setPrizes(pr);
      });
    }
  }, [canAudit]);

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

  function addPrizeLine(prize: { id: string; nombre: string }) {
    setPrizeLines((prev) => {
      const existing = prev.find((line) => line.premioId === prize.id);
      if (existing) {
        const nextQty = Math.max(1, (parseInt(existing.cantidad, 10) || 0) + 1);
        return prev.map((line) =>
          line.premioId === prize.id ? { ...line, cantidad: String(nextQty) } : line,
        );
      }
      return [...prev, { premioId: prize.id, nombre: prize.nombre, cantidad: "1" }];
    });
    setError(null);
  }

  function updatePrizeLineQty(premioId: string, cantidad: string) {
    setPrizeLines((prev) =>
      prev.map((line) => (line.premioId === premioId ? { ...line, cantidad } : line)),
    );
  }

  function removePrizeLine(premioId: string) {
    setPrizeLines((prev) => prev.filter((line) => line.premioId !== premioId));
  }

  async function handleRegister() {
    if (!supervisorId) {
      setError("Selecciona un supervisor.");
      return;
    }
    const provider = getDataProvider();

    const supportsPrize = movementType === "carga" || movementType === "descarga";
    const isPrize = supportsPrize && itemKind === "premio";

    if (isPrize) {
      if (prizeLines.length === 0) {
        setError("Agrega al menos un premio a la lista.");
        return;
      }
      for (const line of prizeLines) {
        const qty = Math.trunc(Number(line.cantidad));
        if (!Number.isFinite(qty) || qty <= 0) {
          setError(`Ingresa una cantidad válida mayor a 0 para ${line.nombre}.`);
          return;
        }
      }
      for (const line of prizeLines) {
        const qty = Math.abs(Math.trunc(Number(line.cantidad)));
        await provider.createStockMovimiento({
          supervisor_id: supervisorId,
          producto: line.nombre,
          premio_id: line.premioId,
          tipo_movimiento: movementType,
          cantidad: movementType === "carga" ? qty : -qty,
          notas: notes.trim() || null,
        });
      }
      setModalOpen(false);
      setPrizeLines([]);
      setNotes("");
      setItemKind("producto");
      setError(null);
      await refreshStock();
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty === 0) {
      setError("Ingresa una cantidad distinta de cero.");
      return;
    }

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

    if (movementType === "regalo") {
      if (!notes.trim()) {
        setError("Indica el nombre del destinatario o motivo de la cortesía.");
        return;
      }
      const absQty = Math.abs(parsedQty);
      if (absQty > currentStock) {
        setError(`Solo hay ${currentStock} unidades disponibles en el vehículo.`);
        return;
      }
    }

    const signedQty =
      movementType === "carga"
        ? Math.abs(parsedQty)
        : movementType === "descarga" || movementType === "regalo"
          ? -Math.abs(parsedQty)
          : parsedQty;
    await provider.createStockMovimiento({
      supervisor_id: supervisorId,
      premio_id: null,
      destinatario_tipo: movementType === "regalo" ? recipientType : null,
      tipo_movimiento: movementType,
      cantidad: signedQty,
      notas: notes.trim() || null,
    });
    setModalOpen(false);
    setQuantity("");
    setNotes("");
    setItemKind("producto");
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

  async function handleCreateAudit(input: CreateWarehouseAuditInput): Promise<WarehouseAudit> {
    const created = await getDataProvider().createArqueoAlmacen(input);
    const updated = await getDataProvider().listArqueosAlmacen();
    setWarehouseAudits(updated);
    return created;
  }

  async function handleDeleteAudit(id: string): Promise<void> {
    await getDataProvider().deleteArqueoAlmacen(id);
    const updated = await getDataProvider().listArqueosAlmacen();
    setWarehouseAudits(updated);
  }

  async function handleQuickCreatePrize(nombre: string): Promise<Prize> {
    const cleanName = nombre.trim();
    const sku = `PRM-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const created = await getDataProvider().createPremio({
      nombre: cleanName,
      sku,
      categoria: "General",
      costo_referencial_usd: 0,
      stock_inicial: 0,
      activo: true,
      registrado_por: user?.id,
    });
    const updated = await getDataProvider().listPremios();
    setPrizes(updated);
    addPrizeLine({ id: created.id, nombre: created.nombre });
    return created;
  }

  return {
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
  };
}
