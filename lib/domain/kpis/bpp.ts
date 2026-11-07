import { toDateOnly } from "@/lib/utils/date";
import { roundCurrency, type Order, type Payment } from "@/types";
import {
  buildOrderCohortSnapshot,
  indexActivePaymentsByOrder,
  isDateInRange,
  isDeliveredOrder,
} from "./cohort";
import type {
  BppConfig,
  BppDimension,
  BppOrderSnapshot,
  BppPersonMetrics,
  CohortKpiSummary,
} from "./types";

export function groupSnapshotsByPerson(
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
