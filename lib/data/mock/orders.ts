import { type AppConfig } from "@/lib/domain/config";
import { addDays, toDateOnly } from "@/lib/utils/date";
import { dataCache } from "../cache";
import type {
  Cobro,
  EstadoPedido,
  Pedido,
  PedidoItem,
} from "@/types";
import {
  DEFAULT_PRODUCT_NAME,
  calculateOrderTotals,
  getPendingBalanceUsd,
  roundCurrency,
} from "@/types";
import type {
  CambioEstadoPedidoInput,
  CerrarPedidoManualInput,
  PedidoInput,
} from "../provider";
import {
  getAppConfig,
  getPlazoDefault,
  getPrecioUsd,
  type MockStateContext,
  newId,
  nowIso,
  PRODUCTOR_DEFAULT,
  pushStockInState,
  registrarHistorialInState,
  SUPERVISOR_DEFAULT,
} from "./state";

export function agruparCobrosVivosPorPedidoInState(ctx: MockStateContext): Map<string, Cobro[]> {
  const mapa = new Map<string, Cobro[]>();
  for (const c of ctx.cobros) {
    if (c.deleted_at !== null) continue;
    const lista = mapa.get(c.pedido_id);
    if (lista) lista.push(c);
    else mapa.set(c.pedido_id, [c]);
  }
  return mapa;
}

export function montoPagadoInState(
  ctx: MockStateContext,
  pedidoId: string,
  hasta?: string,
  cobrosMap?: Map<string, Cobro[]>,
): number {
  const lista = cobrosMap ? (cobrosMap.get(pedidoId) ?? []) : ctx.cobros;
  let sum = 0;
  for (const c of lista) {
    if (!cobrosMap && (c.pedido_id !== pedidoId || c.deleted_at !== null)) continue;
    if (!hasta || toDateOnly(c.fecha_cobro) <= hasta) {
      sum += c.monto_usd;
    }
  }
  return roundCurrency(sum);
}

export function convertirContadoVencidoInState(
  ctx: MockStateContext,
  pedido: Pedido,
  ts: string,
  idx?: number,
  cobrosMap?: Map<string, Cobro[]>,
  cfgOverride?: AppConfig,
): void {
  const original = pedido.tipo_venta_original ?? pedido.tipo_venta;
  if (original !== "contado" || pedido.convertido_a_credito_at) return;
  if (!pedido.fecha_entrega) return;
  const cfg = cfgOverride ?? getAppConfig();
  const ventana = addDays(pedido.fecha_entrega, cfg.ventanaContadoDias);
  if (toDateOnly(ts) <= ventana) return;
  const base = roundCurrency(
    Math.max(0, pedido.monto_total_usd - (pedido.recargo_mora_usd ?? 0)),
  );
  if (montoPagadoInState(ctx, pedido.id, ventana, cobrosMap) + 0.005 >= base) return;

  const targetIdx = idx !== undefined ? idx : ctx.pedidos.findIndex((p) => p.id === pedido.id);
  if (targetIdx === -1) return;
  const actual = ctx.pedidos[targetIdx];
  const vencimiento = addDays(pedido.fecha_entrega, cfg.plazoCreditoDefault);
  const nuevoPrecio = cfg.precioUnitarioCredito;
  const nuevosTotales = calculateOrderTotals({
    precioUnitario: nuevoPrecio,
    cantidad: actual.cantidad,
    descuento: actual.descuento_usd,
    ivaPct: actual.iva_pct,
    recargoMora: actual.recargo_mora_usd,
  });

  ctx.pedidos[targetIdx] = {
    ...actual,
    tipo_venta: "credito",
    tipo_venta_original: "contado",
    convertido_a_credito_at: `${ventana}T23:59:59.000Z`,
    dias_credito: cfg.plazoCreditoDefault,
    fecha_vencimiento: `${vencimiento}T23:59:59.000Z`,
    precio_unitario_usd: nuevoPrecio,
    subtotal_usd: nuevosTotales.subtotal,
    iva_usd: nuevosTotales.iva,
    monto_total_usd: nuevosTotales.total,
    version: actual.version + 1,
    updated_at: ts,
  };
}

/** Recargo único del 16% para clientes morosos (+21 días desde entrega / +6 días vencido). */
export function aplicarRecargoMoraInState(
  ctx: MockStateContext,
  pedido: Pedido,
  ts: string,
  idx?: number,
  cobrosMap?: Map<string, Cobro[]>,
  cfgOverride?: AppConfig,
): void {
  if (!pedido.fecha_entrega) return;
  if (pedido.recargo_mora_usd > 0) return;
  const cfg = cfgOverride ?? getAppConfig();
  const moraDesde = addDays(pedido.fecha_vencimiento, cfg.diasMora);
  if (toDateOnly(ts) <= moraDesde) return;
  const base = roundCurrency(Math.max(0, pedido.monto_total_usd));
  if (base <= 0) return;
  if (montoPagadoInState(ctx, pedido.id, moraDesde, cobrosMap) + 0.005 >= base) return;

  const targetIdx = idx !== undefined ? idx : ctx.pedidos.findIndex((p) => p.id === pedido.id);
  if (targetIdx === -1) return;
  const actual = ctx.pedidos[targetIdx];
  const recargo = roundCurrency((base * cfg.recargoMoraPct) / 100);
  ctx.pedidos[targetIdx] = {
    ...actual,
    recargo_mora_usd: recargo,
    monto_total_usd: roundCurrency(base + recargo),
    version: actual.version + 1,
    updated_at: ts,
  };
}

/** Recalcula monto_pagado_usd, estado y deuda de un pedido desde sus cobros. */
export function recalcularDeudaPedidoInState(
  ctx: MockStateContext,
  pedidoId: string,
  ts: string,
  por: string,
  idxOverride?: number,
  cobrosMap?: Map<string, Cobro[]>,
): void {
  const idx =
    idxOverride !== undefined ? idxOverride : ctx.pedidos.findIndex((p) => p.id === pedidoId);
  if (idx === -1) return;
  const pedido = ctx.pedidos[idx];
  const pagado = montoPagadoInState(ctx, pedido.id, undefined, cobrosMap);
  const condonado = pedido.saldo_condonado_usd ?? 0;
  const saldo = roundCurrency(Math.max(0, pedido.monto_total_usd - pagado - condonado));
  const vencido = new Date(pedido.fecha_vencimiento).getTime() < Date.now();
  let estado: EstadoPedido = pedido.estado;
  if (pedido.estado === "entregado" || pedido.estado === "cerrado") {
    estado = saldo <= 0 ? "cerrado" : "entregado";
  }
  const deuda: Pedido["deuda_estado"] =
    saldo <= 0 ? "pagado" : vencido ? "vencido" : pagado > 0 ? "pagando" : "pendiente";
  if (
    pedido.monto_pagado_usd === pagado &&
    pedido.deuda_estado === deuda &&
    pedido.estado === estado
  ) {
    return;
  }
  ctx.pedidos[idx] = {
    ...pedido,
    monto_pagado_usd: pagado,
    deuda_estado: deuda,
    estado,
    version: pedido.version + 1,
    updated_at: ts,
  };
  if (estado !== pedido.estado) {
    registrarHistorialInState(ctx, pedido.id, pedido.estado, estado, null, por);
  }
}

export function actualizarPedidosInState(ctx: MockStateContext): void {
  const ts = nowIso();
  const cobrosMap = agruparCobrosVivosPorPedidoInState(ctx);
  const cfg = getAppConfig();
  for (let i = 0; i < ctx.pedidos.length; i++) {
    const pedido = ctx.pedidos[i];
    if (pedido.deleted_at !== null) continue;
    if (pedido.estado !== "entregado" && pedido.estado !== "cerrado") {
      continue;
    }
    convertirContadoVencidoInState(ctx, pedido, ts, i, cobrosMap, cfg);
  }
  for (let i = 0; i < ctx.pedidos.length; i++) {
    const pedido = ctx.pedidos[i];
    if (pedido.deleted_at !== null) continue;
    if (pedido.estado !== "entregado" && pedido.estado !== "cerrado") {
      continue;
    }
    aplicarRecargoMoraInState(ctx, pedido, ts, i, cobrosMap, cfg);
    recalcularDeudaPedidoInState(ctx, ctx.pedidos[i].id, ts, ctx.pedidos[i].promotor_id, i, cobrosMap);
  }
}

export async function listPedidosInState(ctx: MockStateContext): Promise<Pedido[]> {
  return dataCache.fetchOr("pedidos", async () => {
    actualizarPedidosInState(ctx);
    return ctx.pedidos.filter((p) => p.deleted_at === null);
  });
}

export async function createPedidoInState(
  ctx: MockStateContext,
  input: PedidoInput,
): Promise<Pedido> {
  const ts = nowIso();
  const cfg = getAppConfig();
  const diasCredito =
    input.dias_credito ??
    (input.tipo_venta === "contado" ? cfg.ventanaContadoDias : getPlazoDefault());
  const vencimiento = new Date(ts);
  vencimiento.setDate(vencimiento.getDate() + diasCredito);

  const precioUnitarioBase = input.precio_unitario_usd ?? getPrecioUsd(input.tipo_venta);
  const ivaPct = input.iva_pct ?? cfg.ivaPct;
  const descuento = input.descuento_usd ?? 0;
  const recargoMora = input.recargo_mora_usd ?? 0;

  let items: PedidoItem[] | undefined;
  let cantidadTotal = input.cantidad ?? 0;
  let subtotalCalculado = 0;
  let nombreProducto = DEFAULT_PRODUCT_NAME;
  let precioUnitarioCalculado = precioUnitarioBase;

  const pedidoId = newId();

  if (input.items && input.items.length > 0) {
    items = input.items.map((it) => {
      const prod = ctx.productos.find((p) => p.id === it.producto_id);
      const pNombre = prod ? prod.nombre : DEFAULT_PRODUCT_NAME;
      const pUnitario =
        it.precio_unitario_usd ??
        (prod
          ? input.tipo_venta === "contado"
            ? prod.precio_base_contado
            : prod.precio_base_credito
          : precioUnitarioBase);
      const sub = roundCurrency(it.cantidad * pUnitario);
      return {
        id: newId(),
        pedido_id: pedidoId,
        producto_id: it.producto_id,
        producto_nombre: pNombre,
        cantidad: it.cantidad,
        precio_unitario_usd: pUnitario,
        subtotal_usd: sub,
      };
    });

    cantidadTotal = items.reduce((acc, it) => acc + it.cantidad, 0);
    subtotalCalculado = items.reduce((acc, it) => acc + it.subtotal_usd, 0);
    precioUnitarioCalculado =
      cantidadTotal > 0 ? roundCurrency(subtotalCalculado / cantidadTotal) : precioUnitarioBase;
    nombreProducto = items.length === 1 ? items[0].producto_nombre : `${items.length} productos`;
  }

  const totales = calculateOrderTotals({
    precioUnitario: items
      ? cantidadTotal > 0
        ? subtotalCalculado / cantidadTotal
        : 0
      : precioUnitarioCalculado,
    cantidad: cantidadTotal,
    descuento,
    ivaPct,
    recargoMora,
  });

  const pedido: Pedido = {
    id: pedidoId,
    cliente_id: input.cliente_id,
    producto: nombreProducto,
    cantidad: cantidadTotal,
    items,
    tipo_venta: input.tipo_venta,
    tipo_venta_original: input.tipo_venta,
    convertido_a_credito_at: null,
    precio_unitario_usd: roundCurrency(precioUnitarioCalculado),
    subtotal_usd: totales.subtotal,
    descuento_usd: descuento,
    iva_pct: ivaPct,
    iva_usd: totales.iva,
    recargo_mora_usd: recargoMora,
    monto_total_usd: totales.total,
    estado: "captado",
    motivo_rechazo: null,
    supervisor_id: input.supervisor_id ?? null,
    promotor_id: input.promotor_id ?? PRODUCTOR_DEFAULT,
    cobrador_asignado_id: null,
    tasa_bcv: ctx.tasaActual(),
    monto_pagado_usd: 0,
    deuda_estado: "pendiente",
    dias_credito: diasCredito,
    fecha_vencimiento: vencimiento.toISOString(),
    fecha_pedido: ts,
    fecha_entrega: null,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.pedidos.push(pedido);
  dataCache.invalidate("pedidos");
  return pedido;
}

export async function updatePedidoInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<Pedido>,
): Promise<Pedido> {
  const idx = ctx.pedidos.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${id}`);
  const anterior = ctx.pedidos[idx];

  const tocaMontos =
    patch.cantidad !== undefined ||
    patch.precio_unitario_usd !== undefined ||
    patch.descuento_usd !== undefined ||
    patch.iva_pct !== undefined ||
    patch.recargo_mora_usd !== undefined;

  let montos: Partial<Pedido> = {};
  if (tocaMontos) {
    const precio = patch.precio_unitario_usd ?? anterior.precio_unitario_usd;
    const cantidad = patch.cantidad ?? anterior.cantidad;
    const descuento = patch.descuento_usd ?? anterior.descuento_usd;
    const ivaPct = patch.iva_pct ?? anterior.iva_pct;
    const recargo = patch.recargo_mora_usd ?? anterior.recargo_mora_usd;
    const totales = calculateOrderTotals({
      precioUnitario: precio,
      cantidad,
      descuento,
      ivaPct,
      recargoMora: recargo,
    });
    montos = {
      subtotal_usd: totales.subtotal,
      iva_usd: totales.iva,
      monto_total_usd: totales.total,
    };
  }

  const actualizado: Pedido = {
    ...anterior,
    ...patch,
    ...montos,
    version: anterior.version + 1,
    updated_at: nowIso(),
  };
  ctx.pedidos[idx] = actualizado;
  if (patch.estado && patch.estado !== anterior.estado) {
    registrarHistorialInState(
      ctx,
      id,
      anterior.estado,
      patch.estado,
      patch.motivo_rechazo ?? null,
      patch.supervisor_id ?? anterior.supervisor_id ?? SUPERVISOR_DEFAULT,
    );
  }
  dataCache.invalidate("pedidos");
  return actualizado;
}

export async function cambiarEstadoPedidoInState(
  ctx: MockStateContext,
  input: CambioEstadoPedidoInput,
): Promise<Pedido> {
  const idx = ctx.pedidos.findIndex((p) => p.id === input.pedido_id);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${input.pedido_id}`);
  const anterior = ctx.pedidos[idx];
  const ts = nowIso();

  const patch: Partial<Pedido> = { estado: input.estado };
  if (input.supervisor_id !== undefined) patch.supervisor_id = input.supervisor_id;
  if (input.estado === "cancelado") patch.motivo_rechazo = input.motivo ?? null;

  if (input.estado === "entregado") {
    const entrega = input.fecha_entrega ?? ts;
    const cfg = getAppConfig();
    const original = anterior.tipo_venta_original ?? anterior.tipo_venta;
    const dias =
      input.dias_credito ??
      (original === "contado" && !anterior.convertido_a_credito_at
        ? cfg.ventanaContadoDias
        : anterior.dias_credito);
    const vencimiento = new Date(entrega);
    vencimiento.setDate(vencimiento.getDate() + dias);
    patch.fecha_entrega = entrega;
    patch.tipo_venta_original = original;
    patch.dias_credito = dias;
    patch.fecha_vencimiento = vencimiento.toISOString();
    patch.deuda_estado = anterior.monto_pagado_usd > 0 ? "pagando" : "pendiente";
  }

  const actualizado: Pedido = {
    ...anterior,
    ...patch,
    version: anterior.version + 1,
    updated_at: ts,
  };
  ctx.pedidos[idx] = actualizado;

  if (input.estado === "entregado" && anterior.estado !== "entregado") {
    if (actualizado.items && actualizado.items.length > 0) {
      for (const item of actualizado.items) {
        pushStockInState(ctx, {
          supervisor_id: actualizado.supervisor_id ?? SUPERVISOR_DEFAULT,
          producto: item.producto_nombre,
          tipo_movimiento: "entrega",
          cantidad: -item.cantidad,
          pedido_id: actualizado.id,
          notas: `Entrega de ${item.cantidad} cajas de ${item.producto_nombre} (Pedido ${actualizado.id.slice(-4).toUpperCase()})`,
        });
      }
    } else {
      pushStockInState(ctx, {
        supervisor_id: actualizado.supervisor_id ?? SUPERVISOR_DEFAULT,
        producto: actualizado.producto,
        tipo_movimiento: "entrega",
        cantidad: -actualizado.cantidad,
        pedido_id: actualizado.id,
        notas: `Entrega del pedido ${actualizado.id.slice(-4).toUpperCase()}`,
      });
    }
    dataCache.invalidate("stock");
  }

  if (input.estado !== anterior.estado) {
    registrarHistorialInState(
      ctx,
      anterior.id,
      anterior.estado,
      input.estado,
      input.motivo ?? null,
      input.cambiado_por,
    );
  }
  dataCache.invalidate("pedidos");
  return actualizado;
}

export async function cerrarPedidoManualInState(
  ctx: MockStateContext,
  input: CerrarPedidoManualInput,
): Promise<Pedido> {
  const idx = ctx.pedidos.findIndex((p) => p.id === input.pedido_id);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${input.pedido_id}`);
  const pedido = ctx.pedidos[idx];
  const operarioId = input.cerrado_por || input.usuario_id;
  const user = ctx.profiles.find((p) => p.id === operarioId);
  if (!user || (user.role !== "owner" && user.role !== "admin")) {
    throw new Error("Solo los administradores o el dueño pueden cerrar cuentas manualmente.");
  }
  const saldo = getPendingBalanceUsd(pedido);
  if (saldo <= 0) {
    throw new Error("El pedido ya se encuentra saldado completamente.");
  }
  const cfg = getAppConfig();
  const umbral = cfg.umbralCierreManualUsd ?? 1.0;
  if (saldo > umbral) {
    throw new Error(
      `El saldo pendiente ($${saldo.toFixed(2)}) supera el umbral máximo de condonación ($${umbral.toFixed(2)}).`,
    );
  }
  const ts = nowIso();
  const motivo = input.motivo || "Cierre manual por saldo residual";
  const actualizado: Pedido = {
    ...pedido,
    saldo_condonado_usd: saldo,
    cerrado_por: operarioId,
    cerrado_at: ts,
    motivo_cierre: motivo,
    estado: "cerrado",
    deuda_estado: "pagado",
    version: pedido.version + 1,
    updated_at: ts,
  };
  ctx.pedidos[idx] = actualizado;
  registrarHistorialInState(ctx, pedido.id, pedido.estado, "cerrado", motivo, operarioId);
  dataCache.invalidate("pedidos");
  return actualizado;
}

export async function deletePedidoInState(ctx: MockStateContext, id: string): Promise<void> {
  const idx = ctx.pedidos.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${id}`);
  const tieneCobros = ctx.cobros.some((c) => c.pedido_id === id && c.deleted_at === null);
  if (tieneCobros) {
    throw new Error("No puedes eliminar un pedido con pagos registrados. Elimina primero los cobros.");
  }
  const ts = nowIso();
  ctx.pedidos[idx] = {
    ...ctx.pedidos[idx],
    deleted_at: ts,
    version: ctx.pedidos[idx].version + 1,
    updated_at: ts,
  };
  dataCache.invalidate("pedidos");
}
