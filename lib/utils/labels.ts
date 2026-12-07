import type {
  Currency,
  DebtStatus,
  GiftRecipientType,
  KpiType,
  LocationSource,
  OrderStatus,
  PaymentMethod,
  PayrollStatus,
  PrizeEligibilityStatus,
  PrizeStockMovementType,
  ReturnMoneyDestination,
  ReturnReason,
  ReturnResolution,
  RewardType,
  Role,
  SaleType,
  StockMovementType,
  VisitStatus,
  WarehouseAuditDiscrepancyReason,
} from "@/types";

export type Tone =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "offline";

export const ROLE_LABELS: Record<Role, string> = {
  promotor: "Promotor de ventas",
  supervisor: "Supervisor",
  cobrador: "Cobrador",
  almacen: "Almacenista",
  admin: "Administrador",
  owner: "Dueño",
};

export const WAREHOUSE_AUDIT_REASON_LABELS: Record<WarehouseAuditDiscrepancyReason, string> = {
  cuadrado: "Cuadrado (sin novedades)",
  deterioro: "Deterioro / Merma",
  error_registro: "Error de registro",
  faltante_perdida: "Faltante / Posible pérdida",
  sobrante: "Sobrante no registrado",
  otro: "Otro motivo",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  captado: "Captado",
  evaluado: "Evaluado",
  entregado: "Entregado",
  cerrado: "Cerrado",
  cancelado: "Cancelado",
};

export const ORDER_STATUS_TONES: Record<OrderStatus, Tone> = {
  captado: "neutral",
  evaluado: "info",
  entregado: "primary",
  cerrado: "success",
  cancelado: "danger",
};

export const DEBT_STATUS_LABELS: Record<DebtStatus, string> = {
  pendiente: "Pendiente",
  pagando: "Pagando",
  vencido: "Vencido",
  pagado: "Pagado",
};

export const DEBT_STATUS_TONES: Record<DebtStatus, Tone> = {
  pendiente: "warning",
  pagando: "info",
  vencido: "danger",
  pagado: "success",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo_bs: "Efectivo Bs",
  efectivo_usd: "Efectivo USD",
  zelle: "Zelle",
  binance: "Binance",
  pago_movil: "Pago Móvil",
  transferencia: "Transferencia",
  saldo_a_favor: "Saldo a favor (Billetera)",
  efectivo_eur: "Efectivo EUR",
  transferencia_eur: "Transferencia EUR",
};

export const CURRENCY_LABELS: Record<Currency, string> = {
  VES: "Bolívares",
  USD: "Dólares",
  EUR: "Euros",
};

export const SALE_TYPE_LABELS: Record<SaleType, string> = {
  credito: "Crédito",
  contado: "Contado",
};

export const SALE_TYPE_TONES: Record<SaleType, Tone> = {
  credito: "warning",
  contado: "success",
};

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  carga: "Carga",
  entrega: "Entrega",
  devolucion: "Devolución",
  ajuste: "Ajuste",
  descarga: "Descarga",
  transferencia: "Transferencia",
  regalo: "Cortesía / Regalo",
};

export const STOCK_MOVEMENT_TONES: Record<StockMovementType, Tone> = {
  carga: "success",
  entrega: "primary",
  devolucion: "warning",
  ajuste: "neutral",
  descarga: "info",
  transferencia: "primary",
  regalo: "info",
};

export const GIFT_RECIPIENT_LABELS: Record<GiftRecipientType, string> = {
  cliente: "Cliente",
  funcionario_publico: "Funcionario público",
  promotor: "Promotor",
  otro: "Otro",
};

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  programada: "Programada",
  completada: "Completada",
  cancelada: "Cancelada",
};

export const VISIT_STATUS_TONES: Record<VisitStatus, Tone> = {
  programada: "info",
  completada: "success",
  cancelada: "neutral",
};

export const REWARD_TYPE_LABELS: Record<RewardType, string> = {
  unidades_vendidas: "Unidades vendidas",
  asistencia: "Asistencia",
  pedidos_viejos: "Pedidos antiguos",
  volumen_cobrado: "Volumen cobrado",
};

export const KPI_TYPE_LABELS: Record<KpiType, string> = {
  ventas: "Ventas",
  cobranza: "Cobranza",
  clientes_nuevos: "Clientes nuevos",
  asistencia: "Asistencia",
  cartera_vencida: "Cartera vencida",
  devoluciones: "Devoluciones",
  eficiencia_ruta: "Eficiencia de ruta",
};

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  dano: "Daño",
  rechazo: "Rechazo",
  cambio: "Cambio",
  otro: "Otro",
};

export const RETURN_RESOLUTION_LABELS: Record<ReturnResolution, string> = {
  mercancia: "En Mercancía (Cambio)",
  dinero: "En Dinero (Ajuste)",
};

export const RETURN_RESOLUTION_TONES: Record<ReturnResolution, Tone> = {
  mercancia: "primary",
  dinero: "warning",
};

export const RETURN_MONEY_DESTINATION_LABELS: Record<ReturnMoneyDestination, string> = {
  ajuste_deuda: "Descontar de deuda",
  billetera: "Abonar a billetera ($)",
  reembolso_caja: "Reembolsar desde caja",
};

export const LOCATION_SOURCE_LABELS: Record<LocationSource, string> = {
  gps: "GPS automático",
  manual: "Ingresada manualmente",
};

export const PAYROLL_STATUS_LABELS: Record<PayrollStatus, string> = {
  pendiente: "Pendiente",
  pagada: "Pagada",
};

export const PRIZE_ELIGIBILITY_LABELS: Record<PrizeEligibilityStatus, string> = {
  no_aplica: "Sin premio",
  pendiente_pago: "Pendiente de pago",
  elegible: "Elegible para premio",
  elegible_concesion: "Elegible por concesión",
  no_elegible: "No elegible",
  parcialmente_canjeado: "Parcialmente canjeado",
  canjeado: "Premio canjeado",
  canje_en_revision: "Canje en revisión",
};

export const PRIZE_ELIGIBILITY_TONES: Record<PrizeEligibilityStatus, Tone> = {
  no_aplica: "neutral",
  pendiente_pago: "info",
  elegible: "success",
  elegible_concesion: "primary",
  no_elegible: "warning",
  parcialmente_canjeado: "primary",
  canjeado: "success",
  canje_en_revision: "danger",
};

export const PRIZE_STOCK_MOVEMENT_LABELS: Record<PrizeStockMovementType, string> = {
  entrada: "Entrada",
  canje: "Canje",
  reversion: "Reversión",
  ajuste: "Ajuste",
};

export const PRIZE_STOCK_MOVEMENT_TONES: Record<PrizeStockMovementType, Tone> = {
  entrada: "success",
  canje: "primary",
  reversion: "warning",
  ajuste: "neutral",
};

export const PAYROLL_STATUS_TONES: Record<PayrollStatus, Tone> = {
  pendiente: "warning",
  pagada: "success",
};

export const ESTADO_PEDIDO_LABELS = ORDER_STATUS_LABELS;
export const ESTADO_PEDIDO_TONE = ORDER_STATUS_TONES;
export const DEUDA_ESTADO_LABELS = DEBT_STATUS_LABELS;
export const DEUDA_ESTADO_TONE = DEBT_STATUS_TONES;
export const METODO_PAGO_LABELS = PAYMENT_METHOD_LABELS;
export const MONEDA_LABELS = CURRENCY_LABELS;
export const TIPO_VENTA_LABELS = SALE_TYPE_LABELS;
export const TIPO_VENTA_TONE = SALE_TYPE_TONES;
export const TIPO_MOVIMIENTO_STOCK_LABELS = STOCK_MOVEMENT_LABELS;
export const TIPO_MOVIMIENTO_STOCK_TONE = STOCK_MOVEMENT_TONES;
export const ESTADO_VISITA_LABELS = VISIT_STATUS_LABELS;
export const ESTADO_VISITA_TONE = VISIT_STATUS_TONES;
export const TIPO_RECOMPENSA_LABELS = REWARD_TYPE_LABELS;
export const TIPO_KPI_LABELS = KPI_TYPE_LABELS;
export const MOTIVO_DEVOLUCION_LABELS = RETURN_REASON_LABELS;
export const UBICACION_FUENTE_LABELS = LOCATION_SOURCE_LABELS;
export const ESTADO_NOMINA_LABELS = PAYROLL_STATUS_LABELS;
export const ESTADO_NOMINA_TONE = PAYROLL_STATUS_TONES;
