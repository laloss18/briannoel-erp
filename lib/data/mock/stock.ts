import { dataCache } from "../cache";
import type {
  CashFlowMovement,
  Devolucion,
  EstadoPedido,
  StockVehiculo,
  VisitaProgramada,
  WarehouseAudit,
} from "@/types";
import { roundCurrency } from "@/types";
import type {
  CreateWarehouseAuditInput,
  DevolucionInput,
  StockMovimientoInput,
} from "../provider";
import {
  type MockStateContext,
  newId,
  nowIso,
  pushStockInState,
  registrarHistorialInState,
  resolveDefaultSupervisorId,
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
  const pedidoIdx = ctx.pedidos.findIndex((p) => p.id === input.pedido_id);
  const pedido = pedidoIdx !== -1 ? ctx.pedidos[pedidoIdx] : null;

  const tipoResolucion =
    input.tipo_resolucion ?? (input.ajusta_deuda ? "dinero" : "mercancia");
  const isMercancia = tipoResolucion === "mercancia";

  const precioUnitario = pedido ? pedido.precio_unitario_usd : 0;
  const montoAjusteUsd = isMercancia
    ? 0
    : input.monto_ajuste_usd > 0
      ? input.monto_ajuste_usd
      : roundCurrency(input.cantidad * precioUnitario);

  const destinoDinero = isMercancia
    ? null
    : (input.destino_dinero ?? (input.ajusta_deuda ? "ajuste_deuda" : "billetera"));

  const devolucion: Devolucion = {
    id: newId(),
    pedido_id: input.pedido_id,
    cliente_id: input.cliente_id,
    registrado_por: input.registrado_por,
    cantidad: input.cantidad,
    motivo: input.motivo,
    tipo_resolucion: tipoResolucion,
    destino_dinero: destinoDinero,
    caja_cuenta_id: input.caja_cuenta_id ?? null,
    notas: input.notas ?? null,
    ajusta_stock: input.ajusta_stock,
    ajusta_deuda: isMercancia ? false : input.ajusta_deuda,
    monto_ajuste_usd: montoAjusteUsd,
    fecha: ts,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.devoluciones.push(devolucion);

  // 1. Manejo contable y de estado del pedido
  if (pedido) {
    let totalUsd = pedido.monto_total_usd;
    const esTotal = input.cantidad >= pedido.cantidad;

    if (destinoDinero === "ajuste_deuda" && montoAjusteUsd > 0) {
      totalUsd = roundCurrency(Math.max(0, pedido.monto_total_usd - montoAjusteUsd));
    }

    const saldo = roundCurrency(
      Math.max(0, totalUsd - pedido.monto_pagado_usd - (pedido.saldo_condonado_usd ?? 0)),
    );
    const nuevoEstado: EstadoPedido =
      esTotal && destinoDinero === "ajuste_deuda"
        ? pedido.estado === "entregado" || pedido.estado === "cerrado"
          ? "cerrado"
          : "cancelado"
        : pedido.estado;

    ctx.pedidos[pedidoIdx] = {
      ...pedido,
      monto_total_usd: totalUsd,
      deuda_estado: saldo <= 0 ? "pagado" : pedido.deuda_estado,
      estado: nuevoEstado,
      incluye_devolucion: true,
      version: pedido.version + 1,
      updated_at: ts,
    };

    const detalleHistorial = isMercancia
      ? `Devolución de ${input.cantidad} unid. resuelta en mercancía (cambio). Motivo: ${input.motivo}`
      : `Devolución de ${input.cantidad} unid. resuelta en dinero ($${montoAjusteUsd} - ${destinoDinero}). Motivo: ${input.motivo}`;

    registrarHistorialInState(
      ctx,
      pedido.id,
      pedido.estado,
      nuevoEstado,
      detalleHistorial + (input.notas ? ` [${input.notas}]` : ""),
      input.registrado_por,
    );
  }

  // 2. Si el dinero va a la billetera del cliente
  if (destinoDinero === "billetera" && montoAjusteUsd > 0) {
    const cIdx = ctx.clientes.findIndex((c) => c.id === input.cliente_id);
    if (cIdx !== -1) {
      const cliente = ctx.clientes[cIdx];
      ctx.clientes[cIdx] = {
        ...cliente,
        saldo_a_favor_usd: roundCurrency((cliente.saldo_a_favor_usd ?? 0) + montoAjusteUsd),
        version: cliente.version + 1,
        updated_at: ts,
      };
      dataCache.invalidate("clientes");
    }
  }

  // 3. Si el dinero se reembolsa de una caja
  if (destinoDinero === "reembolso_caja" && montoAjusteUsd > 0 && input.caja_cuenta_id) {
    const movId = newId();
    const cajaIdx = ctx.cajas.findIndex((c) => c.id === input.caja_cuenta_id);
    const caja = cajaIdx !== -1 ? ctx.cajas[cajaIdx] : null;

    if (caja) {
      const rate = ctx.tasaActual("USD");
      const amountInAccountCurrency =
        caja.moneda === "VES" ? roundCurrency(montoAjusteUsd * rate) : montoAjusteUsd;
      const mov: CashFlowMovement = {
        id: movId,
        caja_cuenta_id: caja.id,
        tipo: "egreso",
        categoria: "reembolso_cliente",
        monto: amountInAccountCurrency,
        moneda: caja.moneda,
        monto_usd: montoAjusteUsd,
        tasa_aplicada: rate,
        referencia: `DEV-${devolucion.id.slice(0, 8)}`,
        estado: "aprobado",
        registrado_por: input.registrado_por,
        aprobado_por: input.registrado_por,
        pedido_id: input.pedido_id,
        fecha: ts,
        notas: `Reembolso por devolución de ${input.cantidad} unid. (${input.motivo})`,
        created_at: ts,
        updated_at: ts,
      };
      ctx.flujoCaja.unshift(mov);
      dataCache.invalidate("flujo_caja");
    }
  }

  // 4. Si ajusta stock, registrar movimiento de stock del vehículo
  if (input.ajusta_stock) {
    pushStockInState(ctx, {
      supervisor_id: pedido?.supervisor_id ?? resolveDefaultSupervisorId(ctx),
      tipo_movimiento: "devolucion",
      cantidad: input.cantidad,
      pedido_id: input.pedido_id,
      notas: isMercancia
        ? `Devolución de mercadería (reposición/cambio - ${input.motivo})`
        : `Devolución de mercadería (${input.motivo})`,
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

export async function listArqueosAlmacenInState(
  ctx: MockStateContext,
  supervisorId?: string,
): Promise<WarehouseAudit[]> {
  const active = ctx.arqueosAlmacen
    .filter((a) => a.deleted_at === null && (!supervisorId || a.supervisor_id === supervisorId))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return active;
}

export async function createArqueoAlmacenInState(
  ctx: MockStateContext,
  input: CreateWarehouseAuditInput,
): Promise<WarehouseAudit> {
  const ts = nowIso();
  const record: WarehouseAudit = {
    id: newId(),
    supervisor_id: input.supervisor_id,
    fecha_inicio: input.fecha_inicio,
    fecha_fin: input.fecha_fin,
    referencia_externa: input.referencia_externa?.trim() || null,
    stock_inicial_sistema: input.stock_inicial_sistema,
    cargas_sistema: input.cargas_sistema,
    entregas_sistema: input.entregas_sistema,
    devoluciones_sistema: input.devoluciones_sistema,
    transferencias_neto_sistema: input.transferencias_neto_sistema,
    descargas_sistema: input.descargas_sistema,
    regalos_sistema: input.regalos_sistema ?? 0,
    ajustes_neto_sistema: input.ajustes_neto_sistema,
    stock_teorico_final: input.stock_teorico_final,
    unidades_despachadas_almacen: input.unidades_despachadas_almacen,
    unidades_fisicas_cierre: input.unidades_fisicas_cierre,
    unidades_deterioradas: Math.max(0, input.unidades_deterioradas),
    diferencia_carga: input.diferencia_carga,
    diferencia_cierre: input.diferencia_cierre,
    premios_detalle: input.premios_detalle,
    estado: input.estado,
    motivo_diferencia: input.motivo_diferencia,
    notas: input.notas?.trim() || null,
    registrado_por: input.registrado_por,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.arqueosAlmacen.push(record);
  dataCache.invalidate("arqueos_almacen");
  return record;
}

export async function deleteArqueoAlmacenInState(
  ctx: MockStateContext,
  id: string,
): Promise<void> {
  const idx = ctx.arqueosAlmacen.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error(`Arqueo no encontrado: ${id}`);
  ctx.arqueosAlmacen[idx] = {
    ...ctx.arqueosAlmacen[idx],
    deleted_at: nowIso(),
    version: ctx.arqueosAlmacen[idx].version + 1,
    updated_at: nowIso(),
  };
  dataCache.invalidate("arqueos_almacen");
}
