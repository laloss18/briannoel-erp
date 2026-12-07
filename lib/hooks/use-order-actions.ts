"use client";

import { useState } from "react";
import { getDataProvider } from "@/lib/data";
import { getPendingBalanceUsd, type Order, type Profile } from "@/types";

export interface UseOrderActionsOptions {
  user: Profile | null;
  onSuccess?: () => Promise<void> | void;
}

export function useOrderActions({ user, onSuccess }: UseOrderActionsOptions) {
  const [orderForPayment, setOrderForPayment] = useState<Order | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [orderForCollectorAssign, setOrderForCollectorAssign] = useState<Order | null>(null);
  const [orderForReject, setOrderForReject] = useState<Order | null>(null);
  const [orderForCancel, setOrderForCancel] = useState<Order | null>(null);
  const [orderForDiscount, setOrderForDiscount] = useState<Order | null>(null);
  const [orderForManualClose, setOrderForManualClose] = useState<Order | null>(null);
  const [orderForReturn, setOrderForReturn] = useState<Order | null>(null);

  const [rejectReason, setRejectReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [discountValue, setDiscountValue] = useState("");
  const [manualCloseReason, setManualCloseReason] = useState("");

  const [processing, setProcessing] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Trigger setters
  function openPaymentModal(order: Order) {
    setOrderForPayment(order);
  }

  function openDeleteModal(order: Order) {
    setDeleteError(null);
    setOrderToDelete(order);
  }

  function openCollectorModal(order: Order) {
    setOrderForCollectorAssign(order);
  }

  function openRejectModal(order: Order) {
    setRejectReason("");
    setOrderForReject(order);
  }

  function openCancelModal(order: Order) {
    setCancelReason("");
    setOrderForCancel(order);
  }

  function openDiscountModal(order: Order) {
    setDiscountValue(String(order.descuento_usd));
    setOrderForDiscount(order);
  }

  function openManualCloseModal(order: Order) {
    setManualCloseReason("");
    setOrderForManualClose(order);
  }

  function openReturnModal(order: Order) {
    setOrderForReturn(order);
  }

  function closeReturnModal() {
    setOrderForReturn(null);
  }

  // Execution handlers
  async function confirmReject() {
    if (!orderForReject || !user) return;
    setProcessing(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: orderForReject.id,
        estado: "cancelado",
        cambiado_por: user.id,
        motivo: rejectReason || null,
      });
      setOrderForReject(null);
      setRejectReason("");
      await onSuccess?.();
    } finally {
      setProcessing(false);
    }
  }

  async function confirmCancel() {
    if (!orderForCancel || !user) return;
    setProcessing(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: orderForCancel.id,
        estado: "cancelado",
        cambiado_por: user.id,
        motivo: cancelReason || null,
      });
      setOrderForCancel(null);
      setCancelReason("");
      await onSuccess?.();
    } finally {
      setProcessing(false);
    }
  }

  async function confirmDiscount() {
    if (!orderForDiscount || !user) return;
    const val = Number(discountValue);
    if (!Number.isFinite(val) || val < 0) return;
    setProcessing(true);
    try {
      await getDataProvider().updatePedido(orderForDiscount.id, {
        descuento_usd: val,
      });
      setOrderForDiscount(null);
      setDiscountValue("");
      await onSuccess?.();
    } finally {
      setProcessing(false);
    }
  }

  async function confirmManualClose() {
    if (!orderForManualClose || !user) return;
    setProcessing(true);
    try {
      await getDataProvider().cerrarPedidoManual({
        pedido_id: orderForManualClose.id,
        usuario_id: user.id,
        cerrado_por: user.id,
        motivo: manualCloseReason || undefined,
        asumir_perdida: getPendingBalanceUsd(orderForManualClose) > 1.0,
      });
      setOrderForManualClose(null);
      setManualCloseReason("");
      await onSuccess?.();
    } finally {
      setProcessing(false);
    }
  }

  async function confirmAssignCollector(collectorId: string | null) {
    if (!orderForCollectorAssign) return;
    setProcessing(true);
    try {
      await getDataProvider().updatePedido(orderForCollectorAssign.id, {
        cobrador_asignado_id: collectorId,
      });
      setOrderForCollectorAssign(null);
      await onSuccess?.();
    } finally {
      setProcessing(false);
    }
  }

  async function confirmDelete(afterDelete?: () => void) {
    if (!orderToDelete) return;
    setProcessing(true);
    setDeleteError(null);
    try {
      await getDataProvider().deletePedido(orderToDelete.id);
      setOrderToDelete(null);
      await onSuccess?.();
      afterDelete?.();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "No se pudo eliminar el pedido.");
    } finally {
      setProcessing(false);
    }
  }

  return {
    // States
    orderForPayment,
    orderToDelete,
    orderForCollectorAssign,
    orderForReject,
    orderForCancel,
    orderForDiscount,
    orderForManualClose,
    orderForReturn,
    rejectReason,
    cancelReason,
    discountValue,
    manualCloseReason,
    processing,
    deleteError,

    // Setters
    setOrderForPayment,
    setOrderToDelete,
    setOrderForCollectorAssign,
    setOrderForReject,
    setOrderForCancel,
    setOrderForDiscount,
    setOrderForManualClose,
    setOrderForReturn,
    setRejectReason,
    setCancelReason,
    setDiscountValue,
    setManualCloseReason,

    // Openers
    openPaymentModal,
    openDeleteModal,
    openCollectorModal,
    openRejectModal,
    openCancelModal,
    openDiscountModal,
    openManualCloseModal,
    openReturnModal,
    closeReturnModal,

    // Confirmers
    confirmReject,
    confirmCancel,
    confirmDiscount,
    confirmManualClose,
    confirmAssignCollector,
    confirmDelete,
  };
}

export type OrderActionsController = ReturnType<typeof useOrderActions>;
