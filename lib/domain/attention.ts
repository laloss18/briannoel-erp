import type { Tone } from "@/lib/utils/labels";
import type { Customer, Order, Payment, Profile, VehicleStock } from "@/types";

export interface AttentionItem {
  id: string;
  titulo: string;
  descripcion: string;
  tone: Tone;
  href: string;
  count: number;
}

export interface AttentionInputData {
  pedidos: Order[];
  cobros: Payment[];
  stock?: VehicleStock[];
  clientes: Customer[];
}

/** Computes role-prioritized operational alerts for the home dashboard. */
export function computeAttentionItems(user: Profile, data: AttentionInputData): AttentionItem[] {
  const items: AttentionItem[] = [];
  const activeOrders = data.pedidos.filter((o) => o.deleted_at === null);
  const activePayments = data.cobros.filter((p) => p.deleted_at === null);

  switch (user.role) {
    case "promotor": {
      const overdueOrders = activeOrders.filter(
        (o) => o.promotor_id === user.id && o.deuda_estado === "vencido",
      );
      if (overdueOrders.length > 0) {
        items.push({
          id: "pedidos-vencidos",
          titulo: "Pedidos con mora",
          descripcion: `${overdueOrders.length} ${overdueOrders.length === 1 ? "pedido tiene" : "pedidos tienen"} cobro vencido`,
          tone: "danger",
          href: "/pedidos?estado=todos",
          count: overdueOrders.length,
        });
      }
      break;
    }

    case "supervisor": {
      const pendingEvaluation = activeOrders.filter((o) => o.estado === "captado");
      if (pendingEvaluation.length > 0) {
        items.push({
          id: "pedidos-por-evaluar",
          titulo: "Pedidos por evaluar",
          descripcion: `${pendingEvaluation.length} ${pendingEvaluation.length === 1 ? "pedido requiere" : "pedidos requieren"} tu aprobación`,
          tone: "warning",
          href: "/pedidos?estado=captado",
          count: pendingEvaluation.length,
        });
      }

      const pendingDelivery = activeOrders.filter((o) => o.estado === "evaluado");
      if (pendingDelivery.length > 0) {
        items.push({
          id: "pedidos-por-entregar",
          titulo: "Pedidos por entregar",
          descripcion: `${pendingDelivery.length} ${pendingDelivery.length === 1 ? "pedido listo" : "pedidos listos"} para despacho`,
          tone: "info",
          href: "/pedidos?estado=evaluado",
          count: pendingDelivery.length,
        });
      }
      break;
    }

    case "cobrador": {
      const assignedOverdue = activeOrders.filter(
        (o) => o.cobrador_asignado_id === user.id && o.deuda_estado === "vencido",
      );
      if (assignedOverdue.length > 0) {
        items.push({
          id: "cobros-vencidos",
          titulo: "Cobros en mora asignados",
          descripcion: `${assignedOverdue.length} ${assignedOverdue.length === 1 ? "deuda vencida requiere" : "deudas vencidas requieren"} gestión prioritaria`,
          tone: "danger",
          href: "/pedidos?estado=todos",
          count: assignedOverdue.length,
        });
      }
      break;
    }

    case "admin":
    case "owner": {
      const unverifiedPayments = activePayments.filter((p) => !p.verificado);
      if (unverifiedPayments.length > 0) {
        items.push({
          id: "cobros-sin-verificar",
          titulo: "Cobros por verificar",
          descripcion: `${unverifiedPayments.length} ${unverifiedPayments.length === 1 ? "cobro requiere" : "cobros requieren"} conciliación contable`,
          tone: "warning",
          href: "/cobros?verificado=no",
          count: unverifiedPayments.length,
        });
      }

      const capturedOrders = activeOrders.filter((o) => o.estado === "captado");
      if (capturedOrders.length > 0) {
        items.push({
          id: "pedidos-por-evaluar",
          titulo: "Pedidos por evaluar",
          descripcion: `${capturedOrders.length} ${capturedOrders.length === 1 ? "pedido espera" : "pedidos esperan"} evaluación comercial`,
          tone: "info",
          href: "/pedidos?estado=captado",
          count: capturedOrders.length,
        });
      }

      const overduePortfolio = activeOrders.filter((o) => o.deuda_estado === "vencido");
      if (overduePortfolio.length > 0) {
        items.push({
          id: "deudas-vencidas",
          titulo: "Cartera en mora",
          descripcion: `${overduePortfolio.length} ${overduePortfolio.length === 1 ? "pedido vencido" : "pedidos vencidos"} en la cartera`,
          tone: "danger",
          href: "/pedidos?estado=todos",
          count: overduePortfolio.length,
        });
      }
      break;
    }
  }

  return items;
}

export type ItemAtencion = AttentionItem;
export type DatosAtencion = AttentionInputData;
export const calcularAtencion = computeAttentionItems;
