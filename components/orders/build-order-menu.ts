import {
  CheckCircle2,
  Edit,
  Eye,
  Percent,
  Trash2,
  Undo2,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { getShortOrderId, isTerminalOrder } from "@/lib/domain/orders";
import {
  canAssignCollector,
  canCancelOrder,
  canDeleteOrder,
  canEditDiscount,
  canEditOrder,
  canEvaluateOrder,
  canManualCloseOrder,
} from "@/lib/domain/permissions";
import { getPendingBalanceUsd, type Order, type Profile } from "@/types";
import type { useOrderActions } from "@/lib/hooks/use-order-actions";

export interface BuildOrderMenuParams {
  order: Order;
  user: Profile | null;
  orderActions?: ReturnType<typeof useOrderActions>;
  router?: { push: (path: string) => void };
  formatRef?: (amount: number) => string;
}

export function buildOrderMenuItems({
  order,
  user,
  orderActions,
  router,
  formatRef = (n) => `$${n.toFixed(2)}`,
}: BuildOrderMenuParams): CardAction[] {
  if (!user) return [];
  const items: CardAction[] = [];
  const balance = getPendingBalanceUsd(order);
  const isTerminal = isTerminalOrder(order.estado);
  const canDelete = canDeleteOrder(user.role);

  // 1. Ver detalle (siempre accesible para navegar al detalle)
  if (router) {
    items.push({
      key: "ver_detalle",
      label: "Ver detalles",
      icon: Eye,
      ariaLabel: `Ver detalles del pedido ${getShortOrderId(order.id)}`,
      onSelect: () => router.push(`/pedidos/${order.id}`),
    });
  }

  // 2. Operaciones y edición comercial (constructivas)
  if (router && canEditOrder(user.role, user.id, order) && !isTerminal) {
    items.push({
      key: "editar",
      label: "Editar",
      icon: Edit,
      ariaLabel: `Editar pedido ${getShortOrderId(order.id)}`,
      onSelect: () => router.push(`/pedidos/${order.id}/editar`),
    });
  }

  if (orderActions && canAssignCollector(user.role)) {
    items.push({
      key: "asignar_cobrador",
      label: order.cobrador_asignado_id ? "Cambiar cobrador" : "Asignar cobrador",
      icon: UserCheck,
      ariaLabel: `Modificar cobrador pedido ${getShortOrderId(order.id)}`,
      onSelect: () => orderActions.openCollectorModal(order),
    });
  }

  if (orderActions && canEditDiscount(user.role) && !isTerminal) {
    items.push({
      key: "descuento",
      label: "Descuento",
      icon: Percent,
      ariaLabel: `Aplicar descuento pedido ${getShortOrderId(order.id)}`,
      onSelect: () => orderActions.openDiscountModal(order),
    });
  }

  // 3. Resolución y ciclo de vida (administrativas)
  const hasConstructiveItems = items.length > 0;
  let resolutionDividerAdded = false;

  if (
    orderActions &&
    canManualCloseOrder(user.role) &&
    order.estado === "entregado" &&
    balance > 0 &&
    balance <= 1.0
  ) {
    items.push({
      key: "cerrar_manual",
      label: `Cerrar cuenta (${formatRef(balance)})`,
      icon: CheckCircle2,
      ariaLabel: `Cerrar cuenta pedido ${getShortOrderId(order.id)}`,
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
      ariaLabel: `Cancelar pedido ${getShortOrderId(order.id)}`,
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
      ariaLabel: `Rechazar pedido ${getShortOrderId(order.id)}`,
      separator: hasConstructiveItems && !resolutionDividerAdded,
      onSelect: () => orderActions.openRejectModal(order),
    });
    resolutionDividerAdded = true;
  }

  // 4. Acción destructiva crítica
  if (orderActions && canDelete) {
    items.push({
      key: "eliminar",
      label: "Eliminar",
      icon: Trash2,
      tone: "danger",
      ariaLabel: `Eliminar pedido ${getShortOrderId(order.id)}`,
      separator: items.length > 0,
      onSelect: () => orderActions.openDeleteModal(order),
    });
  }

  return items;
}
