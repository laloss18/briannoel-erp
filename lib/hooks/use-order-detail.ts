"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { isTerminalOrder } from "@/lib/domain/orders";
import { canViewAmounts, canViewOrder } from "@/lib/domain/permissions";
import { getCurrentStock } from "@/lib/domain/stock";
import {
  getPendingBalanceUsd,
  type Customer,
  type Order,
  type OrderHistory,
  type OrderStatus,
  type Payment,
  type Profile,
  type VehicleStock,
} from "@/types";

export type OrderModalType =
  | "evaluar"
  | "rechazar"
  | "entregar"
  | "cancelar"
  | "cobrar"
  | "descuento"
  | "asignar_cobrador"
  | "cerrar_manual"
  | "editar_cobro"
  | "eliminar_cobro_confirm"
  | "eliminar_pedido_confirm"
  | null;

export function useOrderDetail(id: string, user: Profile | null) {
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [history, setHistory] = useState<OrderHistory[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [stockMovements, setStockMovements] = useState<VehicleStock[]>([]);
  const [processing, setProcessing] = useState(false);
  const [modal, setModal] = useState<OrderModalType>(null);
  const [reason, setReason] = useState("");
  const [newDiscount, setNewDiscount] = useState("");
  const [newCollectorId, setNewCollectorId] = useState("");
  const [deliverySupervisorId, setDeliverySupervisorId] = useState<string>("");
  const [paymentToEdit, setPaymentToEdit] = useState<Payment | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [expandedPaymentsOrderId, setExpandedPaymentsOrderId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const reload = useCallback(() => {
    const provider = getDataProvider();
    return provider.listPedidos().then((orders) => {
      const found = orders.find((item) => item.id === id) ?? null;
      setOrder(found);
      if (found) {
        setDeliverySupervisorId(found.supervisor_id ?? "");
        return Promise.all([
          provider.getCliente(found.cliente_id),
          provider.listHistorial(id),
          provider.listCobros(id),
          provider.listProfiles(),
          provider.listStock(),
        ]).then(([cust, hist, payList, profList, stockList]) => {
          setCustomer(cust);
          setHistory(hist.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));
          const orderPayments = payList.filter((p) => p.pedido_id === id);
          setPayments(orderPayments.sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1)));
          setProfiles(profList);
          setStockMovements(stockList);
        });
      }
    });
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  const getProfileName = useMemo(() => {
    const nameMap = new Map(profiles.map((p) => [p.id, p.name]));
    return (profileId: string | null) => (profileId ? (nameMap.get(profileId) ?? "—") : "—");
  }, [profiles]);

  const collectors = useMemo(
    () => profiles.filter((p) => p.role === "cobrador" || p.role === "supervisor"),
    [profiles],
  );
  const supervisors = useMemo(() => profiles.filter((p) => p.role === "supervisor"), [profiles]);
  const isManagement = user?.role === "owner" || user?.role === "admin";
  const showAmounts = user ? canViewAmounts(user.role) : false;
  const balance = order ? getPendingBalanceUsd(order) : 0;
  const terminal = order ? isTerminalOrder(order.estado) : false;
  const accessAllowed = Boolean(user && order && canViewOrder(user.role, user.id, order));

  const vehicleStock = useMemo(() => {
    if (!user || (user.role !== "supervisor" && user.role !== "owner" && user.role !== "admin")) {
      return null;
    }
    return getCurrentStock(stockMovements, user.id);
  }, [user, stockMovements]);

  async function updateOrderStatus(
    status: OrderStatus,
    options?: { motivo?: string | null; supervisor_id?: string | null },
  ) {
    if (!user) return;
    setProcessing(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: id,
        estado: status,
        cambiado_por: user.id,
        motivo: options?.motivo ?? null,
        supervisor_id: options?.supervisor_id,
      });
      await reload();
      setModal(null);
      setReason("");
    } finally {
      setProcessing(false);
    }
  }

  async function closeOrderManually(optionalReason?: string) {
    if (!user || !order) return;
    setProcessing(true);
    try {
      await getDataProvider().cerrarPedidoManual({
        pedido_id: id,
        usuario_id: user.id,
        cerrado_por: user.id,
        motivo: optionalReason || reason || undefined,
      });
      await reload();
      setModal(null);
      setReason("");
    } finally {
      setProcessing(false);
    }
  }

  async function saveDiscount() {
    if (!user) return;
    const discountValue = Number(newDiscount);
    if (!Number.isFinite(discountValue) || discountValue < 0) return;
    setProcessing(true);
    try {
      await getDataProvider().updatePedido(id, { descuento_usd: discountValue });
      await reload();
      setModal(null);
      setNewDiscount("");
    } finally {
      setProcessing(false);
    }
  }

  async function saveCollector(collectorId?: string) {
    if (!user) return;
    const targetId = collectorId !== undefined ? collectorId : newCollectorId;
    setProcessing(true);
    try {
      await getDataProvider().updatePedido(id, {
        cobrador_asignado_id: targetId || null,
      });
      await reload();
      setModal(null);
      setNewCollectorId("");
    } finally {
      setProcessing(false);
    }
  }

  async function togglePaymentVerification(paymentId: string, currentlyVerified: boolean) {
    if (!user) return;
    setProcessing(true);
    try {
      await getDataProvider().verificarCobro(paymentId, !currentlyVerified, user.id);
      await reload();
    } finally {
      setProcessing(false);
    }
  }

  async function confirmDeletePayment() {
    if (!paymentToDelete) return;
    setProcessing(true);
    try {
      await getDataProvider().deleteCobro(paymentToDelete.id);
      await reload();
      setModal(null);
      setPaymentToDelete(null);
    } finally {
      setProcessing(false);
    }
  }

  async function confirmDeleteOrder(onDeleted: () => void) {
    if (!order) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await getDataProvider().deletePedido(order.id);
      setModal(null);
      onDeleted();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Error al eliminar el pedido.");
    } finally {
      setDeleting(false);
    }
  }

  return {
    // English primary
    order,
    customer,
    history,
    payments,
    profiles,
    collectors,
    supervisors,
    isManagement,
    showAmounts,
    balance,
    pendingBalance: balance,
    terminal,
    isTerminal: terminal,
    accessAllowed,
    vehicleStock,
    processing,
    modal,
    setModal,
    reason,
    setReason,
    newDiscount,
    setNewDiscount,
    newCollectorId,
    setNewCollectorId,
    deliverySupervisorId,
    setDeliverySupervisorId,
    paymentToEdit,
    setPaymentToEdit,
    paymentToDelete,
    setPaymentToDelete,
    expandedPaymentsOrderId,
    expandedPaymentsForOrderId: expandedPaymentsOrderId,
    setExpandedPaymentsOrderId,
    setExpandedPaymentsForOrderId: setExpandedPaymentsOrderId,
    deleting,
    deleteError,
    reload,
    getProfileName,
    updateOrderStatus,
    changeStatus: updateOrderStatus,
    closeOrderManually,
    manualClose: closeOrderManually,
    saveDiscount,
    saveCollector,
    togglePaymentVerification,
    confirmDeletePayment,
    confirmDeleteOrder,

    // Spanish aliases for backwards compatibility
    pedido: order,
    cliente: customer,
    historial: history,
    cobros: payments,
    cobradores: collectors,
    supervisores: supervisors,
    esGerencia: isManagement,
    verMontos: showAmounts,
    saldo: balance,
    accesoPermitido: accessAllowed,
    stockVehiculo: vehicleStock,
    procesando: processing,
    motivo: reason,
    setMotivo: setReason,
    nuevoDescuento: newDiscount,
    setNuevoDescuento: setNewDiscount,
    nuevoCobradorId: newCollectorId,
    setNuevoCobradorId: setNewCollectorId,
    supervisorEntregaId: deliverySupervisorId,
    setSupervisorEntregaId: setDeliverySupervisorId,
    cobroParaEditar: paymentToEdit,
    setCobroParaEditar: setPaymentToEdit,
    cobroParaEliminar: paymentToDelete,
    setCobroParaEliminar: setPaymentToDelete,
    pagosExpandidosPara: expandedPaymentsOrderId,
    setPagosExpandidosPara: setExpandedPaymentsOrderId,
    eliminando: deleting,
    errorEliminar: deleteError,
    cargar: reload,
    nombrePerfil: getProfileName,
    cambiarEstado: updateOrderStatus,
    cerrarManual: closeOrderManually,
    guardarDescuento: saveDiscount,
    guardarCobrador: saveCollector,
    alternarVerificacionCobro: togglePaymentVerification,
    confirmarEliminarCobro: confirmDeletePayment,
    confirmarEliminarPedido: confirmDeleteOrder,
  };
}

export type ModalTipo = OrderModalType;
export const usePedidoDetalle = useOrderDetail;
