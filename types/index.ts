export type Role = "promotor" | "supervisor" | "cobrador" | "admin" | "owner";

export const ROLES: readonly Role[] = [
  "promotor",
  "supervisor",
  "cobrador",
  "admin",
  "owner",
] as const;

export type OrderStatus =
  | "captado"
  | "evaluado"
  | "entregado"
  | "cerrado"
  | "cancelado";

export type DebtStatus = "pendiente" | "pagando" | "vencido" | "pagado";

export type Currency = "VES" | "USD" | "EUR";

export type LocationSource = "gps" | "manual";

export type SaleType = "credito" | "contado";

export type DocumentType = "V" | "E" | "J" | "P";

export const DOCUMENT_TYPES: readonly DocumentType[] = ["V", "E", "J", "P"] as const;

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  V: "Venezolano (V)",
  E: "Extranjero (E)",
  J: "Jurídico (J)",
  P: "Pasaporte (P)",
};

export type PaymentMethod =
  | "efectivo_bs"
  | "efectivo_usd"
  | "zelle"
  | "binance"
  | "pago_movil"
  | "transferencia"
  | "saldo_a_favor"
  | "efectivo_eur"
  | "transferencia_eur";

export type StockMovementType =
  | "carga"
  | "entrega"
  | "devolucion"
  | "ajuste"
  | "descarga"
  | "transferencia";

export type VisitStatus = "programada" | "completada" | "cancelada";

export type RewardType =
  | "unidades_vendidas"
  | "asistencia"
  | "pedidos_viejos"
  | "volumen_cobrado";

export type KpiType =
  | "ventas"
  | "cobranza"
  | "clientes_nuevos"
  | "asistencia"
  | "cartera_vencida"
  | "devoluciones"
  | "eficiencia_ruta";

export type ReturnReason = "dano" | "rechazo" | "cambio" | "otro";

export type PayrollStatus = "pendiente" | "pagada";

export interface Profile {
  id: string;
  role: Role;
  name: string;
  phone: string;
  email: string;
  compensation?: ProfileCompensationConfig;
  created_at: string;
  updated_at: string;
}

export interface State {
  id: string;
  nombre: string;
  created_at: string;
  updated_at: string;
}

export interface Municipality {
  id: string;
  estado_id: string;
  nombre: string;
  created_at: string;
  updated_at: string;
}

export interface Zone {
  id: string;
  municipio_id: string | null;
  nombre: string;
  descripcion: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  nombre: string;
  telefono: string;
  cedula_tipo: DocumentType;
  cedula_numero: string;
  direccion: string;
  latitud: number;
  longitud: number;
  ubicacion_fuente: LocationSource;
  zona_id: string | null;
  limite_credito: number;
  score_crediticio: number | null;
  consentimiento: boolean;
  activo: boolean;
  foto_fachada: string | null;
  foto_cliente: string | null;
  foto_identidad: string | null;
  saldo_a_favor_usd?: number;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  nombre: string;
  sku: string;
  descripcion?: string | null;
  precio_base_contado: number;
  precio_base_credito: number;
  activo: boolean;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  pedido_id: string;
  producto_id: string;
  producto_nombre: string;
  cantidad: number;
  precio_unitario_usd: number;
  subtotal_usd: number;
}

export interface Order {
  id: string;
  cliente_id: string;
  producto: string;
  cantidad: number;
  items?: OrderItem[];
  tipo_venta: SaleType;
  /** Original sale type; cash orders unpaid after 3 days convert to 15-day credit (ADR-30). */
  tipo_venta_original?: SaleType;
  convertido_a_credito_at?: string | null;
  precio_unitario_usd: number;
  subtotal_usd: number;
  descuento_usd: number;
  iva_pct: number;
  iva_usd: number;
  recargo_mora_usd: number;
  monto_total_usd: number;
  estado: OrderStatus;
  motivo_rechazo: string | null;
  supervisor_id: string | null;
  promotor_id: string;
  cobrador_asignado_id: string | null;
  tasa_bcv: number;
  monto_pagado_usd: number;
  deuda_estado: DebtStatus;
  dias_credito: number;
  fecha_vencimiento: string;
  fecha_pedido: string;
  fecha_entrega: string | null;
  saldo_condonado_usd?: number;
  cerrado_por?: string | null;
  cerrado_at?: string | null;
  motivo_cierre?: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderHistory {
  id: string;
  pedido_id: string;
  estado_anterior: OrderStatus | null;
  estado_nuevo: OrderStatus;
  motivo: string | null;
  cambiado_por: string;
  created_at: string;
}

export interface Payment {
  id: string;
  pedido_id: string;
  cliente_id: string;
  registrado_por: string;
  supervisor_id: string | null;
  cobrador_id: string | null;
  monto: number;
  moneda: Currency;
  tasa_aplicada: number;
  monto_usd: number;
  metodo_pago: PaymentMethod;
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

export interface ScheduledVisit {
  id: string;
  pedido_id: string | null;
  cliente_id: string;
  fecha_programada: string;
  incluye_cobro: boolean;
  incluye_cambio: boolean;
  incluye_devolucion: boolean;
  estado: VisitStatus;
  pluscode: string;
  notas: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Reward {
  id: string;
  tipo: RewardType;
  beneficiario_id: string;
  valor_puntos: number;
  condicion: Record<string, unknown>;
  origen: Record<string, unknown> | null;
  fecha_otorgada: string;
  created_at: string;
  updated_at: string;
}

export interface DailyKpi {
  id: string;
  fecha: string;
  user_id: string | null;
  tipo_kpi: KpiType;
  valor: number;
  rol_origen: Role;
  detalle: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface VehicleStock {
  id: string;
  supervisor_id: string;
  producto: string;
  tipo_movimiento: StockMovementType;
  cantidad: number;
  pedido_id: string | null;
  notas: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductReturn {
  id: string;
  pedido_id: string;
  cliente_id: string;
  registrado_por: string;
  cantidad: number;
  motivo: ReturnReason;
  ajusta_stock: boolean;
  ajusta_deuda: boolean;
  monto_ajuste_usd: number;
  fecha: string;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExchangeRate {
  id: string;
  fecha: string;
  moneda_origen: "USD" | "EUR";
  moneda_destino: "VES";
  tasa: number;
  fuente: "BCV" | "manual";
  created_at: string;
}

export interface AppConfiguration {
  id: string;
  clave: string;
  valor: unknown;
  descripcion: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

// ==========================================
// Hybrid Payroll & Compensation (ADR-43, UJ-08)
// ==========================================

export type SalesCommissionType = "fixed_per_package" | "percentage" | "none";
export type CollectionsCommissionType = "percentage" | "daily_rate" | "hybrid" | "none";

export interface ProfileCompensationConfig {
  baseSalaryUsd: number;
  salesCommissionType: SalesCommissionType;
  salesCommissionValue: number; // e.g. $0.04 per package or 3.0 for 3%
  collectionsCommissionType: CollectionsCommissionType;
  collectionsCommissionValue: number; // e.g. 5.0 for 5% of verified collected
  collectionsDailyRateUsd?: number; // e.g. $10.00 daily wage
  bppBonusThreshold?: number; // e.g. 85 (%)
  bppBonusUsd?: number; // e.g. $20.00 if BPP >= threshold
}

export type PayrollPeriodType = "semanal" | "quincenal" | "mensual";
export type PayrollPeriodStatus = "borrador" | "aprobada" | "pagada" | "anulada";
export type PayrollAdvanceStatus = "pendiente" | "aprobado" | "descontado" | "rechazado";

export interface PayrollPeriod {
  id: string;
  codigo: string; // e.g. NOM-2026-W45
  fecha_inicio: string; // YYYY-MM-DD
  fecha_fin: string; // YYYY-MM-DD
  tipo_periodo: PayrollPeriodType;
  estado: PayrollPeriodStatus;
  total_base_usd: number;
  total_comisiones_usd: number;
  total_adelantos_usd: number;
  total_pagar_usd: number;
  creada_por: string;
  aprobada_por?: string | null;
  pagada_en?: string | null;
  notas?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface PayrollDetail {
  id: string;
  nomina_periodo_id: string;
  colaborador_id: string;
  rol: Role;
  salario_base_usd: number;
  comisiones_ventas_usd: number;
  comisiones_cobranza_usd: number;
  bonos_usd: number;
  adelantos_usd: number;
  deducciones_usd: number;
  neto_pagar_usd: number;
  moneda_pago: "USD" | "VES";
  tasa_pago: number;
  neto_pagar_ves?: number;
  estado: "pendiente" | "pagado";
  caja_origen_id?: string | null;
  flujo_caja_movimiento_id?: string | null;
  recibo_firmado_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayrollAdvance {
  id: string;
  colaborador_id: string;
  monto_usd: number;
  fecha_solicitud: string;
  motivo: string;
  estado: PayrollAdvanceStatus;
  aprobado_por?: string | null;
  caja_origen_id?: string | null;
  nomina_periodo_id?: string | null;
  saldo_restante_usd?: number; // Remaining debt rolled over (CB-08.1)
  created_at: string;
  updated_at: string;
}

export interface Payroll {
  id: string;
  usuario_id: string;
  periodo: string;
  monto: number;
  moneda: Currency;
  estado: PayrollStatus;
  pagado_por: string | null;
  fecha_pago: string | null;
  created_at: string;
  updated_at: string;
}

// ==========================================
// Cash Flow / Multi-Caja (ADR-42, UJ-07)
// ==========================================

export type CashAccountType =
  | "efectivo_usd"
  | "efectivo_ves"
  | "banco_ves"
  | "cuenta_usd";

export type CashFlowType = "ingreso" | "egreso" | "transferencia";

export type CashFlowCategory =
  | "cobro_pedido"
  | "venta_contado"
  | "combustible"
  | "viaticos"
  | "mantenimiento"
  | "nomina"
  | "flete"
  | "reembolso_cliente"
  | "reembolso_gasto"
  | "pago_proveedor"
  | "saldo_inicial"
  | "ajuste"
  | "otro"
  | (string & {});

export type CashFlowStatus = "pendiente_aprobacion" | "aprobado" | "rechazado";

export interface CashAccount {
  id: string;
  nombre: string;
  tipo: CashAccountType;
  moneda: Currency;
  saldo_actual_usd: number;
  saldo_actual_ves: number;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CashCategory {
  id: string;
  nombre: string;
  tipo: "ingreso" | "egreso";
  es_sistema: boolean;
  activo: boolean;
  icono?: string | null;
  created_at: string;
}

export interface Supplier {
  id: string;
  nombre: string;
  rif?: string | null;
  telefono?: string | null;
  contacto?: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export type AccountPayableStatus =
  | "pendiente"
  | "pagando"
  | "pagado"
  | "vencido"
  | "anulado";

export interface AccountPayable {
  id: string;
  proveedor_id: string;
  numero_factura?: string | null;
  concepto: string;
  monto_total: number;
  moneda: Currency;
  monto_total_usd: number;
  monto_pagado_usd: number;
  saldo_pendiente_usd: number;
  tasa_aplicada: number;
  fecha_emision: string;
  fecha_vencimiento: string;
  estado: AccountPayableStatus;
  registrado_por: string;
  notas?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierPayment {
  id: string;
  cuenta_por_pagar_id: string;
  caja_cuenta_id: string;
  movimiento_flujo_id: string;
  monto: number;
  moneda: Currency;
  monto_usd: number;
  tasa_aplicada: number;
  referencia?: string | null;
  fecha: string;
  registrado_por: string;
  notas?: string | null;
  created_at: string;
}

export interface CashFlowMovement {
  id: string;
  caja_cuenta_id: string;
  caja_destino_id?: string | null;
  tipo: CashFlowType;
  categoria: CashFlowCategory;
  monto: number;
  moneda: Currency;
  monto_usd: number;
  tasa_aplicada: number;
  referencia?: string | null;
  comprobante_url?: string | null;
  estado: CashFlowStatus;
  registrado_por: string;
  aprobado_por?: string | null;
  pedido_id?: string | null;
  cobro_id?: string | null;
  nomina_detalle_id?: string | null;
  proveedor_id?: string | null;
  cuenta_por_pagar_id?: string | null;
  gasto_reembolsado_id?: string | null;
  fecha: string;
  notas?: string | null;
  created_at: string;
  updated_at: string;
}

export const DEFAULT_PRODUCT_NAME = "Galletas Trigo de Oro 90g";

export const roundCurrency = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export interface OrderTotals {
  subtotal: number;
  iva: number;
  total: number;
}

/**
 * Computes server-authority order totals in USD (ADR-26).
 * Unit price already includes VAT:
 * - `subtotal = unitPrice * quantity`
 * - `total = subtotal - discount + lateFee`
 * - `iva = (subtotal - discount) * vatPct / (100 + vatPct)` (extracted VAT portion)
 */
export function calculateOrderTotals(params: {
  unitPrice?: number;
  quantity?: number;
  discount?: number;
  vatPct?: number;
  lateFee?: number;
  precioUnitario?: number;
  cantidad?: number;
  descuento?: number;
  ivaPct?: number;
  recargoMora?: number;
}): OrderTotals {
  const unitPrice = params.unitPrice ?? params.precioUnitario ?? 0;
  const quantity = params.quantity ?? params.cantidad ?? 0;
  const discount = params.discount ?? params.descuento ?? 0;
  const vatRate = Math.max(0, params.vatPct ?? params.ivaPct ?? 0);
  const lateFee = params.lateFee ?? params.recargoMora ?? 0;

  const subtotal = roundCurrency(unitPrice * quantity);
  const taxableBase = roundCurrency(Math.max(0, subtotal - discount));
  const iva = roundCurrency((taxableBase * vatRate) / (100 + vatRate));
  const total = roundCurrency(taxableBase + lateFee);
  return { subtotal, iva, total };
}

/** Remaining balance of an order in USD: monto_total_usd - monto_pagado_usd - saldo_condonado_usd (ADR-38). */
export function getPendingBalanceUsd(order: Order): number {
  const forgiven = order.saldo_condonado_usd ?? 0;
  return roundCurrency(Math.max(0, order.monto_total_usd - order.monto_pagado_usd - forgiven));
}

/** Normalizes any payment amount into its USD equivalent. */
export function convertPaymentToUsd(
  amount: number,
  currency: Currency,
  appliedRate: number,
  usdReferenceRate?: number,
): number {
  if (currency === "USD") return roundCurrency(amount);
  if (currency === "EUR") {
    if (usdReferenceRate && usdReferenceRate > 0) {
      return roundCurrency((amount * appliedRate) / usdReferenceRate);
    }
    return roundCurrency(amount * (appliedRate > 0 ? appliedRate : 1));
  }
  return roundCurrency(appliedRate > 0 ? amount / appliedRate : 0);
}

export type EstadoPedido = OrderStatus;
export type DeudaEstado = DebtStatus;
export type Moneda = Currency;
export type UbicacionFuente = LocationSource;
export type TipoVenta = SaleType;
export type CedulaTipo = DocumentType;
export const CEDULA_TIPOS = DOCUMENT_TYPES;
export const CEDULA_TIPO_LABELS = DOCUMENT_TYPE_LABELS;
export type MetodoPago = PaymentMethod;
export type TipoMovimientoStock = StockMovementType;
export type EstadoVisita = VisitStatus;
export type TipoRecompensa = RewardType;
export type TipoKpi = KpiType;
export type MotivoDevolucion = ReturnReason;
export type EstadoNomina = PayrollStatus;
export type Estado = State;
export type Municipio = Municipality;
export type Zona = Zone;
export type Cliente = Customer;
export type Producto = Product;
export type PedidoItem = OrderItem;
export type Pedido = Order;
export type PedidoHistorial = OrderHistory;
export type Cobro = Payment;
export type VisitaProgramada = ScheduledVisit;
export type Recompensa = Reward;
export type KpiDiario = DailyKpi;
export type StockVehiculo = VehicleStock;
export type StockMovement = VehicleStock;
export type Devolucion = ProductReturn;
export type TasaCambio = ExchangeRate;
export type Configuracion = AppConfiguration;
export type Nomina = Payroll;
export const PRODUCTO = DEFAULT_PRODUCT_NAME;
export const redondear2 = roundCurrency;
export type TotalesPedido = OrderTotals;
export const calcularTotalesPedido = calculateOrderTotals;
export const saldoPendienteUsd = getPendingBalanceUsd;
export const cobroEnUsd = convertPaymentToUsd;
export const computePaymentUsd = convertPaymentToUsd;
