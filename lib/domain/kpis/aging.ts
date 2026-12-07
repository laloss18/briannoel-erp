import { addDays, daysBetween, toDateOnly } from "@/lib/utils/date";
import { roundCurrency, type Customer, type Order, type Payment, type Zone } from "@/types";
import { buildOrderCohortSnapshot, indexActivePaymentsByOrder } from "./cohort";
import {
  EPSILON,
  type AgingBucket,
  type AgingSummary,
  type BppConfig,
  type BppOrderSnapshot,
  type ExpirationProjectionDay,
  type ExpirationProjectionZone,
  type PreventiveAlert,
  type SevenDayExpirationProjection,
} from "./types";

export function computeAgingBuckets(params: {
  pedidos: Order[];
  cobros: Payment[];
  corte: string;
  hoy: string;
  config: BppConfig;
}): AgingSummary {
  const { corte, hoy, config } = params;
  const paymentsByOrder = indexActivePaymentsByOrder(params.cobros);
  const snapshots = params.pedidos
    .map((o) =>
      buildOrderCohortSnapshot(o, paymentsByOrder.get(o.id) ?? [], corte, hoy, config),
    )
    .filter(
      (s): s is BppOrderSnapshot => s !== null && s.saldo > EPSILON && corte >= s.fechaVencimiento,
    );

  const buckets: AgingBucket[] = [
    { label: "0–15 días vencidos", pedidos: 0, monto: 0 },
    { label: "16–30 días vencidos", pedidos: 0, monto: 0 },
    { label: "31–60 días vencidos", pedidos: 0, monto: 0 },
    { label: "Más de 60 días vencidos", pedidos: 0, monto: 0 },
  ];

  for (const snapshot of snapshots) {
    const index =
      snapshot.diasVencido <= 15
        ? 0
        : snapshot.diasVencido <= 30
          ? 1
          : snapshot.diasVencido <= 60
            ? 2
            : 3;
    buckets[index].pedidos += 1;
    buckets[index].monto += snapshot.saldo;
  }

  return {
    corte,
    pedidos: snapshots.length,
    total: roundCurrency(snapshots.reduce((sum, s) => sum + s.saldo, 0)),
    buckets: buckets.map((b) => ({ ...b, monto: roundCurrency(b.monto) })),
  };
}

export function computeSevenDayExpirationProjection(params: {
  pedidos: Order[];
  cobros: Payment[];
  hoy: string;
  clientes?: Customer[];
  zonas?: Zone[];
}): SevenDayExpirationProjection {
  const todayIso = params.hoy;
  const dateList: string[] = [];
  for (let i = 0; i < 7; i++) {
    dateList.push(addDays(todayIso, i));
  }
  const desde = dateList[0];
  const hasta = dateList[dateList.length - 1];

  const customerMap = new Map<string, Customer>();
  if (params.clientes) {
    for (const c of params.clientes) customerMap.set(c.id, c);
  }
  const zoneNameMap = new Map<string, string>();
  if (params.zonas) {
    for (const z of params.zonas) zoneNameMap.set(z.id, z.nombre);
  }

  const paidByOrder = new Map<string, number>();
  for (const payment of params.cobros) {
    if (payment.deleted_at !== null) continue;
    paidByOrder.set(
      payment.pedido_id,
      (paidByOrder.get(payment.pedido_id) ?? 0) + payment.monto_usd,
    );
  }

  const dayBucketMap = new Map<string, { pedidosCount: number; montoUsd: number }>();
  for (const dateStr of dateList) {
    dayBucketMap.set(dateStr, { pedidosCount: 0, montoUsd: 0 });
  }

  const zoneBucketMap = new Map<
    string,
    { zonaNombre: string; pedidosCount: number; montoUsd: number }
  >();

  let totalUsd = 0;
  let totalPedidos = 0;

  for (const order of params.pedidos) {
    if (order.deleted_at !== null || order.estado === "cancelado") continue;
    const dueDate = toDateOnly(order.fecha_vencimiento);
    if (!dueDate || dueDate < desde || dueDate > hasta) continue;

    const paidAmount = paidByOrder.get(order.id) ?? 0;
    const forgiven = order.saldo_condonado_usd ?? 0;
    const remainingBalance = roundCurrency(
      Math.max(0, order.monto_total_usd - paidAmount - forgiven),
    );
    if (remainingBalance <= EPSILON) continue;

    totalPedidos += 1;
    totalUsd = roundCurrency(totalUsd + remainingBalance);

    const dayEntry = dayBucketMap.get(dueDate);
    if (dayEntry) {
      dayEntry.pedidosCount += 1;
      dayEntry.montoUsd = roundCurrency(dayEntry.montoUsd + remainingBalance);
    }

    const customer = customerMap.get(order.cliente_id);
    const zoneId = customer?.zona_id ?? "sin_zona";
    const zoneName = zoneNameMap.get(zoneId) ?? (zoneId === "sin_zona" ? "Sin zona" : "Zona");

    if (!zoneBucketMap.has(zoneId)) {
      zoneBucketMap.set(zoneId, { zonaNombre: zoneName, pedidosCount: 0, montoUsd: 0 });
    }
    const zoneEntry = zoneBucketMap.get(zoneId)!;
    zoneEntry.pedidosCount += 1;
    zoneEntry.montoUsd = roundCurrency(zoneEntry.montoUsd + remainingBalance);
  }

  const WEEKDAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const dias: ExpirationProjectionDay[] = dateList.map((fecha) => {
    const entry = dayBucketMap.get(fecha)!;
    const dateObj = new Date(`${fecha}T12:00:00Z`);
    const diaSemana = WEEKDAY_LABELS[dateObj.getUTCDay()];
    return {
      fecha,
      diaSemana,
      pedidosCount: entry.pedidosCount,
      montoUsd: entry.montoUsd,
    };
  });

  const zonas: ExpirationProjectionZone[] = Array.from(zoneBucketMap.entries())
    .map(([zonaId, data]) => ({
      zonaId,
      zonaNombre: data.zonaNombre,
      pedidosCount: data.pedidosCount,
      montoUsd: data.montoUsd,
    }))
    .sort((a, b) => b.montoUsd - a.montoUsd);

  return {
    desde,
    hasta,
    totalUsd,
    totalPedidos,
    dias,
    zonas,
  };
}

export function computePreventiveAlerts(params: {
  pedidos: Order[];
  cobros: Payment[];
  hoy: string;
}): PreventiveAlert[] {
  const todayIso = params.hoy;

  const paidByOrder = new Map<string, number>();
  for (const payment of params.cobros) {
    if (payment.deleted_at !== null) continue;
    paidByOrder.set(
      payment.pedido_id,
      (paidByOrder.get(payment.pedido_id) ?? 0) + payment.monto_usd,
    );
  }

  const alerts: PreventiveAlert[] = [];

  for (const order of params.pedidos) {
    if (order.deleted_at !== null || order.estado === "cancelado") continue;
    if (!order.fecha_vencimiento) continue;
    const dueDate = toDateOnly(order.fecha_vencimiento);
    if (!dueDate) continue;

    const remainingDays = daysBetween(todayIso, dueDate);
    if (remainingDays < 1 || remainingDays > 4) continue;

    const paidAmount = roundCurrency(paidByOrder.get(order.id) ?? 0);
    const remainingBalance = roundCurrency(Math.max(0, order.monto_total_usd - paidAmount));
    if (remainingBalance <= EPSILON) continue;

    alerts.push({
      pedidoId: order.id,
      clienteId: order.cliente_id,
      fechaVencimiento: dueDate,
      diasRestantes: remainingDays,
      montoTotalUsd: order.monto_total_usd,
      montoPagadoUsd: paidAmount,
      saldoPendienteUsd: remainingBalance,
    });
  }

  return alerts.sort((a, b) => a.diasRestantes - b.diasRestantes);
}
