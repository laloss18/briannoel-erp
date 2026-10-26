import { redondear2, type Cliente, type Cobro, type Pedido, type Zona } from "@/types";

const MS_DIA = 86_400_000;
const EPS = 0.005;
const DIA_MORA_DEFAULT = 6;

export type BppDimension = "cobrador" | "supervisor";
export type BppModo = "base" | "total";
export type BppEstado = "en_curso" | "vencido" | "moroso" | "pagado";

export interface BppConfig {
  recargoMoraPct: number;
  ventanaContadoDias: number;
  plazoCreditoDias: number;
  diasMora?: number;
}

export interface BppPedido {
  pedido: Pedido;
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
  estado: BppEstado;
  diasVencido: number;
  cobradorId: string | null;
  supervisorId: string | null;
}

export interface BppPersona {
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

export interface BppResumen {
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
  personas: BppPersona[];
  pedidosDetalle: BppPedido[];
}

export interface AgingBucket {
  label: string;
  pedidos: number;
  monto: number;
}

export interface AgingResumen {
  corte: string;
  pedidos: number;
  total: number;
  buckets: AgingBucket[];
}

export interface NuevosReactivados {
  nuevos: number;
  reactivados: number;
}

export function soloFecha(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : "";
}

export function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${soloFecha(iso)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function restarDias(iso: string, dias: number): string {
  return sumarDias(iso, -dias);
}

export function diasEntre(desde: string, hasta: string): number {
  const a = new Date(`${soloFecha(desde)}T00:00:00Z`).getTime();
  const b = new Date(`${soloFecha(hasta)}T00:00:00Z`).getTime();
  return Math.round((b - a) / MS_DIA);
}

export function enRango(iso: string | null | undefined, inicio: string, fin: string): boolean {
  const d = soloFecha(iso);
  return d >= inicio && d <= fin;
}

function esPedidoEntregado(pedido: Pedido): boolean {
  return (
    pedido.deleted_at === null &&
    pedido.fecha_entrega !== null &&
    (pedido.estado === "entregado" ||
      pedido.estado === "pagado_parcial" ||
      pedido.estado === "pagado_total")
  );
}

function sumaCobros(cobros: Cobro[], hasta?: string): number {
  let total = 0;
  for (const c of cobros) {
    if (hasta && soloFecha(c.fecha_cobro) > hasta) continue;
    total += c.monto_usd;
  }
  return redondear2(total);
}

function snapshotPedido(
  pedido: Pedido,
  cobros: Cobro[],
  corte: string,
  hoy: string,
  config: BppConfig,
): BppPedido | null {
  if (!esPedidoEntregado(pedido)) return null;
  const entrega = soloFecha(pedido.fecha_entrega);
  if (entrega > corte) return null;

  const cobrosPedido = cobros.filter((c) => c.pedido_id === pedido.id && c.deleted_at === null);
  const base = redondear2(
    Math.max(0, pedido.monto_total_usd - (pedido.recargo_mora_usd ?? 0)),
  );
  const facturadoBase = base > 0 ? base : redondear2(pedido.monto_total_usd);
  const original = pedido.tipo_venta_original ?? pedido.tipo_venta;
  const ventana = sumarDias(entrega, config.ventanaContadoDias);
  const pagadoVentana = sumaCobros(cobrosPedido, ventana);
  const conversionPorPago = original === "contado" && pagadoVentana + EPS < facturadoBase;
  const conversionGuardada = pedido.convertido_a_credito_at
    ? soloFecha(pedido.convertido_a_credito_at)
    : null;
  const conversionFecha = conversionGuardada ?? (conversionPorPago ? ventana : null);
  const convertido = conversionFecha !== null && conversionFecha <= corte;
  const tipoAlCorte: "credito" | "contado" =
    original === "credito" || convertido ? "credito" : "contado";

  const vencimiento =
    original === "credito"
      ? soloFecha(pedido.fecha_vencimiento)
      : convertido
        ? sumarDias(entrega, config.plazoCreditoDias)
        : ventana;

  const cobrosAlCorte = cobrosPedido.filter((c) => soloFecha(c.fecha_cobro) <= corte);
  const pagadoAlCorte = redondear2(cobrosAlCorte.reduce((s, c) => s + c.monto_usd, 0));
  const cobradoVes = redondear2(
    cobrosAlCorte.filter((c) => c.moneda === "VES").reduce((s, c) => s + c.monto, 0),
  );
  const cobradoUsd = redondear2(
    cobrosAlCorte.filter((c) => c.moneda === "USD").reduce((s, c) => s + c.monto, 0),
  );
  const pagadoHastaVencimiento = sumaCobros(cobrosPedido, vencimiento);
  const diasMora = config.diasMora ?? DIA_MORA_DEFAULT;
  const moraDesde = sumarDias(vencimiento, diasMora);
  const pagadoAntesMora = sumaCobros(cobrosPedido, moraDesde);

  const recargoGuardado = redondear2(pedido.recargo_mora_usd ?? 0);
  let recargo = 0;
  if (corte > moraDesde) {
    if (recargoGuardado > 0) {
      recargo = recargoGuardado;
    } else if (pagadoAntesMora + EPS < facturadoBase && facturadoBase > 0) {
      recargo = redondear2((facturadoBase * config.recargoMoraPct) / 100);
    }
  }

  const total = redondear2(facturadoBase + recargo);
  const cobrado = redondear2(Math.min(pagadoAlCorte, total));
  const cobradoBase = redondear2(Math.min(cobrado, facturadoBase));
  const cobradoRecargo = redondear2(Math.max(0, cobrado - facturadoBase));
  const saldo = redondear2(Math.max(0, total - cobrado));
  const pagadoPosterior = redondear2(
    Math.max(0, sumaCobros(cobrosPedido, hoy) - pagadoAlCorte),
  );
  const verificado = redondear2(
    cobrosAlCorte.filter((c) => c.verificado).reduce((s, c) => s + c.monto_usd, 0),
  );

  const diasVencido = corte > vencimiento ? diasEntre(vencimiento, corte) : 0;
  const estado: BppEstado =
    saldo <= EPS
      ? "pagado"
      : corte <= vencimiento
        ? "en_curso"
        : diasVencido > diasMora
          ? "moroso"
          : "vencido";

  return {
    pedido,
    clienteId: pedido.cliente_id,
    pedidoId: pedido.id,
    fechaEntrega: entrega,
    fechaVencimiento: vencimiento,
    fechaConversion: conversionFecha,
    tipoVentaOriginal: original,
    tipoVentaAlCorte: tipoAlCorte,
    facturadoBase,
    recargoGenerado: recargo,
    totalAlCorte: total,
    cobrado,
    cobradoBase,
    cobradoAlVencerBase: redondear2(Math.min(pagadoHastaVencimiento, facturadoBase)),
    cobradoVes,
    cobradoUsd,
    cobradoRecargo,
    cobradoVerificado: Math.min(verificado, cobrado),
    saldo,
    pagadoPosterior,
    sinAbonoAlVencer:
      vencimiento <= corte && pagadoHastaVencimiento <= EPS && saldo > EPS,
    sinAbonoAlCorte: pagadoAlCorte <= EPS && saldo > EPS,
    estado,
    diasVencido,
    cobradorId: pedido.cobrador_asignado_id,
    supervisorId: pedido.supervisor_id,
  };
}

function agruparPersonas(
  pedidos: BppPedido[],
  dimension: BppDimension,
): BppPersona[] {
  const mapa = new Map<string, BppPersona>();
  const idPersona = (p: BppPedido): string =>
    (dimension === "cobrador" ? p.cobradorId : p.supervisorId) ?? "sin_asignar";

  for (const p of pedidos) {
    const id = idPersona(p);
    const actual =
      mapa.get(id) ??
      {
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
    actual.pedidos += 1;
    actual.facturadoBase += p.facturadoBase;
    actual.cobrado += p.cobrado;
    actual.cobradoBase += p.cobradoBase;
    actual.cobradoVes += p.cobradoVes;
    actual.cobradoUsd += p.cobradoUsd;
    actual.recargoGenerado += p.recargoGenerado;
    actual.recargoCobrado += p.cobradoRecargo;
    actual.porCobrar += p.saldo;
    actual.porCobrarBase += Math.max(0, p.facturadoBase - p.cobradoBase);
    if (p.sinAbonoAlVencer) actual.sinAbonoAlVencer += 1;
    if (p.estado === "vencido") actual.vencidos += 1;
    if (p.estado === "moroso") actual.morosos += 1;
    mapa.set(id, actual);
  }

  for (const persona of mapa.values()) {
    const clientes = new Set(
      pedidos.filter((p) => idPersona(p) === persona.id).map((p) => p.clienteId),
    );
    persona.clientes = clientes.size;
    persona.bpp = persona.pedidos > 0 ? redondear2(persona.cobrado / persona.pedidos) : null;
    persona.bppBase =
      persona.pedidos > 0 ? redondear2(persona.cobradoBase / persona.pedidos) : null;
    persona.facturadoBase = redondear2(persona.facturadoBase);
    persona.cobrado = redondear2(persona.cobrado);
    persona.cobradoBase = redondear2(persona.cobradoBase);
    persona.cobradoVes = redondear2(persona.cobradoVes);
    persona.cobradoUsd = redondear2(persona.cobradoUsd);
    persona.recargoGenerado = redondear2(persona.recargoGenerado);
    persona.recargoCobrado = redondear2(persona.recargoCobrado);
    persona.porCobrar = redondear2(persona.porCobrar);
    persona.porCobrarBase = redondear2(persona.porCobrarBase);
  }

  return [...mapa.values()].sort((a, b) => (b.bpp ?? -1) - (a.bpp ?? -1));
}

export function calcularBpp(params: {
  pedidos: Pedido[];
  cobros: Cobro[];
  desde: string;
  hasta: string;
  corte: string;
  hoy: string;
  config: BppConfig;
  dimension?: BppDimension;
}): BppResumen {
  const { desde, hasta, hoy, config } = params;
  const corte = params.hoy && params.corte > params.hoy ? params.hoy : params.corte;
  const corteParcial = params.corte > params.hoy;
  const cohorte = params.pedidos.filter((p) => {
    const entrega = soloFecha(p.fecha_entrega);
    return esPedidoEntregado(p) && entrega >= desde && entrega <= hasta;
  });
  const devueltos = params.pedidos.filter(
    (p) =>
      p.deleted_at === null &&
      p.estado === "devuelto" &&
      enRango(p.fecha_entrega, desde, hasta),
  ).length;

  const snapshots = cohorte
    .map((p) => snapshotPedido(p, params.cobros, corte, hoy, config))
    .filter((p): p is BppPedido => p !== null);

  const suma = (fn: (p: BppPedido) => number): number =>
    redondear2(snapshots.reduce((s, p) => s + fn(p), 0));

  const pedidos = snapshots.length;
  const facturadoBase = suma((p) => p.facturadoBase);
  const cobrado = suma((p) => p.cobrado);
  const cobradoBase = suma((p) => p.cobradoBase);
  const cobradoAlVencerBase = suma((p) => p.cobradoAlVencerBase);
  const recargoCobrado = suma((p) => p.cobradoRecargo);
  const porCobrar = suma((p) => p.saldo);
  const porCobrarBase = redondear2(Math.max(0, facturadoBase - cobradoBase));
  const recargoGenerado = suma((p) => p.recargoGenerado);
  const cobradoVerificado = suma((p) => p.cobradoVerificado);
  const pagosAlCorte = suma((p) => p.cobrado);
  const recuperacionPosterior = suma((p) => p.pagadoPosterior);

  const contado = snapshots.filter((p) => p.tipoVentaAlCorte === "contado");
  const credito = snapshots.filter((p) => p.tipoVentaAlCorte === "credito");

  return {
    desde,
    hasta,
    corte,
    corteParcial,
    pedidos,
    pedidosDevueltos: devueltos,
    clientes: new Set(snapshots.map((p) => p.clienteId)).size,
    facturadoBase,
    cobrado,
    cobradoBase,
    cobradoAlVencerBase,
    tasaCobroAlVencer:
      facturadoBase > 0 ? redondear2((cobradoAlVencerBase / facturadoBase) * 100) : 0,
    recargoGenerado,
    recargoCobrado,
    porCobrar,
    porCobrarBase,
    recuperacionPosterior,
    tasaVerificacion: pagosAlCorte > 0 ? redondear2((cobradoVerificado / pagosAlCorte) * 100) : 0,
    bpp: pedidos > 0 ? redondear2(cobrado / pedidos) : null,
    bppBase: pedidos > 0 ? redondear2(cobradoBase / pedidos) : null,
    ticketPromedioBase: pedidos > 0 ? redondear2(facturadoBase / pedidos) : 0,
    ticketPromedioTotal: pedidos > 0 ? redondear2((facturadoBase + recargoGenerado) / pedidos) : 0,
    porcentajeCobrado: facturadoBase > 0 ? redondear2((cobradoBase / facturadoBase) * 100) : 0,
    porcentajeCobradoTotal:
      facturadoBase + recargoGenerado > 0
        ? redondear2((cobrado / (facturadoBase + recargoGenerado)) * 100)
        : 0,
    pagados: snapshots.filter((p) => p.estado === "pagado").length,
    enCurso: snapshots.filter((p) => p.estado === "en_curso").length,
    vencidos: snapshots.filter((p) => p.estado === "vencido").length,
    morosos: snapshots.filter((p) => p.estado === "moroso").length,
    sinAbonoAlVencer: snapshots.filter((p) => p.sinAbonoAlVencer).length,
    sinAbonoAlCorte: snapshots.filter((p) => p.sinAbonoAlCorte).length,
    contado: {
      pedidos: contado.length,
      cobrado: redondear2(contado.reduce((s, p) => s + p.cobrado, 0)),
      cobradoBase: redondear2(contado.reduce((s, p) => s + p.cobradoBase, 0)),
    },
    credito: {
      pedidos: credito.length,
      cobrado: redondear2(credito.reduce((s, p) => s + p.cobrado, 0)),
      cobradoBase: redondear2(credito.reduce((s, p) => s + p.cobradoBase, 0)),
    },
    personas: agruparPersonas(snapshots, params.dimension ?? "cobrador"),
    pedidosDetalle: snapshots,
  };
}

export function calcularAging(params: {
  pedidos: Pedido[];
  cobros: Cobro[];
  corte: string;
  hoy: string;
  config: BppConfig;
}): AgingResumen {
  const { corte, hoy, config } = params;
  const snapshots = params.pedidos
    .map((p) => snapshotPedido(p, params.cobros, corte, hoy, config))
    .filter((p): p is BppPedido => p !== null && p.saldo > EPS && corte >= p.fechaVencimiento);

  const buckets: AgingBucket[] = [
    { label: "0–15 días vencidos", pedidos: 0, monto: 0 },
    { label: "16–30 días vencidos", pedidos: 0, monto: 0 },
    { label: "31–60 días vencidos", pedidos: 0, monto: 0 },
    { label: "Más de 60 días vencidos", pedidos: 0, monto: 0 },
  ];

  for (const p of snapshots) {
    const idx = p.diasVencido <= 15 ? 0 : p.diasVencido <= 30 ? 1 : p.diasVencido <= 60 ? 2 : 3;
    buckets[idx].pedidos += 1;
    buckets[idx].monto += p.saldo;
  }

  return {
    corte,
    pedidos: snapshots.length,
    total: redondear2(snapshots.reduce((s, p) => s + p.saldo, 0)),
    buckets: buckets.map((b) => ({ ...b, monto: redondear2(b.monto) })),
  };
}

export function calcularNuevosReactivados(params: {
  clientes: Cliente[];
  pedidos: Pedido[];
  inicio: string;
  fin: string;
}): NuevosReactivados {
  const validos = params.pedidos.filter(
    (p) =>
      p.deleted_at === null &&
      p.estado !== "rechazado" &&
      p.estado !== "cancelado",
  );

  let nuevos = 0;
  let reactivados = 0;

  for (const c of params.clientes) {
    const pedidosCliente = validos
      .filter((p) => p.cliente_id === c.id)
      .map((p) => soloFecha(p.fecha_pedido))
      .sort();

    if (pedidosCliente.length === 0) continue;

    // Pedidos en el período analizado
    const pedidosEnPeriodo = pedidosCliente.filter(
      (f) => f >= params.inicio && f <= params.fin,
    );
    if (pedidosEnPeriodo.length === 0) continue; // No compró en el período

    const primerPedidoHistorico = pedidosCliente[0];
    const primerPedidoPeriodo = pedidosEnPeriodo[0];

    // Es nuevo si su primer pedido de la historia fue en este período
    if (primerPedidoHistorico >= params.inicio && primerPedidoHistorico <= params.fin) {
      nuevos += 1;
      continue;
    }

    // Si ya era cliente antes del período, evaluar el tiempo de inactividad antes de volver a comprar
    const pedidosPrevios = pedidosCliente.filter((f) => f < primerPedidoPeriodo);
    if (pedidosPrevios.length > 0) {
      const ultimoPedidoPrevio = pedidosPrevios[pedidosPrevios.length - 1];
      const msDiff =
        new Date(primerPedidoPeriodo).getTime() - new Date(ultimoPedidoPrevio).getTime();
      const diasInactivo = Math.floor(msDiff / (1000 * 60 * 60 * 24));

      // Reactivado: cliente viejo que no realizó pedidos durante más de 15 días y volvió a pedir
      if (diasInactivo > 15) {
        reactivados += 1;
      }
    }
  }

  return { nuevos, reactivados };
}

export function diasActivos(params: {
  pedidos: Pedido[];
  cobros: Cobro[];
  userId: string;
  rol: "promotor" | "supervisor" | "cobrador" | "admin" | "owner";
  inicio: string;
  fin: string;
}): Set<string> {
  const dias = new Set<string>();
  const agregar = (iso: string | null) => {
    const dia = soloFecha(iso);
    if (dia >= params.inicio && dia <= params.fin) dias.add(dia);
  };

  if (params.rol === "promotor") {
    for (const p of params.pedidos) {
      if (p.promotor_id === params.userId) agregar(p.fecha_pedido);
    }
  } else if (params.rol === "supervisor") {
    for (const p of params.pedidos) {
      if (p.supervisor_id === params.userId) {
        agregar(p.fecha_pedido);
        if (p.fecha_entrega) agregar(p.fecha_entrega);
      }
    }
  } else if (params.rol === "cobrador") {
    for (const c of params.cobros) {
      if (c.cobrador_id === params.userId || c.registrado_por === params.userId) {
        agregar(c.fecha_cobro);
      }
    }
  }
  return dias;
}

/* ----------------- Desempeño y Mora por Promotor Captador ----------------- */

export interface PromotorMoraResumen {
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

export function calcularMoraPorPromotores(params: {
  pedidos: Pedido[];
  cobros: Cobro[];
  hoy: string;
  diasMora?: number;
}): PromotorMoraResumen[] {
  const diasMora = params.diasMora ?? DIA_MORA_DEFAULT;
  const hoy = params.hoy;

  const validos = params.pedidos.filter(
    (p) =>
      p.deleted_at === null &&
      p.fecha_entrega !== null &&
      p.estado !== "rechazado" &&
      p.estado !== "cancelado",
  );

  const mapa = new Map<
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

  for (const pedido of validos) {
    const promotorId = pedido.promotor_id || "sin_asignar";
    if (!mapa.has(promotorId)) {
      mapa.set(promotorId, {
        totalPedidos: 0,
        pedidosAlDia: 0,
        pedidosVencidos: 0,
        pedidosMorosos: 0,
        facturadoBaseUsd: 0,
        saldoMorosoUsd: 0,
      });
    }
    const item = mapa.get(promotorId)!;
    item.totalPedidos += 1;

    const base = redondear2(
      Math.max(0, pedido.monto_total_usd - (pedido.recargo_mora_usd ?? 0)),
    );
    item.facturadoBaseUsd = redondear2(item.facturadoBaseUsd + base);

    const cobrosPedido = params.cobros.filter(
      (c) => c.pedido_id === pedido.id && c.deleted_at === null,
    );
    const pagado = redondear2(cobrosPedido.reduce((s, c) => s + c.monto_usd, 0));
    const saldo = redondear2(Math.max(0, pedido.monto_total_usd - pagado));

    if (saldo <= EPS) {
      item.pedidosAlDia += 1;
      continue;
    }

    const vencimiento = soloFecha(pedido.fecha_vencimiento);
    const moraDesde = sumarDias(vencimiento, diasMora);

    if (hoy <= vencimiento) {
      item.pedidosAlDia += 1;
    } else if (hoy <= moraDesde) {
      item.pedidosVencidos += 1;
    } else {
      item.pedidosMorosos += 1;
      item.saldoMorosoUsd = redondear2(item.saldoMorosoUsd + saldo);
    }
  }

  const resultado: PromotorMoraResumen[] = [];
  for (const [promotorId, item] of mapa.entries()) {
    const total = item.totalPedidos;
    const tasaMora = total > 0 ? redondear2((item.pedidosMorosos / total) * 100) : 0;
    const tasaCumplimiento =
      total > 0 ? redondear2(((total - item.pedidosMorosos) / total) * 100) : 100;
    const nivelRiesgo: "bajo" | "medio" | "alto" =
      tasaMora <= 10 ? "bajo" : tasaMora <= 20 ? "medio" : "alto";

    resultado.push({
      promotorId,
      totalPedidos: item.totalPedidos,
      pedidosAlDia: item.pedidosAlDia,
      pedidosVencidos: item.pedidosVencidos,
      pedidosMorosos: item.pedidosMorosos,
      facturadoBaseUsd: item.facturadoBaseUsd,
      saldoMorosoUsd: item.saldoMorosoUsd,
      tasaMoraPct: tasaMora,
      tasaCumplimientoPct: tasaCumplimiento,
      nivelRiesgo,
    });
  }

  return resultado.sort((a, b) => b.tasaMoraPct - a.tasaMoraPct);
}

/* ------------------ Proyección de Vencimientos a 7 Días ------------------ */

export interface ProyeccionDia {
  fecha: string;
  diaSemana: string;
  pedidosCount: number;
  montoUsd: number;
}

export interface ProyeccionZona {
  zonaId: string;
  zonaNombre: string;
  pedidosCount: number;
  montoUsd: number;
}

export interface ProyeccionCobranza7Dias {
  desde: string;
  hasta: string;
  totalUsd: number;
  totalPedidos: number;
  dias: ProyeccionDia[];
  zonas: ProyeccionZona[];
}

export function calcularProyeccionVencimientos7Dias(params: {
  pedidos: Pedido[];
  cobros: Cobro[];
  hoy: string;
  clientes?: Cliente[];
  zonas?: Zona[];
}): ProyeccionCobranza7Dias {
  const hoy = params.hoy;
  const diasLista: string[] = [];
  for (let i = 0; i < 7; i++) {
    diasLista.push(sumarDias(hoy, i));
  }
  const desde = diasLista[0];
  const hasta = diasLista[diasLista.length - 1];

  const mapaClientes = new Map<string, Cliente>();
  if (params.clientes) {
    for (const c of params.clientes) mapaClientes.set(c.id, c);
  }
  const mapaZonas = new Map<string, string>();
  if (params.zonas) {
    for (const z of params.zonas) mapaZonas.set(z.id, z.nombre);
  }

  const cobrosPorPedido = new Map<string, number>();
  for (const c of params.cobros) {
    if (c.deleted_at !== null) continue;
    cobrosPorPedido.set(c.pedido_id, (cobrosPorPedido.get(c.pedido_id) ?? 0) + c.monto_usd);
  }

  const diasMap = new Map<string, { pedidosCount: number; montoUsd: number }>();
  for (const d of diasLista) {
    diasMap.set(d, { pedidosCount: 0, montoUsd: 0 });
  }

  const zonasMap = new Map<string, { zonaNombre: string; pedidosCount: number; montoUsd: number }>();

  let totalUsd = 0;
  let totalPedidos = 0;

  for (const p of params.pedidos) {
    if (p.deleted_at !== null || p.estado === "cancelado" || p.estado === "rechazado") continue;
    const venc = soloFecha(p.fecha_vencimiento);
    if (!venc || venc < desde || venc > hasta) continue;

    const pagado = cobrosPorPedido.get(p.id) ?? 0;
    const saldo = redondear2(Math.max(0, p.monto_total_usd - pagado));
    if (saldo <= EPS) continue;

    totalPedidos += 1;
    totalUsd = redondear2(totalUsd + saldo);

    const diaEntry = diasMap.get(venc);
    if (diaEntry) {
      diaEntry.pedidosCount += 1;
      diaEntry.montoUsd = redondear2(diaEntry.montoUsd + saldo);
    }

    const cliente = mapaClientes.get(p.cliente_id);
    const zonaId = cliente?.zona_id ?? "sin_zona";
    const zonaNombre = mapaZonas.get(zonaId) ?? (zonaId === "sin_zona" ? "Sin zona" : "Zona");

    if (!zonasMap.has(zonaId)) {
      zonasMap.set(zonaId, { zonaNombre, pedidosCount: 0, montoUsd: 0 });
    }
    const zonaEntry = zonasMap.get(zonaId)!;
    zonaEntry.pedidosCount += 1;
    zonaEntry.montoUsd = redondear2(zonaEntry.montoUsd + saldo);
  }

  const DIAS_NOMBRE = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const dias: ProyeccionDia[] = diasLista.map((fecha) => {
    const entry = diasMap.get(fecha)!;
    const dateObj = new Date(`${fecha}T12:00:00Z`);
    const diaSemana = DIAS_NOMBRE[dateObj.getUTCDay()];
    return {
      fecha,
      diaSemana,
      pedidosCount: entry.pedidosCount,
      montoUsd: entry.montoUsd,
    };
  });

  const zonas: ProyeccionZona[] = Array.from(zonasMap.entries())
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

/* ------------------- Alertas Preventivas (Días 11 al 14) ------------------- */

export interface AlertaPreventiva {
  pedidoId: string;
  clienteId: string;
  fechaVencimiento: string;
  diasRestantes: number;
  montoTotalUsd: number;
  montoPagadoUsd: number;
  saldoPendienteUsd: number;
}

export function calcularAlertasPreventivas(params: {
  pedidos: Pedido[];
  cobros: Cobro[];
  hoy: string;
}): AlertaPreventiva[] {
  const hoy = params.hoy;

  const cobrosPorPedido = new Map<string, number>();
  for (const c of params.cobros) {
    if (c.deleted_at !== null) continue;
    cobrosPorPedido.set(c.pedido_id, (cobrosPorPedido.get(c.pedido_id) ?? 0) + c.monto_usd);
  }

  const alertas: AlertaPreventiva[] = [];

  for (const p of params.pedidos) {
    if (p.deleted_at !== null || p.estado === "cancelado" || p.estado === "rechazado") continue;
    if (!p.fecha_vencimiento) continue;
    const venc = soloFecha(p.fecha_vencimiento);
    if (!venc) continue;

    const diasRestantes = diasEntre(hoy, venc);
    // Ventana preventiva: faltan entre 1 y 4 días para vencer
    if (diasRestantes < 1 || diasRestantes > 4) continue;

    const pagado = redondear2(cobrosPorPedido.get(p.id) ?? 0);
    const saldo = redondear2(Math.max(0, p.monto_total_usd - pagado));
    if (saldo <= EPS) continue;

    alertas.push({
      pedidoId: p.id,
      clienteId: p.cliente_id,
      fechaVencimiento: venc,
      diasRestantes,
      montoTotalUsd: p.monto_total_usd,
      montoPagadoUsd: pagado,
      saldoPendienteUsd: saldo,
    });
  }

  return alertas.sort((a, b) => a.diasRestantes - b.diasRestantes);
}
