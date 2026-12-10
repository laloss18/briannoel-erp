export type Role = "promotor" | "supervisor" | "cobrador" | "almacen" | "admin" | "owner";

export const ROLES: readonly Role[] = [
  "promotor",
  "supervisor",
  "cobrador",
  "almacen",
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
  | "transferencia"
  | "regalo";

export type GiftRecipientType = "cliente" | "funcionario_publico" | "promotor" | "otro";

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
export type ReturnResolution = "mercancia" | "dinero";
export type ReturnMoneyDestination = "ajuste_deuda" | "billetera" | "reembolso_caja";

export type PayrollStatus = "pendiente" | "pagada";

export type RegistrationStatus = "pendiente" | "aprobado" | "rechazado";

export interface Profile {
  id: string;
  role: Role;
  name: string;
  phone: string;
  email: string;
  activo?: boolean;
  estado_registro?: RegistrationStatus;
  motivo_rechazo?: string | null;
  revisado_por?: string | null;
  revisado_en?: string | null;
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
  latitud: number | null;
  longitud: number | null;
  ubicacion_fuente: LocationSource | null;
  zona_id: string | null;
  limite_credito: number;
  score_crediticio: number | null;
  consentimiento: boolean;
  activo: boolean;
  foto_fachada: string | null;
  foto_cliente: string | null;
  foto_identidad: string | null;
  saldo_a_favor_usd?: number;
  concesion_premio_habitual?: boolean;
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
  precio_base_credito_premio?: number;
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
  numero_pedido?: number | null;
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
  incluye_devolucion?: boolean;
  con_premio?: boolean;
  premio_solicitado_id?: string | null;
  premio_solicitado_nombre?: string | null;
  premio_concesion?: boolean;
  premio_concesion_por?: string | null;
  premio_concesion_en?: string | null;
  premio_concesion_motivo?: string | null;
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
  premio_id?: string | null;
  destinatario_tipo?: GiftRecipientType | null;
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
  tipo_resolucion: ReturnResolution;
  destino_dinero?: ReturnMoneyDestination | null;
  caja_cuenta_id?: string | null;
  notas?: string | null;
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
  newClientBonusUsd?: number; // Promoter: fixed USD per first-time delivered client in period
  reactivatedClientBonusUsd?: number; // Supervisor: fixed USD per reactivated client in period (ADR-28)
  closedOrderBonusUsd?: number; // Supervisor / Collector: fixed USD per closed paid order in period
  collectionVolumeThresholdUsd?: number; // Collector / Supervisor: minimum verified collected USD in period
  collectionVolumeBonusUsd?: number; // Collector / Supervisor: fixed USD bonus when volume >= threshold
}

export interface PayrollIncentiveLine {
  key: string;
  label: string;
  count?: number;
  amount_usd: number;
}

export type PayrollPeriodType = "semanal" | "quincenal" | "mensual";
export type PayrollPeriodStatus = "borrador" | "aprobada" | "pagada" | "anulada";
export type PayrollAdvanceStatus = "pendiente" | "aprobado" | "descontado" | "rechazado";

export interface PayrollPartialPayment {
  id: string;
  caja_cuenta_id: string;
  caja_nombre: string;
  monto_usd: number;
  monto: number;
  moneda: "USD" | "VES";
  tasa: number;
  fecha: string;
  movimiento_id: string;
}

export interface PayrollPeriod {
  id: string;
  codigo: string; // e.g. NOM-2026-W45
  fecha_inicio: string; // YYYY-MM-DD
  fecha_fin: string; // YYYY-MM-DD
  tipo_periodo: PayrollPeriodType;
  estado: PayrollPeriodStatus;
  colaborador_ids?: string[] | null;
  total_base_usd: number;
  total_comisiones_usd: number;
  total_adelantos_usd: number;
  total_pagar_usd: number;
  monto_pagado_usd?: number;
  pagos_parciales?: PayrollPartialPayment[];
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
  adelantos_override_usd?: number | null;
  deducciones_usd: number;
  neto_pagar_usd: number;
  desglose_incentivos?: PayrollIncentiveLine[];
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

export interface PayrollAdvanceDiscount {
  nomina_periodo_id: string;
  monto_usd: number;
  fecha: string;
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
  flujo_caja_movimiento_id?: string | null;
  nomina_periodo_id?: string | null;
  saldo_restante_usd?: number; // Remaining debt rolled over (CB-08.1)
  cuota_por_nomina_usd?: number | null; // Optional max installment per payroll period
  descuentos?: PayrollAdvanceDiscount[];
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
  | "reembolso"
  | "combustible"
  | "viaticos"
  | "mantenimiento"
  | "nomina"
  | "flete"
  | "reembolso_cliente"
  | "reembolso_proveedor"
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
  es_predeterminada?: boolean;
  deleted_at?: string | null;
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

export type CounterpartyType = "proveedor" | "empleado" | "tercero";
export type InstallmentFrequency = "unica" | "semanal" | "quincenal" | "mensual";

export interface AccountPayable {
  id: string;
  proveedor_id: string;
  tipo?: "egreso" | "ingreso";
  contraparte_tipo?: CounterpartyType;
  contraparte_id?: string | null;
  contraparte_nombre?: string | null;
  categoria?: CashFlowCategory | null;
  numero_cuotas?: number;
  frecuencia_cuotas?: InstallmentFrequency;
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

// ==========================================
// Customer Prizes & Discretional Concessions (ADR-44)
// ==========================================

export type PrizeStockMovementType = "entrada" | "canje" | "reversion" | "ajuste";

export type PrizeEligibilityStatus =
  | "no_aplica"
  | "pendiente_pago"
  | "elegible"
  | "elegible_concesion"
  | "no_elegible"
  | "parcialmente_canjeado"
  | "canjeado"
  | "canje_en_revision";

export interface Prize {
  id: string;
  nombre: string;
  sku: string;
  categoria: string;
  descripcion?: string | null;
  costo_referencial_usd: number;
  stock_actual: number;
  activo: boolean;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrizeStockMovement {
  id: string;
  premio_id: string;
  tipo_movimiento: PrizeStockMovementType;
  /** Signed stock delta: >0 for entrada/reversion, <0 for canje, +/- for ajuste (never 0). */
  cantidad: number;
  pedido_id: string | null;
  canje_id: string | null;
  registrado_por: string;
  notas: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrizeRedemption {
  id: string;
  pedido_id: string;
  cliente_id: string;
  premio_id: string;
  premio_nombre: string;
  cantidad: number;
  es_concesion: boolean;
  motivo_concesion: string | null;
  registrado_por: string;
  fecha_canje: string;
  anulado_at: string | null;
  anulado_por: string | null;
  motivo_anulacion: string | null;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type WarehouseAuditStatus = "cuadrado" | "con_diferencia";

export type WarehouseAuditDiscrepancyReason =
  | "cuadrado"
  | "deterioro"
  | "error_registro"
  | "faltante_perdida"
  | "sobrante"
  | "otro";

export interface WarehouseAuditPrizeLine {
  premio_id: string;
  premio_nombre: string;
  despachado_almacen: number;
  canjeado_sistema: number;
  retornado_fisico: number;
  esperado_retorno: number;
  diferencia: number;
}

export interface WarehouseAudit {
  id: string;
  supervisor_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  referencia_externa: string | null;
  stock_inicial_sistema: number;
  cargas_sistema: number;
  entregas_sistema: number;
  devoluciones_sistema: number;
  transferencias_neto_sistema: number;
  descargas_sistema: number;
  regalos_sistema?: number;
  ajustes_neto_sistema: number;
  stock_teorico_final: number;
  unidades_despachadas_almacen: number;
  unidades_fisicas_cierre: number;
  unidades_deterioradas: number;
  diferencia_carga: number;
  diferencia_cierre: number;
  premios_detalle: WarehouseAuditPrizeLine[];
  estado: WarehouseAuditStatus;
  motivo_diferencia: WarehouseAuditDiscrepancyReason;
  notas: string | null;
  registrado_por: string;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export const DEFAULT_PRODUCT_NAME = "Galletas Trigo de Oro 90g";

export const roundCurrency = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

/** Preserves 4 decimal places for unit prices (e.g. $1.4285 * 42 = $60.00). */
export const roundUnitPrice = (value: number): number =>
  Math.round((value + Number.EPSILON) * 10000) / 10000;

/** Checks whether a numeric string has at most `maxDecimals` fractional digits (supports `.` or `,`). */
export const hasAtMostDecimals = (raw: string, maxDecimals = 4): boolean => {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return true;
  const parts = normalized.split(".");
  if (parts.length > 2) return false;
  return parts.length === 1 || parts[1].length <= maxDecimals;
};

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
export type ResolucionDevolucion = ReturnResolution;
export type DestinoDineroDevolucion = ReturnMoneyDestination;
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
export type Premio = Prize;
export type MovimientoStockPremio = PrizeStockMovement;
export type CanjePremio = PrizeRedemption;
export type TipoMovimientoStockPremio = PrizeStockMovementType;
export type EstadoElegibilidadPremio = PrizeEligibilityStatus;
