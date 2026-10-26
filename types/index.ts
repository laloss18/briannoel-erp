export type Role = "promotor" | "supervisor" | "cobrador" | "admin" | "owner";

export const ROLES: readonly Role[] = [
  "promotor",
  "supervisor",
  "cobrador",
  "admin",
  "owner",
] as const;

export type EstadoPedido =
  | "captado"
  | "evaluado"
  | "rechazado"
  | "entregado"
  | "cancelado"
  | "pagado_parcial"
  | "pagado_total"
  | "devuelto";

export type DeudaEstado = "pendiente" | "pagando" | "vencido" | "pagado";

export type Moneda = "VES" | "USD";

export type UbicacionFuente = "gps" | "manual";

export type TipoVenta = "credito" | "contado";

export type CedulaTipo = "V" | "E" | "J" | "P";

export const CEDULA_TIPOS: readonly CedulaTipo[] = ["V", "E", "J", "P"] as const;

export const CEDULA_TIPO_LABELS: Record<CedulaTipo, string> = {
  V: "Venezolano (V)",
  E: "Extranjero (E)",
  J: "Jurídico (J)",
  P: "Pasaporte (P)",
};

export type MetodoPago =
  | "efectivo_bs"
  | "efectivo_usd"
  | "zelle"
  | "binance"
  | "pago_movil"
  | "transferencia";

export type TipoMovimientoStock =
  | "carga"
  | "entrega"
  | "devolucion"
  | "ajuste"
  | "descarga"
  | "transferencia";

export type EstadoVisita = "programada" | "completada" | "cancelada";

export type TipoRecompensa =
  | "unidades_vendidas"
  | "asistencia"
  | "pedidos_viejos"
  | "volumen_cobrado";

export type TipoKpi =
  | "ventas"
  | "cobranza"
  | "clientes_nuevos"
  | "asistencia"
  | "cartera_vencida"
  | "devoluciones"
  | "eficiencia_ruta";

export type MotivoDevolucion = "dano" | "rechazo" | "cambio" | "otro";

export type EstadoNomina = "pendiente" | "pagada";

export interface Profile {
  id: string;
  role: Role;
  name: string;
  phone: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface Estado {
  id: string;
  nombre: string;
  created_at: string;
  updated_at: string;
}

export interface Municipio {
  id: string;
  estado_id: string;
  nombre: string;
  created_at: string;
  updated_at: string;
}

export interface Zona {
  id: string;
  municipio_id: string | null;
  nombre: string;
  descripcion: string | null;
  created_at: string;
  updated_at: string;
}

export interface Cliente {
  id: string;
  user_id: string;
  nombre: string;
  telefono: string;
  cedula_tipo: CedulaTipo;
  cedula_numero: string;
  direccion: string;
  latitud: number;
  longitud: number;
  ubicacion_fuente: UbicacionFuente;
  zona_id: string | null;
  limite_credito: number;
  score_crediticio: number | null;
  consentimiento: boolean;
  activo: boolean;
  foto_fachada: string | null;
  foto_cliente: string | null;
  foto_identidad: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pedido {
  id: string;
  cliente_id: string;
  producto: string;
  cantidad: number;
  tipo_venta: TipoVenta;
  /** Tipo original del pedido; un contado puede convertirse a crédito a los 3 días. */
  tipo_venta_original?: TipoVenta;
  convertido_a_credito_at?: string | null;
  precio_unitario_usd: number;
  subtotal_usd: number;
  descuento_usd: number;
  iva_pct: number;
  iva_usd: number;
  recargo_mora_usd: number;
  monto_total_usd: number;
  estado: EstadoPedido;
  motivo_rechazo: string | null;
  supervisor_id: string | null;
  promotor_id: string;
  cobrador_asignado_id: string | null;
  tasa_bcv: number;
  monto_pagado_usd: number;
  deuda_estado: DeudaEstado;
  dias_credito: number;
  fecha_vencimiento: string;
  fecha_pedido: string;
  fecha_entrega: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PedidoHistorial {
  id: string;
  pedido_id: string;
  estado_anterior: EstadoPedido | null;
  estado_nuevo: EstadoPedido;
  motivo: string | null;
  cambiado_por: string;
  created_at: string;
}

export interface Cobro {
  id: string;
  pedido_id: string;
  cliente_id: string;
  registrado_por: string;
  supervisor_id: string | null;
  cobrador_id: string | null;
  monto: number;
  moneda: Moneda;
  tasa_aplicada: number;
  monto_usd: number;
  metodo_pago: MetodoPago;
  numero_recibo?: string | null;
  numero_transaccion: string | null;
  banco_emisor: string | null;
  fecha_cobro: string;
  verificado: boolean;
  verificado_por: string | null;
  verificado_at: string | null;
  editado_por: string | null;
  editado_en: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VisitaProgramada {
  id: string;
  pedido_id: string | null;
  cliente_id: string;
  fecha_programada: string;
  incluye_cobro: boolean;
  incluye_cambio: boolean;
  incluye_devolucion: boolean;
  estado: EstadoVisita;
  pluscode: string;
  notas: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Recompensa {
  id: string;
  tipo: TipoRecompensa;
  beneficiario_id: string;
  valor_puntos: number;
  condicion: Record<string, unknown>;
  origen: Record<string, unknown> | null;
  fecha_otorgada: string;
  created_at: string;
  updated_at: string;
}

export interface KpiDiario {
  id: string;
  fecha: string;
  user_id: string | null;
  tipo_kpi: TipoKpi;
  valor: number;
  rol_origen: Role;
  detalle: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface StockVehiculo {
  id: string;
  supervisor_id: string;
  producto: string;
  tipo_movimiento: TipoMovimientoStock;
  cantidad: number;
  pedido_id: string | null;
  notas: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Devolucion {
  id: string;
  pedido_id: string;
  cliente_id: string;
  registrado_por: string;
  cantidad: number;
  motivo: MotivoDevolucion;
  ajusta_stock: boolean;
  ajusta_deuda: boolean;
  monto_ajuste_usd: number;
  fecha: string;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TasaCambio {
  id: string;
  fecha: string;
  moneda_origen: "USD";
  moneda_destino: "VES";
  tasa: number;
  fuente: "BCV";
  created_at: string;
}

export interface Configuracion {
  id: string;
  clave: string;
  valor: unknown;
  descripcion: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Nomina {
  id: string;
  usuario_id: string;
  periodo: string;
  monto: number;
  moneda: Moneda;
  estado: EstadoNomina;
  pagado_por: string | null;
  fecha_pago: string | null;
  created_at: string;
  updated_at: string;
}

export const PRODUCTO = "Galletas Trigo de Oro 90g";

export const redondear2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;

export interface TotalesPedido {
  subtotal: number;
  iva: number;
  total: number;
}

/**
 * Montos de un pedido (USD, server-authority). El precio unitario YA trae IVA incluido:
 * `subtotal = precio_unitario × cantidad`
 * `total = subtotal − descuento + recargo_mora`
 * `iva = (subtotal − descuento) × iva_pct/(100 + iva_pct)` (parte contenida, solo desglose)
 */
export function calcularTotalesPedido(params: {
  precioUnitario: number;
  cantidad: number;
  descuento: number;
  ivaPct: number;
  recargoMora?: number;
}): TotalesPedido {
  const subtotal = redondear2((params.precioUnitario ?? 0) * (params.cantidad ?? 0));
  const baseGravada = redondear2(Math.max(0, subtotal - (params.descuento ?? 0)));
  const ivaPct = Math.max(0, params.ivaPct ?? 0);
  const iva = redondear2((baseGravada * ivaPct) / (100 + ivaPct));
  const total = redondear2(baseGravada + (params.recargoMora ?? 0));
  return { subtotal, iva, total };
}

/** Saldo de un pedido en USD: monto_total_usd − monto_pagado_usd. */
export function saldoPendienteUsd(pedido: Pedido): number {
  return redondear2(Math.max(0, pedido.monto_total_usd - pedido.monto_pagado_usd));
}

/** Normaliza cualquier cobro a su equivalente en USD. */
export function cobroEnUsd(monto: number, moneda: Moneda, tasaAplicada: number): number {
  if (moneda === "USD") return redondear2(monto);
  return redondear2(tasaAplicada > 0 ? monto / tasaAplicada : 0);
}
