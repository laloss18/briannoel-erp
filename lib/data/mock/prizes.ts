import { buildVenezuelaDeliveryDateIso, evaluateOrderPrizeEligibility } from "@/lib/domain/prizes";
import { dataCache } from "../cache";
import {
  calculateOrderTotals,
  getPendingBalanceUsd,
  roundCurrency,
  roundUnitPrice,
  type Pedido,
  type PedidoItem,
  type Prize,
  type PrizeRedemption,
  type PrizeStockMovement,
} from "@/types";
import type {
  CreatePrizeInput,
  PrizeStockMovementInput,
  RedeemPrizeInput,
  UpdatePrizeInput,
} from "../provider";
import { recalcularDeudaPedidoInState } from "./orders";
import {
  getAppConfig,
  type MockStateContext,
  newId,
  nowIso,
  registrarHistorialInState,
} from "./state";

export async function listPremiosInState(ctx: MockStateContext): Promise<Prize[]> {
  return dataCache.fetchOr("premios", async () =>
    ctx.premios.filter((p) => p.deleted_at === null),
  );
}

export async function createPremioInState(
  ctx: MockStateContext,
  input: CreatePrizeInput,
): Promise<Prize> {
  const ts = nowIso();
  const initialStock = Math.max(0, Math.floor(input.stock_inicial ?? 0));
  const prize: Prize = {
    id: newId(),
    nombre: input.nombre.trim(),
    sku: input.sku.trim().toUpperCase(),
    categoria: input.categoria?.trim() || "General",
    descripcion: input.descripcion?.trim() || null,
    costo_referencial_usd: roundCurrency(Math.max(0, input.costo_referencial_usd)),
    stock_actual: initialStock,
    activo: input.activo ?? true,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.premios.push(prize);

  if (initialStock > 0) {
    const mov: PrizeStockMovement = {
      id: newId(),
      premio_id: prize.id,
      tipo_movimiento: "entrada",
      cantidad: initialStock,
      pedido_id: null,
      canje_id: null,
      registrado_por: input.registrado_por ?? ctx.profiles[0]?.id ?? "",
      notas: "Stock inicial de premio",
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    ctx.movimientosPremios.push(mov);
    dataCache.invalidate("movimientosPremios");
  }

  dataCache.invalidate("premios");
  return prize;
}

export async function updatePremioInState(
  ctx: MockStateContext,
  id: string,
  patch: UpdatePrizeInput,
): Promise<Prize> {
  const idx = ctx.premios.findIndex((p) => p.id === id && p.deleted_at === null);
  if (idx === -1) throw new Error(`Premio no encontrado: ${id}`);
  const actual = ctx.premios[idx];
  const updated: Prize = {
    ...actual,
    nombre: patch.nombre !== undefined ? patch.nombre.trim() : actual.nombre,
    sku: patch.sku !== undefined ? patch.sku.trim().toUpperCase() : actual.sku,
    categoria: patch.categoria !== undefined ? patch.categoria.trim() || "General" : actual.categoria,
    descripcion: patch.descripcion !== undefined ? patch.descripcion : actual.descripcion,
    costo_referencial_usd:
      patch.costo_referencial_usd !== undefined
        ? roundCurrency(Math.max(0, patch.costo_referencial_usd))
        : actual.costo_referencial_usd,
    activo: patch.activo !== undefined ? patch.activo : actual.activo,
    version: actual.version + 1,
    updated_at: nowIso(),
  };
  ctx.premios[idx] = updated;
  dataCache.invalidate("premios");
  return updated;
}

export async function deletePremioInState(ctx: MockStateContext, id: string): Promise<void> {
  const idx = ctx.premios.findIndex((p) => p.id === id && p.deleted_at === null);
  if (idx === -1) throw new Error(`Premio no encontrado: ${id}`);
  const hasActiveRedemptions = ctx.canjesPremios.some(
    (c) => c.premio_id === id && c.deleted_at === null && c.anulado_at === null,
  );
  if (hasActiveRedemptions) {
    throw new Error("No puedes eliminar un premio con canjes activos. Desactívalo en su lugar.");
  }
  const ts = nowIso();
  ctx.premios[idx] = {
    ...ctx.premios[idx],
    activo: false,
    deleted_at: ts,
    version: ctx.premios[idx].version + 1,
    updated_at: ts,
  };
  dataCache.invalidate("premios");
}

export async function listMovimientosPremiosInState(
  ctx: MockStateContext,
  premioId?: string,
): Promise<PrizeStockMovement[]> {
  const todos = ctx.movimientosPremios
    .filter((m) => m.deleted_at === null)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return premioId ? todos.filter((m) => m.premio_id === premioId) : todos;
}

export async function registrarMovimientoPremioInState(
  ctx: MockStateContext,
  input: PrizeStockMovementInput,
): Promise<PrizeStockMovement> {
  const idx = ctx.premios.findIndex((p) => p.id === input.premio_id && p.deleted_at === null);
  if (idx === -1) throw new Error(`Premio no encontrado: ${input.premio_id}`);
  const delta = Math.trunc(input.cantidad);
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error("La cantidad del movimiento debe ser distinta de cero.");
  }
  if (input.tipo_movimiento === "entrada" && delta < 0) {
    throw new Error("Una entrada de stock debe ser positiva.");
  }

  const prize = ctx.premios[idx];
  const nextStock = prize.stock_actual + delta;
  if (nextStock < 0) {
    throw new Error(`El ajuste dejaría el stock negativo (disponible actual: ${prize.stock_actual}).`);
  }

  const ts = nowIso();
  ctx.premios[idx] = {
    ...prize,
    stock_actual: nextStock,
    version: prize.version + 1,
    updated_at: ts,
  };

  const mov: PrizeStockMovement = {
    id: newId(),
    premio_id: prize.id,
    tipo_movimiento: input.tipo_movimiento,
    cantidad: delta,
    pedido_id: null,
    canje_id: null,
    registrado_por: input.registrado_por,
    notas: input.notas?.trim() || null,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.movimientosPremios.push(mov);
  dataCache.invalidate("premios");
  dataCache.invalidate("movimientosPremios");
  return mov;
}

export async function listCanjesPremiosInState(
  ctx: MockStateContext,
  pedidoId?: string,
): Promise<PrizeRedemption[]> {
  const todos = ctx.canjesPremios
    .filter((c) => c.deleted_at === null)
    .sort((a, b) => (a.fecha_canje < b.fecha_canje ? 1 : -1));
  return pedidoId ? todos.filter((c) => c.pedido_id === pedidoId) : todos;
}

export async function canjearPremioPedidoInState(
  ctx: MockStateContext,
  input: RedeemPrizeInput,
): Promise<PrizeRedemption> {
  const orderIdx = ctx.pedidos.findIndex((p) => p.id === input.pedido_id && p.deleted_at === null);
  if (orderIdx === -1) throw new Error(`Pedido no encontrado: ${input.pedido_id}`);
  const order = ctx.pedidos[orderIdx];

  const prizeIdx = ctx.premios.findIndex((p) => p.id === input.premio_id && p.deleted_at === null);
  if (prizeIdx === -1) throw new Error(`Premio no encontrado: ${input.premio_id}`);
  const prize = ctx.premios[prizeIdx];
  if (!prize.activo) throw new Error("El premio seleccionado está inactivo.");

  const qty = Math.max(1, Math.floor(input.cantidad ?? 1));
  const cfg = getAppConfig();
  const evaluation = evaluateOrderPrizeEligibility(
    order,
    ctx.cobros,
    ctx.canjesPremios,
    ctx.devoluciones,
    cfg,
  );

  if (!evaluation.canRedeem) {
    const reason = evaluation.missingReasons[0] ?? "El pedido no cumple condiciones para canjear premio.";
    throw new Error(reason);
  }
  if (qty > evaluation.remainingPrizes) {
    throw new Error(
      `Solo quedan ${evaluation.remainingPrizes} premio(s) disponibles para canjear en este pedido.`,
    );
  }
  const trackPrizeStock = getAppConfig().controlarStockPremios;
  if (trackPrizeStock && prize.stock_actual < qty) {
    throw new Error(
      `Stock insuficiente para ${prize.nombre} (disponible: ${prize.stock_actual}, solicitado: ${qty}).`,
    );
  }

  const ts = nowIso();
  const deliveryIso = input.fecha_canje
    ? buildVenezuelaDeliveryDateIso(input.fecha_canje)
    : ts;
  const redemptionId = newId();

  ctx.premios[prizeIdx] = {
    ...prize,
    stock_actual: trackPrizeStock
      ? prize.stock_actual - qty
      : Math.max(0, prize.stock_actual - qty),
    version: prize.version + 1,
    updated_at: ts,
  };

  const redemption: PrizeRedemption = {
    id: redemptionId,
    pedido_id: order.id,
    cliente_id: order.cliente_id,
    premio_id: prize.id,
    premio_nombre: prize.nombre,
    cantidad: qty,
    es_concesion: Boolean(order.premio_concesion),
    motivo_concesion: order.premio_concesion ? (order.premio_concesion_motivo ?? null) : null,
    registrado_por: input.registrado_por,
    fecha_canje: deliveryIso,
    anulado_at: null,
    anulado_por: null,
    motivo_anulacion: null,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.canjesPremios.push(redemption);

  const mov: PrizeStockMovement = {
    id: newId(),
    premio_id: prize.id,
    tipo_movimiento: "canje",
    cantidad: -qty,
    pedido_id: order.id,
    canje_id: redemptionId,
    registrado_por: input.registrado_por,
    notas: `Canje de ${qty}x ${prize.nombre}${order.premio_concesion ? " (por concesión)" : ""}`,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.movimientosPremios.push(mov);

  registrarHistorialInState(
    ctx,
    order.id,
    order.estado,
    order.estado,
    `Premio canjeado: ${qty}x ${prize.nombre}${order.premio_concesion ? " [Concesión]" : ""}`,
    input.registrado_por,
  );

  dataCache.invalidate("premios");
  dataCache.invalidate("movimientosPremios");
  dataCache.invalidate("canjesPremios");
  return redemption;
}

export async function anularCanjePremioInState(
  ctx: MockStateContext,
  canjeId: string,
  anuladoPor: string,
  motivo: string,
): Promise<PrizeRedemption> {
  const trimmedMotivo = motivo.trim();
  if (!trimmedMotivo) {
    throw new Error("Debes indicar el motivo para anular el canje del premio.");
  }
  const idx = ctx.canjesPremios.findIndex((c) => c.id === canjeId && c.deleted_at === null);
  if (idx === -1) throw new Error(`Canje de premio no encontrado: ${canjeId}`);
  const actual = ctx.canjesPremios[idx];
  if (actual.anulado_at) {
    throw new Error("Este canje ya se encuentra anulado.");
  }

  const ts = nowIso();
  const updated: PrizeRedemption = {
    ...actual,
    anulado_at: ts,
    anulado_por: anuladoPor,
    motivo_anulacion: trimmedMotivo,
    version: actual.version + 1,
    updated_at: ts,
  };
  ctx.canjesPremios[idx] = updated;

  const prizeIdx = ctx.premios.findIndex((p) => p.id === actual.premio_id);
  if (prizeIdx !== -1) {
    const prize = ctx.premios[prizeIdx];
    ctx.premios[prizeIdx] = {
      ...prize,
      stock_actual: prize.stock_actual + actual.cantidad,
      version: prize.version + 1,
      updated_at: ts,
    };
  }

  const mov: PrizeStockMovement = {
    id: newId(),
    premio_id: actual.premio_id,
    tipo_movimiento: "reversion",
    cantidad: actual.cantidad,
    pedido_id: actual.pedido_id,
    canje_id: actual.id,
    registrado_por: anuladoPor,
    notas: `Anulación de canje (${actual.cantidad}x ${actual.premio_nombre}): ${trimmedMotivo}`,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.movimientosPremios.push(mov);

  const order = ctx.pedidos.find((p) => p.id === actual.pedido_id);
  if (order) {
    registrarHistorialInState(
      ctx,
      order.id,
      order.estado,
      order.estado,
      `Canje de premio anulado (${actual.cantidad}x ${actual.premio_nombre}): ${trimmedMotivo}`,
      anuladoPor,
    );
  }

  dataCache.invalidate("premios");
  dataCache.invalidate("movimientosPremios");
  dataCache.invalidate("canjesPremios");
  return updated;
}

export async function otorgarConcesionPremioInState(
  ctx: MockStateContext,
  pedidoId: string,
  usuarioId: string,
  motivo: string,
): Promise<Pedido> {
  const trimmed = motivo.trim();
  if (!trimmed) {
    throw new Error("Debes indicar un motivo obligatorio para otorgar la concesión.");
  }
  const idx = ctx.pedidos.findIndex((p) => p.id === pedidoId && p.deleted_at === null);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${pedidoId}`);
  const order = ctx.pedidos[idx];
  if (order.estado === "cancelado") {
    throw new Error("No se puede otorgar concesión sobre un pedido cancelado.");
  }
  if (order.tipo_venta !== "credito" || !order.con_premio) {
    throw new Error("Solo los pedidos a crédito facturados con opción a premio pueden recibir concesión.");
  }

  const ts = nowIso();
  const updated: Pedido = {
    ...order,
    premio_concesion: true,
    premio_concesion_por: usuarioId,
    premio_concesion_en: ts,
    premio_concesion_motivo: trimmed,
    version: order.version + 1,
    updated_at: ts,
  };
  ctx.pedidos[idx] = updated;

  registrarHistorialInState(
    ctx,
    order.id,
    order.estado,
    order.estado,
    `Concesión discrecional de premio otorgada: ${trimmed}`,
    usuarioId,
  );
  dataCache.invalidate("pedidos");
  return updated;
}

export async function revocarConcesionPremioInState(
  ctx: MockStateContext,
  pedidoId: string,
  usuarioId: string,
  motivo: string,
): Promise<Pedido> {
  const trimmed = motivo.trim();
  if (!trimmed) {
    throw new Error("Debes indicar un motivo para revocar la concesión.");
  }
  const idx = ctx.pedidos.findIndex((p) => p.id === pedidoId && p.deleted_at === null);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${pedidoId}`);
  const order = ctx.pedidos[idx];
  const hasActiveRedemption = ctx.canjesPremios.some(
    (c) => c.pedido_id === pedidoId && c.deleted_at === null && c.anulado_at === null,
  );
  if (hasActiveRedemption) {
    throw new Error("Anula primero el canje de premio activo antes de revocar la concesión.");
  }

  const ts = nowIso();
  const updated: Pedido = {
    ...order,
    premio_concesion: false,
    premio_concesion_por: null,
    premio_concesion_en: null,
    premio_concesion_motivo: null,
    version: order.version + 1,
    updated_at: ts,
  };
  ctx.pedidos[idx] = updated;

  registrarHistorialInState(
    ctx,
    order.id,
    order.estado,
    order.estado,
    `Concesión de premio revocada: ${trimmed}`,
    usuarioId,
  );
  dataCache.invalidate("pedidos");
  return updated;
}

export async function cambiarModalidadPremioPedidoInState(
  ctx: MockStateContext,
  pedidoId: string,
  conPremio: boolean,
  usuarioId: string,
  motivo?: string,
  premioSolicitado?: { id: string; nombre: string } | null,
): Promise<Pedido> {
  const idx = ctx.pedidos.findIndex((p) => p.id === pedidoId && p.deleted_at === null);
  if (idx === -1) throw new Error(`Pedido no encontrado: ${pedidoId}`);
  const order = ctx.pedidos[idx];

  if (order.estado === "cancelado") {
    throw new Error("No se puede cambiar la modalidad de un pedido cancelado.");
  }
  if (order.tipo_venta !== "credito") {
    throw new Error("La modalidad de premio solo aplica a pedidos a crédito.");
  }
  if ((order.saldo_condonado_usd ?? 0) > 0) {
    throw new Error("No se puede cambiar la modalidad de un pedido con saldo condonado.");
  }
  const hasActiveRedemption = ctx.canjesPremios.some(
    (c) => c.pedido_id === pedidoId && c.deleted_at === null && c.anulado_at === null,
  );
  if (hasActiveRedemption) {
    throw new Error("No se puede cambiar la modalidad mientras exista un canje de premio activo.");
  }

  const cfg = getAppConfig();
  const ts = nowIso();

  let newItems: PedidoItem[] | undefined = order.items;
  let newUnitPrice: number;
  let newSubtotal: number;

  if (order.items && order.items.length > 0) {
    newItems = order.items.map((item) => {
      const prod = ctx.productos.find((p) => p.id === item.producto_id);
      const unitPrice = roundUnitPrice(
        conPremio
          ? (prod?.precio_base_credito_premio ?? cfg.precioUnitarioPremio)
          : (prod?.precio_base_credito ?? cfg.precioUnitarioCredito),
      );
      return {
        ...item,
        precio_unitario_usd: unitPrice,
        subtotal_usd: roundCurrency(item.cantidad * unitPrice),
      };
    });
    newSubtotal = roundCurrency(newItems.reduce((sum, it) => sum + it.subtotal_usd, 0));
    newUnitPrice =
      newItems.length === 1
        ? newItems[0].precio_unitario_usd
        : order.cantidad > 0
          ? roundUnitPrice(newSubtotal / order.cantidad)
          : roundUnitPrice(conPremio ? cfg.precioUnitarioPremio : cfg.precioUnitarioCredito);
  } else {
    const prod = ctx.productos.find((p) => p.nombre === order.producto) ?? ctx.productos[0];
    newUnitPrice = roundUnitPrice(
      conPremio
        ? (prod?.precio_base_credito_premio ?? cfg.precioUnitarioPremio)
        : (prod?.precio_base_credito ?? cfg.precioUnitarioCredito),
    );
    newSubtotal = roundCurrency(order.cantidad * newUnitPrice);
  }

  const newDiscount = conPremio ? 0 : order.descuento_usd;
  const newTaxableBase = roundCurrency(Math.max(0, newSubtotal - newDiscount));
  const newLateFee =
    (order.recargo_mora_usd ?? 0) > 0
      ? roundCurrency((newTaxableBase * cfg.recargoMoraPct) / 100)
      : 0;

  const totals = calculateOrderTotals({
    precioUnitario: order.cantidad > 0 ? newSubtotal / order.cantidad : newUnitPrice,
    cantidad: order.cantidad,
    descuento: newDiscount,
    ivaPct: order.iva_pct,
    recargoMora: newLateFee,
  });

  // Preserve debt-adjusting product returns so order balance never ignores prior adjustments
  const devAjusteUsd = roundCurrency(
    ctx.devoluciones
      .filter(
        (d) =>
          d.pedido_id === order.id &&
          d.deleted_at === null &&
          d.ajusta_deuda &&
          (!d.destino_dinero || d.destino_dinero === "ajuste_deuda"),
      )
      .reduce((sum, d) => sum + (d.monto_ajuste_usd ?? 0), 0),
  );
  const adjustedTotal = roundCurrency(Math.max(0, totals.total - devAjusteUsd));

  // Handle overpayment credit to customer wallet (ADR-39) if switching from full ($84) to normal ($60)
  let walletCreditUsd = 0;
  let newPaidUsd = order.monto_pagado_usd;
  if (!conPremio && order.monto_pagado_usd > adjustedTotal) {
    walletCreditUsd = roundCurrency(order.monto_pagado_usd - adjustedTotal);
    newPaidUsd = adjustedTotal;
    const cIdx = ctx.clientes.findIndex((c) => c.id === order.cliente_id);
    if (cIdx !== -1) {
      const cust = ctx.clientes[cIdx];
      ctx.clientes[cIdx] = {
        ...cust,
        saldo_a_favor_usd: roundCurrency((cust.saldo_a_favor_usd ?? 0) + walletCreditUsd),
        version: cust.version + 1,
        updated_at: ts,
      };
      dataCache.invalidate("clientes");
    }
  }

  const updated: Pedido = {
    ...order,
    items: newItems,
    con_premio: conPremio,
    premio_solicitado_id: conPremio
      ? (premioSolicitado?.id ?? order.premio_solicitado_id ?? null)
      : null,
    premio_solicitado_nombre: conPremio
      ? (premioSolicitado?.nombre ?? order.premio_solicitado_nombre ?? null)
      : null,
    premio_concesion: conPremio ? order.premio_concesion : false,
    premio_concesion_por: conPremio ? order.premio_concesion_por : null,
    premio_concesion_en: conPremio ? order.premio_concesion_en : null,
    premio_concesion_motivo: conPremio ? order.premio_concesion_motivo : null,
    precio_unitario_usd: newUnitPrice,
    subtotal_usd: totals.subtotal,
    descuento_usd: newDiscount,
    iva_usd: totals.iva,
    recargo_mora_usd: newLateFee,
    monto_total_usd: adjustedTotal,
    monto_pagado_usd: newPaidUsd,
    version: order.version + 1,
    updated_at: ts,
  };

  // Re-evaluate debt status & open/closed status cleanly
  const newBalance = getPendingBalanceUsd(updated);
  if (newBalance <= 0 && updated.estado === "entregado") {
    updated.deuda_estado = "pagado";
    updated.estado = "cerrado";
  } else if (newBalance > 0 && updated.estado === "cerrado") {
    updated.estado = "entregado";
    updated.deuda_estado = newPaidUsd > 0 ? "pagando" : "pendiente";
  }

  ctx.pedidos[idx] = updated;
  if (walletCreditUsd === 0) {
    recalcularDeudaPedidoInState(ctx, order.id, ts, usuarioId, idx);
  }

  const prizeLabel =
    updated.premio_solicitado_nombre || premioSolicitado?.nombre || "Sin especificar";
  const detail = conPremio
    ? `Premio activado: ${prizeLabel} · Total $${order.monto_total_usd.toFixed(2)} → $${adjustedTotal.toFixed(2)}`
    : `Premio desactivado (crédito normal) · Total $${order.monto_total_usd.toFixed(2)} → $${adjustedTotal.toFixed(2)}${
        walletCreditUsd > 0 ? ` · Excedente $${walletCreditUsd.toFixed(2)} a billetera` : ""
      }`;

  registrarHistorialInState(
    ctx,
    order.id,
    order.estado,
    ctx.pedidos[idx].estado,
    motivo?.trim() ? `${detail}. Motivo: ${motivo.trim()}` : detail,
    usuarioId,
  );

  dataCache.invalidate("pedidos");
  return ctx.pedidos[idx];
}
