import { addDays, daysBetween, subtractDays, toDateOnly } from "@/lib/utils/date";
import { roundCurrency, type Customer, type Order, type Payment, type Zone } from "@/types";

const EPSILON = 0.005;
const DEFAULT_GRACE_DAYS = 6;

export type BppDimension = "cobrador" | "supervisor";
export type BppMode = "base" | "total";
export type BppOrderState = "en_curso" | "vencido" | "moroso" | "pagado";

export interface BppConfig {
  recargoMoraPct: number;
  ventanaContadoDias: number;
  plazoCreditoDias: number;
  diasMora?: number;
}

export interface BppOrderSnapshot {
  pedido: Order;
  clienteId: string;
  pedidoId: string;
  fechaEntrega: string;
  fechaVencimiento: string;
  fechaConversion: string | null;
  tipoVentaOriginal: "credito" | "contado";
  tipoVentaAlCorte: "credito" | "contado";
  facturadoBase: number;
  recargoGenerado: number;
  totalAlCorte: number;
  cobrado: number;
  cobradoBase: number;
  cobradoAlVencerBase: number;
  cobradoVes: number;
  cobradoUsd: number;
  cobradoRecargo: number;
  cobradoVerificado: number;
  saldo: number;
  pagadoPosterior: number;
  sinAbonoAlVencer: boolean;
  sinAbonoAlCorte: boolean;
  estado: BppOrderState;
  diasVencido: number;
  cobradorId: string | null;
  supervisorId: string | null;
}

export interface BppPersonMetrics {
  id: string;
  pedidos: number;
  clientes: number;
  facturadoBase: number;
  cobrado: number;
  cobradoBase: number;
  cobradoVes: number;
  cobradoUsd: number;
  recargoGenerado: number;
  recargoCobrado: number;
  bpp: number | null;
  bppBase: number | null;
  sinAbonoAlVencer: number;
  vencidos: number;
  morosos: number;
  porCobrar: number;
  porCobrarBase: number;
}

export interface CohortKpiSummary {
  desde: string;
  hasta: string;
  corte: string;
  corteParcial: boolean;
  pedidos: number;
  pedidosDevueltos: number;
  clientes: number;
  facturadoBase: number;
  cobrado: number;
  cobradoBase: number;
  cobradoAlVencerBase: number;
  tasaCobroAlVencer: number;
  recargoGenerado: number;
  recargoCobrado: number;
  porCobrar: number;
  porCobrarBase: number;
  recuperacionPosterior: number;
  tasaVerificacion: number;
  bpp: number | null;
  bppBase: number | null;
  ticketPromedioBase: number;
  ticketPromedioTotal: number;
  porcentajeCobrado: number;
  porcentajeCobradoTotal: number;
  pagados: number;
  enCurso: number;
  vencidos: number;
  morosos: number;
  sinAbonoAlVencer: number;
  sinAbonoAlCorte: number;
  contado: { pedidos: number; cobrado: number; cobradoBase: number };
  credito: { pedidos: number; cobrado: number; cobradoBase: number };
  personas: BppPersonMetrics[];
  pedidosDetalle: BppOrderSnapshot[];
}

export interface AgingBucket {
  label: string;
  pedidos: number;
  monto: number;
}

export interface AgingSummary {
  corte: string;
  pedidos: number;
  total: number;
  buckets: AgingBucket[];
}

export interface CustomerAcquisitionMetrics {
  nuevos: number;
  reactivados: number;
}

export function isDateInRange(
  iso: string | null | undefined,
  startIso: string,
  endIso: string,
): boolean {
  const datePart = toDateOnly(iso);
  return datePart >= startIso && datePart <= endIso;
}

function isDeliveredOrder(order: Order): boolean {
  return (
    order.deleted_at === null &&
    order.fecha_entrega !== null &&
    (order.estado === "entregado" || order.estado === "cerrado")
  );
}

function indexActivePaymentsByOrder(payments: Payment[]): Map<string, Payment[]> {
  const index = new Map<string, Payment[]>();
  for (const payment of payments) {
    if (payment.deleted_at !== null) continue;
    const list = index.get(payment.pedido_id);
    if (list) {
      list.push(payment);
    } else {
      index.set(payment.pedido_id, [payment]);
    }
  }
  return index;
}

function sumPaymentsUpTo(payments: Payment[], cutoffDate?: string): number {
  let total = 0;
  for (const payment of payments) {
    if (cutoffDate && toDateOnly(payment.fecha_cobro) > cutoffDate) continue;
    total += payment.monto_usd;
  }
  return roundCurrency(total);
}

function buildOrderCohortSnapshot(
  order: Order,
  orderPayments: Payment[],
  cutoffDate: string,
  todayIso: string,
  config: BppConfig,
): BppOrderSnapshot | null {
  if (!isDeliveredOrder(order)) return null;
  const deliveryDate = toDateOnly(order.fecha_entrega);
  if (deliveryDate > cutoffDate) return null;

  const baseAmount = roundCurrency(
    Math.max(0, order.monto_total_usd - (order.recargo_mora_usd ?? 0)),
  );
  const billedBase = baseAmount > 0 ? baseAmount : roundCurrency(order.monto_total_usd);
  const originalSaleType = order.tipo_venta_original ?? order.tipo_venta;
  const cashWindowEnd = addDays(deliveryDate, config.ventanaContadoDias);
  const paidDuringCashWindow = sumPaymentsUpTo(orderPayments, cashWindowEnd);
  const convertedDueToUnpaid =
    originalSaleType === "contado" && paidDuringCashWindow + EPSILON < billedBase;
  const storedConversionDate = order.convertido_a_credito_at
    ? toDateOnly(order.convertido_a_credito_at)
    : null;
  const conversionDate = storedConversionDate ?? (convertedDueToUnpaid ? cashWindowEnd : null);
  const isConvertedAtCutoff = conversionDate !== null && conversionDate <= cutoffDate;
  const saleTypeAtCutoff: "credito" | "contado" =
    originalSaleType === "credito" || isConvertedAtCutoff ? "credito" : "contado";

  const dueDate =
    originalSaleType === "credito"
      ? toDateOnly(order.fecha_vencimiento)
      : isConvertedAtCutoff
        ? addDays(deliveryDate, config.plazoCreditoDias)
        : cashWindowEnd;

  const paymentsAtCutoff = orderPayments.filter(
    (p) => toDateOnly(p.fecha_cobro) <= cutoffDate,
  );
  const paidAtCutoff = roundCurrency(paymentsAtCutoff.reduce((sum, p) => sum + p.monto_usd, 0));
  const collectedVes = roundCurrency(
    paymentsAtCutoff.filter((p) => p.moneda === "VES").reduce((sum, p) => sum + p.monto, 0),
  );
  const collectedUsd = roundCurrency(
    paymentsAtCutoff.filter((p) => p.moneda === "USD").reduce((sum, p) => sum + p.monto, 0),
  );
  const paidByDueDate = sumPaymentsUpTo(orderPayments, dueDate);
  const graceDays = config.diasMora ?? DEFAULT_GRACE_DAYS;
  const lateFeeStartDate = addDays(dueDate, graceDays);
  const paidBeforeLateFee = sumPaymentsUpTo(orderPayments, lateFeeStartDate);

  const storedLateFee = roundCurrency(order.recargo_mora_usd ?? 0);
  let generatedLateFee = 0;
  if (cutoffDate > lateFeeStartDate) {
    if (storedLateFee > 0) {
      generatedLateFee = storedLateFee;
    } else if (paidBeforeLateFee + EPSILON < billedBase && billedBase > 0) {
      generatedLateFee = roundCurrency((billedBase * config.recargoMoraPct) / 100);
    }
  }

  const totalAtCutoff = roundCurrency(billedBase + generatedLateFee);
  const collectedTotal = roundCurrency(Math.min(paidAtCutoff, totalAtCutoff));
  const collectedBase = roundCurrency(Math.min(collectedTotal, billedBase));
  const collectedLateFee = roundCurrency(Math.max(0, collectedTotal - billedBase));
  const remainingBalance = roundCurrency(Math.max(0, totalAtCutoff - collectedTotal));
  const paidAfterCutoff = roundCurrency(
    Math.max(0, sumPaymentsUpTo(orderPayments, todayIso) - paidAtCutoff),
  );
  const verifiedAmount = roundCurrency(
    paymentsAtCutoff.filter((p) => p.verificado).reduce((sum, p) => sum + p.monto_usd, 0),
  );

  const daysOverdue = cutoffDate > dueDate ? daysBetween(dueDate, cutoffDate) : 0;
  const state: BppOrderState =
    remainingBalance <= EPSILON
      ? "pagado"
      : cutoffDate <= dueDate
        ? "en_curso"
        : daysOverdue > graceDays
          ? "moroso"
          : "vencido";

  return {
    pedido: order,
    clienteId: order.cliente_id,
    pedidoId: order.id,
    fechaEntrega: deliveryDate,
    fechaVencimiento: dueDate,
    fechaConversion: conversionDate,
    tipoVentaOriginal: originalSaleType,
    tipoVentaAlCorte: saleTypeAtCutoff,
    facturadoBase: billedBase,
    recargoGenerado: generatedLateFee,
    totalAlCorte: totalAtCutoff,
    cobrado: collectedTotal,
    cobradoBase: collectedBase,
    cobradoAlVencerBase: roundCurrency(Math.min(paidByDueDate, billedBase)),
    cobradoVes: collectedVes,
    cobradoUsd: collectedUsd,
    cobradoRecargo: collectedLateFee,
    cobradoVerificado: Math.min(verifiedAmount, collectedTotal),
    saldo: remainingBalance,
    pagadoPosterior: paidAfterCutoff,
    sinAbonoAlVencer:
      dueDate <= cutoffDate && paidByDueDate <= EPSILON && remainingBalance > EPSILON,
    sinAbonoAlCorte: paidAtCutoff <= EPSILON && remainingBalance > EPSILON,
    estado: state,
    diasVencido: daysOverdue,
    cobradorId: order.cobrador_asignado_id,
    supervisorId: order.supervisor_id,
  };
}

function groupSnapshotsByPerson(
  snapshots: BppOrderSnapshot[],
  dimension: BppDimension,
): BppPersonMetrics[] {
  const personMap = new Map<string, BppPersonMetrics>();
  const customerSets = new Map<string, Set<string>>();
  const resolvePersonId = (snapshot: BppOrderSnapshot): string =>
    (dimension === "cobrador" ? snapshot.cobradorId : snapshot.supervisorId) ?? "sin_asignar";

  for (const snapshot of snapshots) {
    const id = resolvePersonId(snapshot);
    const current = personMap.get(id) ?? {
      id,
      pedidos: 0,
      clientes: 0,
      facturadoBase: 0,
      cobrado: 0,
      cobradoBase: 0,
      cobradoVes: 0,
      cobradoUsd: 0,
      recargoGenerado: 0,
      recargoCobrado: 0,
      bpp: null,
      bppBase: null,
      sinAbonoAlVencer: 0,
      vencidos: 0,
      morosos: 0,
      porCobrar: 0,
      porCobrarBase: 0,
    };

    current.pedidos += 1;
    current.facturadoBase += snapshot.facturadoBase;
    current.cobrado += snapshot.cobrado;
    current.cobradoBase += snapshot.cobradoBase;
    current.cobradoVes += snapshot.cobradoVes;
    current.cobradoUsd += snapshot.cobradoUsd;
    current.recargoGenerado += snapshot.recargoGenerado;
    current.recargoCobrado += snapshot.cobradoRecargo;
    current.porCobrar += snapshot.saldo;
    current.porCobrarBase += Math.max(0, snapshot.facturadoBase - snapshot.cobradoBase);
    if (snapshot.sinAbonoAlVencer) current.sinAbonoAlVencer += 1;
    if (snapshot.estado === "vencido") current.vencidos += 1;
    if (snapshot.estado === "moroso") current.morosos += 1;
    personMap.set(id, current);

    let customerSet = customerSets.get(id);
    if (!customerSet) {
      customerSet = new Set<string>();
      customerSets.set(id, customerSet);
    }
    customerSet.add(snapshot.clienteId);
  }

  for (const person of personMap.values()) {
    person.clientes = customerSets.get(person.id)?.size ?? 0;
    person.bpp = person.pedidos > 0 ? roundCurrency(person.cobrado / person.pedidos) : null;
    person.bppBase =
      person.pedidos > 0 ? roundCurrency(person.cobradoBase / person.pedidos) : null;
    person.facturadoBase = roundCurrency(person.facturadoBase);
    person.cobrado = roundCurrency(person.cobrado);
    person.cobradoBase = roundCurrency(person.cobradoBase);
    person.cobradoVes = roundCurrency(person.cobradoVes);
    person.cobradoUsd = roundCurrency(person.cobradoUsd);
    person.recargoGenerado = roundCurrency(person.recargoGenerado);
    person.recargoCobrado = roundCurrency(person.recargoCobrado);
    person.porCobrar = roundCurrency(person.porCobrar);
    person.porCobrarBase = roundCurrency(person.porCobrarBase);
  }

  return [...personMap.values()].sort((a, b) => (b.bpp ?? -1) - (a.bpp ?? -1));
}

/**
 * Computes cohort collection KPIs (BPP, on-time collection rate, late fees, verification rate)
 * in O(N + M) time using pre-indexed payment lookups (ADR-31, ADR-32).
 */
export function computeCohortKpis(params: {
  pedidos: Order[];
  cobros: Payment[];
  desde: string;
  hasta: string;
  corte: string;
  hoy: string;
  config: BppConfig;
  dimension?: BppDimension;
}): CohortKpiSummary {
  const { desde, hasta, hoy, config } = params;
  const corte = params.hoy && params.corte > params.hoy ? params.hoy : params.corte;
  const corteParcial = params.corte > params.hoy;
  const cohortOrders = params.pedidos.filter((o) => {
    const deliveryDate = toDateOnly(o.fecha_entrega);
    return isDeliveredOrder(o) && deliveryDate >= desde && deliveryDate <= hasta;
  });
  const returnedCount = params.pedidos.filter(
    (o) =>
      o.deleted_at === null &&
      o.estado === "cancelado" &&
      o.motivo_rechazo?.toLowerCase().includes("devolución") &&
      isDateInRange(o.fecha_entrega, desde, hasta),
  ).length;

  const paymentsByOrder = indexActivePaymentsByOrder(params.cobros);
  const snapshots = cohortOrders
    .map((o) =>
      buildOrderCohortSnapshot(o, paymentsByOrder.get(o.id) ?? [], corte, hoy, config),
    )
    .filter((s): s is BppOrderSnapshot => s !== null);

  const sumBy = (selector: (s: BppOrderSnapshot) => number): number =>
    roundCurrency(snapshots.reduce((acc, s) => acc + selector(s), 0));

  const pedidos = snapshots.length;
  const facturadoBase = sumBy((s) => s.facturadoBase);
  const cobrado = sumBy((s) => s.cobrado);
  const cobradoBase = sumBy((s) => s.cobradoBase);
  const cobradoAlVencerBase = sumBy((s) => s.cobradoAlVencerBase);
  const recargoCobrado = sumBy((s) => s.cobradoRecargo);
  const porCobrar = sumBy((s) => s.saldo);
  const porCobrarBase = roundCurrency(Math.max(0, facturadoBase - cobradoBase));
  const recargoGenerado = sumBy((s) => s.recargoGenerado);
  const cobradoVerificado = sumBy((s) => s.cobradoVerificado);
  const recuperacionPosterior = sumBy((s) => s.pagadoPosterior);

  const cashSnapshots = snapshots.filter((s) => s.tipoVentaAlCorte === "contado");
  const creditSnapshots = snapshots.filter((s) => s.tipoVentaAlCorte === "credito");

  return {
    desde,
    hasta,
    corte,
    corteParcial,
    pedidos,
    pedidosDevueltos: returnedCount,
    clientes: new Set(snapshots.map((s) => s.clienteId)).size,
    facturadoBase,
    cobrado,
    cobradoBase,
    cobradoAlVencerBase,
    tasaCobroAlVencer:
      facturadoBase > 0 ? roundCurrency((cobradoAlVencerBase / facturadoBase) * 100) : 0,
    recargoGenerado,
    recargoCobrado,
    porCobrar,
    porCobrarBase,
    recuperacionPosterior,
    tasaVerificacion: cobrado > 0 ? roundCurrency((cobradoVerificado / cobrado) * 100) : 0,
    bpp: pedidos > 0 ? roundCurrency(cobrado / pedidos) : null,
    bppBase: pedidos > 0 ? roundCurrency(cobradoBase / pedidos) : null,
    ticketPromedioBase: pedidos > 0 ? roundCurrency(facturadoBase / pedidos) : 0,
    ticketPromedioTotal:
      pedidos > 0 ? roundCurrency((facturadoBase + recargoGenerado) / pedidos) : 0,
    porcentajeCobrado: facturadoBase > 0 ? roundCurrency((cobradoBase / facturadoBase) * 100) : 0,
    porcentajeCobradoTotal:
      facturadoBase + recargoGenerado > 0
        ? roundCurrency((cobrado / (facturadoBase + recargoGenerado)) * 100)
        : 0,
    pagados: snapshots.filter((s) => s.estado === "pagado").length,
    enCurso: snapshots.filter((s) => s.estado === "en_curso").length,
    vencidos: snapshots.filter((s) => s.estado === "vencido").length,
    morosos: snapshots.filter((s) => s.estado === "moroso").length,
    sinAbonoAlVencer: snapshots.filter((s) => s.sinAbonoAlVencer).length,
    sinAbonoAlCorte: snapshots.filter((s) => s.sinAbonoAlCorte).length,
    contado: {
      pedidos: cashSnapshots.length,
      cobrado: roundCurrency(cashSnapshots.reduce((sum, s) => sum + s.cobrado, 0)),
      cobradoBase: roundCurrency(cashSnapshots.reduce((sum, s) => sum + s.cobradoBase, 0)),
    },
    credito: {
      pedidos: creditSnapshots.length,
      cobrado: roundCurrency(creditSnapshots.reduce((sum, s) => sum + s.cobrado, 0)),
      cobradoBase: roundCurrency(creditSnapshots.reduce((sum, s) => sum + s.cobradoBase, 0)),
    },
    personas: groupSnapshotsByPerson(snapshots, params.dimension ?? "cobrador"),
    pedidosDetalle: snapshots,
  };
}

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
  rol: "promotor" | "supervisor" | "cobrador" | "admin" | "owner";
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
      if (order.supervisor_id === params.userId) {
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

export interface PromoterDefaultSummary {
  promotorId: string;
  totalPedidos: number;
  pedidosAlDia: number;
  pedidosVencidos: number;
  pedidosMorosos: number;
  facturadoBaseUsd: number;
  saldoMorosoUsd: number;
  tasaMoraPct: number;
  tasaCumplimientoPct: number;
  nivelRiesgo: "bajo" | "medio" | "alto";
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
    const remainingBalance = roundCurrency(Math.max(0, order.monto_total_usd - paidAmount));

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

export interface ExpirationProjectionDay {
  fecha: string;
  diaSemana: string;
  pedidosCount: number;
  montoUsd: number;
}

export interface ExpirationProjectionZone {
  zonaId: string;
  zonaNombre: string;
  pedidosCount: number;
  montoUsd: number;
}

export interface SevenDayExpirationProjection {
  desde: string;
  hasta: string;
  totalUsd: number;
  totalPedidos: number;
  dias: ExpirationProjectionDay[];
  zonas: ExpirationProjectionZone[];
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
    const remainingBalance = roundCurrency(Math.max(0, order.monto_total_usd - paidAmount));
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

export interface PreventiveAlert {
  pedidoId: string;
  clienteId: string;
  fechaVencimiento: string;
  diasRestantes: number;
  montoTotalUsd: number;
  montoPagadoUsd: number;
  saldoPendienteUsd: number;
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

export const computeBpp = computeCohortKpis;
export const calculateBpp = computeCohortKpis;
export const computeAging = computeAgingBuckets;
export const calculateAging = computeAgingBuckets;
export const computeActiveDays = computeActiveWorkDays;
export const getActiveDays = computeActiveWorkDays;
export const calculateNewAndReactivated = computeNewAndReactivatedCustomers;
export const calculateDefaultByPromoters = computePromoterDefaultRates;
export const calculate7DayExpirationProjection = computeSevenDayExpirationProjection;
export const calculatePreventiveAlerts = computePreventiveAlerts;
export const subtractDaysIso = subtractDays;
export const addDaysIso = addDays;
export const computePromoterDelinquency = computePromoterDefaultRates;
export const compute7DayExpirationForecast = computeSevenDayExpirationProjection;

export type BppModo = BppMode;
export type BppEstado = BppOrderState;
export type BppPedido = BppOrderSnapshot;
export type BppPersona = BppPersonMetrics;
export type BppPerson = BppPersonMetrics;
export type BppResumen = CohortKpiSummary;
export type BppSummary = CohortKpiSummary;
export type AgingResumen = AgingSummary;
export type NuevosReactivados = CustomerAcquisitionMetrics;
export type PromotorMoraResumen = PromoterDefaultSummary;
export type ProyeccionDia = ExpirationProjectionDay;
export type ProyeccionZona = ExpirationProjectionZone;
export type ProyeccionCobranza7Dias = SevenDayExpirationProjection;
export type CollectionProjection7Days = SevenDayExpirationProjection;
export type AlertaPreventiva = PreventiveAlert;
export { toDateOnly };
export const soloFecha = toDateOnly;
export const sumarDias = addDays;
export const restarDias = subtractDays;
export const diasEntre = daysBetween;
export const enRango = isDateInRange;
export const calcularBpp = computeCohortKpis;
export const calcularAging = computeAgingBuckets;
export const calcularNuevosReactivados = computeNewAndReactivatedCustomers;
export const diasActivos = computeActiveWorkDays;
export const calcularMoraPorPromotores = computePromoterDefaultRates;
export const calcularProyeccionVencimientos7Dias = computeSevenDayExpirationProjection;
export const calcularAlertasPreventivas = computePreventiveAlerts;
