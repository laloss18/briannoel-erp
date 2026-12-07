import { addDays, toDateOnly } from "@/lib/utils/date";
import { roundCurrency, type Customer, type Order, type Payment, type Role } from "@/types";
import {
  DEFAULT_GRACE_DAYS,
  EPSILON,
  type CustomerAcquisitionMetrics,
  type PromoterDefaultSummary,
} from "./types";

export function computeNewAndReactivatedCustomers(params: {
  clientes: Customer[];
  pedidos: Order[];
  inicio: string;
  fin: string;
}): CustomerAcquisitionMetrics {
  const datesByCustomer = new Map<string, string[]>();
  for (const order of params.pedidos) {
    if (order.deleted_at !== null || order.estado === "cancelado") continue;
    const dateStr = toDateOnly(order.fecha_pedido);
    const list = datesByCustomer.get(order.cliente_id);
    if (list) {
      list.push(dateStr);
    } else {
      datesByCustomer.set(order.cliente_id, [dateStr]);
    }
  }

  let nuevos = 0;
  let reactivados = 0;

  for (const customer of params.clientes) {
    const customerDates = datesByCustomer.get(customer.id);
    if (!customerDates || customerDates.length === 0) continue;
    customerDates.sort();

    const periodDates = customerDates.filter((d) => d >= params.inicio && d <= params.fin);
    if (periodDates.length === 0) continue;

    const firstHistoricalDate = customerDates[0];
    const firstPeriodDate = periodDates[0];

    if (firstHistoricalDate >= params.inicio && firstHistoricalDate <= params.fin) {
      nuevos += 1;
      continue;
    }

    const previousDates = customerDates.filter((d) => d < firstPeriodDate);
    if (previousDates.length > 0) {
      const lastPreviousDate = previousDates[previousDates.length - 1];
      const diffMs =
        new Date(firstPeriodDate).getTime() - new Date(lastPreviousDate).getTime();
      const inactiveDays = Math.floor(diffMs / 86_400_000);
      if (inactiveDays > 15) {
        reactivados += 1;
      }
    }
  }

  return { nuevos, reactivados };
}

export function computeActiveWorkDays(params: {
  pedidos: Order[];
  cobros: Payment[];
  userId: string;
  rol: Role;
  inicio: string;
  fin: string;
}): Set<string> {
  const activeDays = new Set<string>();
  const recordDay = (iso: string | null) => {
    const day = toDateOnly(iso);
    if (day >= params.inicio && day <= params.fin) activeDays.add(day);
  };

  if (params.rol === "promotor") {
    for (const order of params.pedidos) {
      if (order.promotor_id === params.userId) recordDay(order.fecha_pedido);
    }
  } else if (params.rol === "supervisor") {
    for (const order of params.pedidos) {
      if (order.supervisor_id === params.userId || order.promotor_id === params.userId) {
        recordDay(order.fecha_pedido);
        if (order.fecha_entrega) recordDay(order.fecha_entrega);
      }
    }
  } else if (params.rol === "cobrador") {
    for (const payment of params.cobros) {
      if (payment.cobrador_id === params.userId || payment.registrado_por === params.userId) {
        recordDay(payment.fecha_cobro);
      }
    }
  }
  return activeDays;
}

export function computePromoterDefaultRates(params: {
  pedidos: Order[];
  cobros: Payment[];
  hoy: string;
  diasMora?: number;
}): PromoterDefaultSummary[] {
  const graceDays = params.diasMora ?? DEFAULT_GRACE_DAYS;
  const todayIso = params.hoy;

  const validOrders = params.pedidos.filter(
    (o) => o.deleted_at === null && o.fecha_entrega !== null && o.estado !== "cancelado",
  );

  const paidByOrder = new Map<string, number>();
  for (const payment of params.cobros) {
    if (payment.deleted_at !== null) continue;
    paidByOrder.set(
      payment.pedido_id,
      (paidByOrder.get(payment.pedido_id) ?? 0) + payment.monto_usd,
    );
  }

  const statsByPromoter = new Map<
    string,
    {
      totalPedidos: number;
      pedidosAlDia: number;
      pedidosVencidos: number;
      pedidosMorosos: number;
      facturadoBaseUsd: number;
      saldoMorosoUsd: number;
    }
  >();

  for (const order of validOrders) {
    const promoterId = order.promotor_id || "sin_asignar";
    let entry = statsByPromoter.get(promoterId);
    if (!entry) {
      entry = {
        totalPedidos: 0,
        pedidosAlDia: 0,
        pedidosVencidos: 0,
        pedidosMorosos: 0,
        facturadoBaseUsd: 0,
        saldoMorosoUsd: 0,
      };
      statsByPromoter.set(promoterId, entry);
    }
    entry.totalPedidos += 1;

    const baseAmount = roundCurrency(
      Math.max(0, order.monto_total_usd - (order.recargo_mora_usd ?? 0)),
    );
    entry.facturadoBaseUsd = roundCurrency(entry.facturadoBaseUsd + baseAmount);

    const paidAmount = roundCurrency(paidByOrder.get(order.id) ?? 0);
    const forgiven = order.saldo_condonado_usd ?? 0;
    const remainingBalance = roundCurrency(
      Math.max(0, order.monto_total_usd - paidAmount - forgiven),
    );

    if (remainingBalance <= EPSILON) {
      entry.pedidosAlDia += 1;
      continue;
    }

    const dueDate = toDateOnly(order.fecha_vencimiento);
    const lateFeeStartDate = addDays(dueDate, graceDays);

    if (todayIso <= dueDate) {
      entry.pedidosAlDia += 1;
    } else if (todayIso <= lateFeeStartDate) {
      entry.pedidosVencidos += 1;
    } else {
      entry.pedidosMorosos += 1;
      entry.saldoMorosoUsd = roundCurrency(entry.saldoMorosoUsd + remainingBalance);
    }
  }

  const summaries: PromoterDefaultSummary[] = [];
  for (const [promotorId, entry] of statsByPromoter.entries()) {
    const total = entry.totalPedidos;
    const defaultRate = total > 0 ? roundCurrency((entry.pedidosMorosos / total) * 100) : 0;
    const complianceRate =
      total > 0 ? roundCurrency(((total - entry.pedidosMorosos) / total) * 100) : 100;
    const riskLevel: "bajo" | "medio" | "alto" =
      defaultRate <= 10 ? "bajo" : defaultRate <= 20 ? "medio" : "alto";

    summaries.push({
      promotorId,
      totalPedidos: entry.totalPedidos,
      pedidosAlDia: entry.pedidosAlDia,
      pedidosVencidos: entry.pedidosVencidos,
      pedidosMorosos: entry.pedidosMorosos,
      facturadoBaseUsd: entry.facturadoBaseUsd,
      saldoMorosoUsd: entry.saldoMorosoUsd,
      tasaMoraPct: defaultRate,
      tasaCumplimientoPct: complianceRate,
      nivelRiesgo: riskLevel,
    });
  }

  return summaries.sort((a, b) => b.tasaMoraPct - a.tasaMoraPct);
}
