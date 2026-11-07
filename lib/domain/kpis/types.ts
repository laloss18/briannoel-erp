import type { Customer, Order, Payment, Zone } from "@/types";

export const EPSILON = 0.005;
export const DEFAULT_GRACE_DAYS = 6;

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

export interface PreventiveAlert {
  pedidoId: string;
  clienteId: string;
  fechaVencimiento: string;
  diasRestantes: number;
  montoTotalUsd: number;
  montoPagadoUsd: number;
  saldoPendienteUsd: number;
}

export type { Customer, Order, Payment, Zone };
