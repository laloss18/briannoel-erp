import { dataCache } from "../cache";
import type {
  Devolucion,
  EstadoPedido,
  StockVehiculo,
  VisitaProgramada,
} from "@/types";
import { roundCurrency } from "@/types";
import type { DevolucionInput, StockMovimientoInput } from "../provider";
import {
  type MockStateContext,
  newId,
  nowIso,
  pushStockInState,
  registrarHistorialInState,
  SUPERVISOR_DEFAULT,
} from "./state";

export async function listDevolucionesInState(
  ctx: MockStateContext,
  pedidoId?: string,
): Promise<Devolucion[]> {
  const todas = [...ctx.devoluciones];
  return pedidoId ? todas.filter((d) => d.pedido_id === pedidoId) : todas;
}

export async function createDevolucionInState(
  ctx: MockStateContext,
  input: DevolucionInput,
): Promise<Devolucion> {
  const ts = nowIso();
  const devolucion: Devolucion = {
    id: newId(),
    pedido_id: input.pedido_id,
    cliente_id: input.cliente_id,
    registrado_por: input.registrado_por,
    cantidad: input.cantidad,
    motivo: input.motivo,
    ajusta_stock: input.ajusta_stock,
    ajusta_deuda: input.ajusta_deuda,
    monto_ajuste_usd: input.monto_ajuste_usd,
    fecha: ts,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.devoluciones.push(devolucion);

  const idx = ctx.pedidos.findIndex((p) => p.id === input.pedido_id);
  if (idx !== -1) {
    const pedido = ctx.pedidos[idx];
    const totalUsd = input.ajusta_deuda
      ? roundCurrency(Math.max(0, pedido.monto_total_usd - input.monto_ajuste_usd))
      : pedido.monto_total_usd;
    const saldo = roundCurrency(
      Math.max(0, totalUsd - pedido.descuento_usd - pedido.monto_pagado_usd),
    );
    const esTotal = input.cantidad >= pedido.cantidad;
    const estado: EstadoPedido = esTotal ? "cancelado" : pedido.estado;
    ctx.pedidos[idx] = {
      ...pedido,
      monto_total_usd: totalUsd,
      deuda_estado: saldo <= 0 ? "pagado" : pedido.deuda_estado,
      estado,
      version: pedido.version + 1,
      updated_at: ts,
    };
    if (estado !== pedido.estado) {
      registrarHistorialInState(
        ctx,
        pedido.id,
        pedido.estado,
        estado,
        esTotal ? "Devolución total" : "Devolución parcial",
        input.registrado_por,
      );
    }
  }

  if (input.ajusta_stock) {
    const pedido = ctx.pedidos.find((p) => p.id === input.pedido_id);
    pushStockInState(ctx, {
      supervisor_id: pedido?.supervisor_id ?? SUPERVISOR_DEFAULT,
      tipo_movimiento: "devolucion",
      cantidad: input.cantidad,
      pedido_id: input.pedido_id,
      notas: "Devolución de mercadería",
    });
    dataCache.invalidate("stock");
  }

  dataCache.invalidate("pedidos");
  return devolucion;
}

export async function listVisitasInState(ctx: MockStateContext): Promise<VisitaProgramada[]> {
  return dataCache.fetchOr("visitas", async () => [...ctx.visitas]);
}

export async function createVisitaInState(
  ctx: MockStateContext,
  input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
): Promise<VisitaProgramada> {
  const ts = nowIso();
  const visita: VisitaProgramada = {
    ...input,
    id: newId(),
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.visitas.push(visita);
  dataCache.invalidate("visitas");
  return visita;
}

export async function listStockInState(ctx: MockStateContext): Promise<StockVehiculo[]> {
  return dataCache.fetchOr("stock", async () => [...ctx.stock]);
}

export async function createStockMovimientoInState(
  ctx: MockStateContext,
  input: StockMovimientoInput,
): Promise<StockVehiculo> {
  const res = pushStockInState(ctx, input);
  dataCache.invalidate("stock");
  return res;
}

export async function updateStockMovimientoInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<Pick<StockVehiculo, "tipo_movimiento" | "cantidad" | "notas">>,
): Promise<StockVehiculo> {
  const idx = ctx.stock.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error(`Movimiento no encontrado: ${id}`);
  ctx.stock[idx] = {
    ...ctx.stock[idx],
    ...patch,
    version: ctx.stock[idx].version + 1,
    updated_at: nowIso(),
  };
  dataCache.invalidate("stock");
  return ctx.stock[idx];
}

export async function deleteStockMovimientoInState(
  ctx: MockStateContext,
  id: string,
): Promise<void> {
  const idx = ctx.stock.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error(`Movimiento no encontrado: ${id}`);
  ctx.stock[idx] = {
    ...ctx.stock[idx],
    deleted_at: nowIso(),
    version: ctx.stock[idx].version + 1,
    updated_at: nowIso(),
  };
  dataCache.invalidate("stock");
}
