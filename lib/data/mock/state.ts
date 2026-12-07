import type { AppConfig } from "@/lib/domain/config";
import {
  getRuntimeAppConfig,
  getRuntimeExchangeRate,
} from "@/lib/domain/runtime-store";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Cliente,
  Cobro,
  Devolucion,
  Estado,
  EstadoPedido,
  Municipio,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  Pedido,
  PedidoHistorial,
  Prize,
  PrizeRedemption,
  PrizeStockMovement,
  Producto,
  Profile,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TipoVenta,
  VisitaProgramada,
  WarehouseAudit,
  Zona,
} from "@/types";
import { DEFAULT_PRODUCT_NAME } from "@/types";
import type { StockMovimientoInput } from "../provider";

export const nowIso = () => new Date().toISOString();
export const newId = () => generateUuid();

export const DIAS_CREDITO_DEFAULT = 15;

export interface MockStateContext {
  clientes: Cliente[];
  pedidos: Pedido[];
  cobros: Cobro[];
  visitas: VisitaProgramada[];
  devoluciones: Devolucion[];
  historial: PedidoHistorial[];
  stock: StockVehiculo[];
  profiles: Profile[];
  zonas: Zona[];
  estados?: Estado[];
  municipios?: Municipio[];
  productos: Producto[];
  cajas: CashAccount[];
  flujoCaja: CashFlowMovement[];
  categoriasFlujo: CashCategory[];
  proveedores: Supplier[];
  cuentasPorPagar: AccountPayable[];
  pagosProveedores: SupplierPayment[];
  payrollPeriodos: PayrollPeriod[];
  payrollDetalles: PayrollDetail[];
  payrollAdelantos: PayrollAdvance[];
  premios: Prize[];
  movimientosPremios: PrizeStockMovement[];
  canjesPremios: PrizeRedemption[];
  arqueosAlmacen: WarehouseAudit[];
  tasaActual(divisa?: "USD" | "EUR"): number;
}

/** Resolves a fallback promoter ID from active runtime profiles. */
export function resolveDefaultPromoterId(ctx: MockStateContext): string {
  return (
    ctx.profiles.find((p) => p.role === "promotor")?.id ??
    ctx.profiles[0]?.id ??
    "00000000-0000-4000-8000-000000000000"
  );
}

/** Resolves a fallback supervisor ID from active runtime profiles. */
export function resolveDefaultSupervisorId(ctx: MockStateContext): string {
  return (
    ctx.profiles.find((p) => p.role === "supervisor")?.id ??
    ctx.profiles[0]?.id ??
    "00000000-0000-4000-8000-000000000000"
  );
}

export function getAppConfig(): AppConfig {
  return getRuntimeAppConfig();
}

export function getPrecioUsd(tipo: TipoVenta): number {
  const cfg = getAppConfig();
  return tipo === "contado" ? cfg.precioUnitarioContado : cfg.precioUnitarioCredito;
}

export function getPlazoDefault(): number {
  return getAppConfig().plazoCreditoDefault || DIAS_CREDITO_DEFAULT;
}

export function getTasaActualFromRuntime(divisa: "USD" | "EUR" = "USD"): number {
  return getRuntimeExchangeRate(divisa);
}

export function registrarHistorialInState(
  ctx: MockStateContext,
  pedidoId: string,
  estadoAnterior: EstadoPedido,
  estadoNuevo: EstadoPedido,
  motivo: string | null,
  cambiadoPor: string,
): void {
  ctx.historial.push({
    id: newId(),
    pedido_id: pedidoId,
    estado_anterior: estadoAnterior,
    estado_nuevo: estadoNuevo,
    motivo,
    cambiado_por: cambiadoPor,
    created_at: nowIso(),
  });
}

export function pushStockInState(
  ctx: MockStateContext,
  input: StockMovimientoInput,
): StockVehiculo {
  const ts = nowIso();
  const movimiento: StockVehiculo = {
    id: newId(),
    supervisor_id: input.supervisor_id,
    producto: input.producto ?? DEFAULT_PRODUCT_NAME,
    tipo_movimiento: input.tipo_movimiento,
    cantidad: input.cantidad,
    pedido_id: input.pedido_id ?? null,
    premio_id: input.premio_id ?? null,
    destinatario_tipo: input.destinatario_tipo ?? null,
    notas: input.notas ?? null,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.stock.push(movimiento);
  return movimiento;
}
