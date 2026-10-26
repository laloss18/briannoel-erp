import type {
  DeudaEstado,
  EstadoNomina,
  EstadoPedido,
  EstadoVisita,
  MetodoPago,
  Moneda,
  MotivoDevolucion,
  Role,
  TipoKpi,
  TipoMovimientoStock,
  TipoRecompensa,
  TipoVenta,
  UbicacionFuente,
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
  admin: "Administrador",
  owner: "Dueño",
};

export const ESTADO_PEDIDO_LABELS: Record<EstadoPedido, string> = {
  captado: "Captado",
  evaluado: "Evaluado",
  rechazado: "Rechazado",
  entregado: "Entregado",
  cancelado: "Cancelado",
  pagado_parcial: "Pagado parcial",
  pagado_total: "Pagado total",
  devuelto: "Devuelto",
};

export const ESTADO_PEDIDO_TONE: Record<EstadoPedido, Tone> = {
  captado: "neutral",
  evaluado: "info",
  rechazado: "danger",
  entregado: "primary",
  cancelado: "neutral",
  pagado_parcial: "warning",
  pagado_total: "success",
  devuelto: "danger",
};

export const DEUDA_ESTADO_LABELS: Record<DeudaEstado, string> = {
  pendiente: "Pendiente",
  pagando: "Pagando",
  vencido: "Vencido",
  pagado: "Pagado",
};

export const DEUDA_ESTADO_TONE: Record<DeudaEstado, Tone> = {
  pendiente: "warning",
  pagando: "info",
  vencido: "danger",
  pagado: "success",
};

export const METODO_PAGO_LABELS: Record<MetodoPago, string> = {
  efectivo_bs: "Efectivo Bs",
  efectivo_usd: "Efectivo USD",
  zelle: "Zelle",
  binance: "Binance",
  pago_movil: "Pago Móvil",
  transferencia: "Transferencia",
};

export const MONEDA_LABELS: Record<Moneda, string> = {
  VES: "Bolívares",
  USD: "Dólares",
};

export const TIPO_VENTA_LABELS: Record<TipoVenta, string> = {
  credito: "Crédito",
  contado: "Contado",
};

export const TIPO_VENTA_TONE: Record<TipoVenta, Tone> = {
  credito: "warning",
  contado: "success",
};

export const TIPO_MOVIMIENTO_STOCK_LABELS: Record<TipoMovimientoStock, string> = {
  carga: "Carga",
  entrega: "Entrega",
  devolucion: "Devolución",
  ajuste: "Ajuste",
  descarga: "Descarga",
  transferencia: "Transferencia",
};

export const TIPO_MOVIMIENTO_STOCK_TONE: Record<TipoMovimientoStock, Tone> = {
  carga: "success",
  entrega: "primary",
  devolucion: "warning",
  ajuste: "neutral",
  descarga: "info",
  transferencia: "primary",
};

export const ESTADO_VISITA_LABELS: Record<EstadoVisita, string> = {
  programada: "Programada",
  completada: "Completada",
  cancelada: "Cancelada",
};

export const ESTADO_VISITA_TONE: Record<EstadoVisita, Tone> = {
  programada: "info",
  completada: "success",
  cancelada: "neutral",
};

export const TIPO_RECOMPENSA_LABELS: Record<TipoRecompensa, string> = {
  unidades_vendidas: "Unidades vendidas",
  asistencia: "Asistencia",
  pedidos_viejos: "Pedidos antiguos",
  volumen_cobrado: "Volumen cobrado",
};

export const TIPO_KPI_LABELS: Record<TipoKpi, string> = {
  ventas: "Ventas",
  cobranza: "Cobranza",
  clientes_nuevos: "Clientes nuevos",
  asistencia: "Asistencia",
  cartera_vencida: "Cartera vencida",
  devoluciones: "Devoluciones",
  eficiencia_ruta: "Eficiencia de ruta",
};

export const MOTIVO_DEVOLUCION_LABELS: Record<MotivoDevolucion, string> = {
  dano: "Daño",
  rechazo: "Rechazo",
  cambio: "Cambio",
  otro: "Otro",
};

export const UBICACION_FUENTE_LABELS: Record<UbicacionFuente, string> = {
  gps: "GPS automático",
  manual: "Ingresada manualmente",
};

export const ESTADO_NOMINA_LABELS: Record<EstadoNomina, string> = {
  pendiente: "Pendiente",
  pagada: "Pagada",
};

export const ESTADO_NOMINA_TONE: Record<EstadoNomina, Tone> = {
  pendiente: "warning",
  pagada: "success",
};
