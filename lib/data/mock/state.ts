import * as db from "@/data/mocks";
import { buildAppConfig, type AppConfig } from "@/lib/domain/config";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Cliente,
  Cobro,
  Devolucion,
  EstadoPedido,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  Pedido,
  PedidoHistorial,
  Producto,
  Profile,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TipoVenta,
  VisitaProgramada,
  Zona,
} from "@/types";
import { DEFAULT_PRODUCT_NAME } from "@/types";
import type { StockMovimientoInput } from "../provider";

export const nowIso = () => new Date().toISOString();
export const newId = () => generateUuid();

export const DIAS_CREDITO_DEFAULT = 15;
export const PRODUCTOR_DEFAULT =
  db.profiles.find((p) => p.role === "promotor")?.id ?? db.profiles[12].id;
export const SUPERVISOR_DEFAULT = db.profiles[2].id;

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
  tasaActual(divisa?: "USD" | "EUR"): number;
}

export function getAppConfig(): AppConfig {
  return buildAppConfig(db.configuracion);
}

export function getPrecioUsd(tipo: TipoVenta): number {
  const cfg = getAppConfig();
  return tipo === "contado" ? cfg.precioUnitarioContado : cfg.precioUnitarioCredito;
}

export function getPlazoDefault(): number {
  return getAppConfig().plazoCreditoDefault || DIAS_CREDITO_DEFAULT;
}

export function getTasaActualFromMocks(divisa: "USD" | "EUR" = "USD"): number {
  const ordenadas = [...db.tasas_cambio]
    .filter((t) => (t.moneda_origen ?? "USD") === divisa)
    .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return ordenadas[0]?.tasa ?? (divisa === "EUR" ? 46.2 : 42.5);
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
    notas: input.notas ?? null,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.stock.push(movimiento);
  return movimiento;
}
