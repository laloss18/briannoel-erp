import { isToday } from "@/lib/utils/date";
import { formatNumber, formatUsd } from "@/lib/utils/format";
import {
  getPendingBalanceUsd,
  type Customer,
  type Order,
  type Payment,
  type Profile,
  type ScheduledVisit,
} from "@/types";

export interface DashboardHomeData {
  clientes: Customer[];
  pedidos: Order[];
  cobros: Payment[];
  visitas: ScheduledVisit[];
}

export interface StatItem {
  label: string;
  value: string;
  amountUsd?: number;
}

function filterActiveRecords<T extends { deleted_at: string | null }>(items: T[]): T[] {
  return items.filter((item) => item.deleted_at === null);
}

/** Builds role-specific KPI summary cards for the home dashboard. */
export function buildProfileSummaryStats(
  profile: Profile,
  data: DashboardHomeData,
  formatCurrency: (amountUsd: number) => string = formatUsd,
): StatItem[] {
  const customers = filterActiveRecords(data.clientes);
  const orders = filterActiveRecords(data.pedidos);
  const visits = filterActiveRecords(data.visitas);
  const payments = data.cobros;

  switch (profile.role) {
    case "promotor": {
      const ownOrders = orders.filter((o) => o.promotor_id === profile.id);
      const capturedCount = ownOrders.filter((o) => o.estado === "captado").length;
      const withDebtCount = ownOrders.filter((o) => getPendingBalanceUsd(o) > 0).length;
      const activeToday = ownOrders.some((o) => isToday(o.fecha_pedido));
      return [
        {
          label: "Mis clientes",
          value: formatNumber(customers.filter((c) => c.user_id === profile.id).length),
        },
        { label: "Pedidos captados", value: formatNumber(capturedCount) },
        { label: "Con deuda", value: formatNumber(withDebtCount) },
        { label: "Asistencia hoy", value: activeToday ? "Activa" : "Sin registros" },
      ];
    }
    case "cobrador": {
      const assignedOverdue = orders.filter(
        (o) => o.deuda_estado === "vencido" && o.cobrador_asignado_id === profile.id,
      );
      const withBalance = assignedOverdue.filter((o) => getPendingBalanceUsd(o) > 0);
      const customerIds = new Set(assignedOverdue.map((o) => o.cliente_id));
      const totalReceivable = withBalance.reduce((sum, o) => sum + getPendingBalanceUsd(o), 0);
      const visitsToday = visits.filter(
        (v) => v.estado === "programada" && isToday(v.fecha_programada),
      ).length;
      return [
        { label: "Mi cartera", value: formatNumber(customerIds.size) },
        { label: "Visitas de hoy", value: formatNumber(visitsToday) },
        { label: "Por cobrar", value: formatCurrency(totalReceivable), amountUsd: totalReceivable },
        { label: "Vencidos", value: formatNumber(withBalance.length) },
      ];
    }
    case "supervisor": {
      const pendingEvaluation = orders.filter((o) => o.estado === "captado").length;
      const inTransit = orders.filter(
        (o) => o.estado === "evaluado" || o.estado === "entregado",
      ).length;
      const overdueOrders = orders.filter((o) => o.deuda_estado === "vencido");
      const overdueTotal = overdueOrders.reduce((sum, o) => sum + getPendingBalanceUsd(o), 0);
      const collectedToday = payments
        .filter((p) => isToday(p.fecha_cobro))
        .reduce((sum, p) => sum + p.monto_usd, 0);
      return [
        { label: "Por evaluar", value: formatNumber(pendingEvaluation) },
        { label: "En ruta", value: formatNumber(inTransit) },
        { label: "Cartera vencida", value: formatCurrency(overdueTotal), amountUsd: overdueTotal },
        { label: "Cobrado hoy", value: formatCurrency(collectedToday), amountUsd: collectedToday },
      ];
    }
    default: {
      const salesToday = orders
        .filter((o) => isToday(o.fecha_pedido) && o.estado !== "cancelado")
        .reduce((sum, o) => sum + o.monto_total_usd, 0);
      const collectedToday = payments
        .filter((p) => isToday(p.fecha_cobro))
        .reduce((sum, p) => sum + p.monto_usd, 0);
      return [
        { label: "Ventas de hoy", value: formatCurrency(salesToday), amountUsd: salesToday },
        { label: "Cobrado hoy", value: formatCurrency(collectedToday), amountUsd: collectedToday },
        {
          label: "Clientes activos",
          value: formatNumber(customers.filter((c) => c.activo).length),
        },
        {
          label: "Por evaluar",
          value: formatNumber(orders.filter((o) => o.estado === "captado").length),
        },
      ];
    }
  }
}

export type HomeData = DashboardHomeData;
export const resumenParaPerfil = buildProfileSummaryStats;
