import {
  CheckCircle2,
  Edit,
  Percent,
  RotateCcw,
  Trash2,
  Undo2,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { formatOrderNumber, isTerminalOrder } from "@/lib/domain/orders";
import {
  canAssignCollector,
  canCancelOrder,
  canDeleteOrder,
  canEditDiscount,
  canEditOrder,
  canEvaluateOrder,
  canCloseOrderManually,
  canRegisterReturn,
} from "@/lib/domain/permissions";
import { getPendingBalanceUsd, type Order, type Profile } from "@/types";
import type { useOrderActions } from "@/lib/hooks/use-order-actions";

export interface BuildOrderMenuParams {
  order: Order;
  user: Profile | null;
  orderActions?: ReturnType<typeof useOrderActions>;
  router?: { push: (path: string) => void };
  formatRef?: (amount: number) => string;
  excludeDirectActions?: boolean;
}

export function buildOrderMenuItems({
  order,
  user,
  orderActions,
  router,
  formatRef = (n) => `$${n.toFixed(2)}`,
  excludeDirectActions = false,
}: BuildOrderMenuParams): CardAction[] {
  if (!user) return [];
  const items: CardAction[] = [];
  const balance = getPendingBalanceUsd(order);
  const isTerminal = isTerminalOrder(order.estado);
  const orderRef = formatOrderNumber(order);
  const canDelete = canDeleteOrder(user.role);

  // 1. Commercial operations and editing (constructive actions)
  // When excludeDirectActions is true, 'editar' is exposed directly on the card
  if (!excludeDirectActions && router && canEditOrder(user.role, user.id, order) && !isTerminal) {
    items.push({
      key: "editar",
      label: "Editar",
      icon: Edit,
      ariaLabel: `Editar pedido ${orderRef}`,
      onSelect: () => router.push(`/pedidos/${order.id}/editar`),
    });
  }

  if (orderActions && canAssignCollector(user.role)) {
    items.push({
      key: "asignar_cobrador",
      label: order.cobrador_asignado_id ? "Cambiar cobrador" : "Asignar cobrador",
      icon: UserCheck,
      ariaLabel: `Modificar cobrador pedido ${orderRef}`,
      onSelect: () => orderActions.openCollectorModal(order),
    });
  }

  if (orderActions && canEditDiscount(user.role) && !isTerminal) {
    items.push({
      key: "descuento",
      label: "Descuento",
      icon: Percent,
      ariaLabel: `Aplicar descuento pedido ${orderRef}`,
      onSelect: () => orderActions.openDiscountModal(order),
    });
  }

  // When excludeDirectActions is true, 'devolucion' is exposed directly on the card
  if (
    !excludeDirectActions &&
    orderActions &&
    canRegisterReturn(user.role) &&
    (order.estado === "entregado" || order.estado === "cerrado")
  ) {
    items.push({
      key: "devolucion",
      label: "Registrar devolución",
      icon: RotateCcw,
      ariaLabel: `Registrar devolución pedido ${orderRef}`,
      onSelect: () => orderActions.openReturnModal(order),
    });
  }

  // 3. Resolution and lifecycle actions (administrative)
  const hasConstructiveItems = items.length > 0;
  let resolutionDividerAdded = false;

  if (
    orderActions &&
    canCloseOrderManually(user.role) &&
    order.estado === "entregado" &&
    balance > 0
  ) {
    items.push({
      key: "cerrar_manual",
      label: `Cerrar cuenta (${formatRef(balance)})`,
      icon: CheckCircle2,
      ariaLabel: `Cerrar cuenta pedido ${orderRef}`,
      separator: hasConstructiveItems && !resolutionDividerAdded,
      onSelect: () => orderActions.openManualCloseModal(order),
    });
    resolutionDividerAdded = true;
  }

  if (orderActions && canCancelOrder(user.role) && !isTerminal) {
    items.push({
      key: "cancelar",
      label: "Cancelar",
      icon: Undo2,
      ariaLabel: `Cancelar pedido ${orderRef}`,
      separator: hasConstructiveItems && !resolutionDividerAdded,
      onSelect: () => orderActions.openCancelModal(order),
    });
    resolutionDividerAdded = true;
  }

  const canReject = canEvaluateOrder(user.role) && order.estado === "captado";
  if (orderActions && canReject) {
    items.push({
      key: "rechazar",
      label: "Rechazar",
      icon: XCircle,
      tone: "danger",
      ariaLabel: `Rechazar pedido ${orderRef}`,
      separator: hasConstructiveItems && !resolutionDividerAdded,
      onSelect: () => orderActions.openRejectModal(order),
    });
    resolutionDividerAdded = true;
  }

  // 4. Critical destructive action
  if (orderActions && canDelete) {
    items.push({
      key: "eliminar",
      label: "Eliminar",
      icon: Trash2,
      tone: "danger",
      ariaLabel: `Eliminar pedido ${orderRef}`,
      separator: items.length > 0,
      onSelect: () => orderActions.openDeleteModal(order),
    });
  }

  return items;
}
