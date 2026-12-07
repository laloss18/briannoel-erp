import { dataCache } from "../cache";
import type { Cobro } from "@/types";
import { convertPaymentToUsd, getPendingBalanceUsd, roundCurrency } from "@/types";
import type { CobroEditInput, CobroInput } from "../provider";
import { actualizarPedidosInState, recalcularDeudaPedidoInState } from "./orders";
import { type MockStateContext, newId, nowIso } from "./state";

export async function listCobrosInState(
  ctx: MockStateContext,
  pedidoId?: string,
): Promise<Cobro[]> {
  const key = pedidoId ? `cobros:${pedidoId}` : "cobros";
  return dataCache.fetchOr(key, async () => {
    const vivos = ctx.cobros.filter((c) => c.deleted_at === null);
    return pedidoId ? vivos.filter((c) => c.pedido_id === pedidoId) : vivos;
  });
}

export async function createCobroInState(
  ctx: MockStateContext,
  input: CobroInput,
): Promise<Cobro> {
  const ts = nowIso();
  const divisaCobro = input.moneda === "EUR" ? "EUR" : "USD";
  const tasa = input.tasa_bcv > 0 ? input.tasa_bcv : ctx.tasaActual(divisaCobro);
  const tasaUsdRef = ctx.tasaActual("USD");
  const quien = ctx.profiles.find((p) => p.id === input.registrado_por);
  const cobradorId =
    input.cobrador_id ?? (quien?.role === "cobrador" ? input.registrado_por : null);
  const supervisorId =
    input.supervisor_id ??
    (cobradorId || quien?.role !== "supervisor" ? null : input.registrado_por);
  const numeroRecibo =
    input.numero_recibo || `REC-${String(ctx.cobros.length + 1).padStart(5, "0")}`;
  const montoUsdCobro = convertPaymentToUsd(input.monto, input.moneda, tasa, tasaUsdRef);
  const pedIdx = ctx.pedidos.findIndex((p) => p.id === input.pedido_id);
  if (pedIdx !== -1) {
    const ped = ctx.pedidos[pedIdx];
    const saldoAntes = getPendingBalanceUsd(ped);
    if (montoUsdCobro > saldoAntes) {
      const excedente = roundCurrency(montoUsdCobro - saldoAntes);
      const cliIdx = ctx.clientes.findIndex((c) => c.id === input.cliente_id);
      if (cliIdx !== -1) {
        ctx.clientes[cliIdx] = {
          ...ctx.clientes[cliIdx],
          saldo_a_favor_usd: roundCurrency(
            (ctx.clientes[cliIdx].saldo_a_favor_usd ?? 0) + excedente,
          ),
        };
        dataCache.invalidate("clientes");
      }
    }
  }
  if (input.metodo_pago === "saldo_a_favor") {
    const cliIdx = ctx.clientes.findIndex((c) => c.id === input.cliente_id);
    if (cliIdx !== -1) {
      const saldoBilletera = ctx.clientes[cliIdx].saldo_a_favor_usd ?? 0;
      ctx.clientes[cliIdx] = {
        ...ctx.clientes[cliIdx],
        saldo_a_favor_usd: roundCurrency(Math.max(0, saldoBilletera - montoUsdCobro)),
      };
      dataCache.invalidate("clientes");
    }
  }

  const cobro: Cobro = {
    id: newId(),
    pedido_id: input.pedido_id,
    cliente_id: input.cliente_id,
    registrado_por: input.registrado_por,
    supervisor_id: supervisorId,
    cobrador_id: cobradorId,
    monto: input.monto,
    moneda: input.moneda,
    tasa_aplicada: tasa,
    monto_usd: montoUsdCobro,
    metodo_pago: input.metodo_pago,
    numero_recibo: numeroRecibo,
    numero_transaccion: input.numero_transaccion ?? null,
    banco_emisor: input.banco_emisor ?? null,
    fecha_cobro: input.fecha_cobro ?? ts,
    verificado: false,
    verificado_por: null,
    verificado_at: null,
    editado_por: null,
    editado_en: null,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.cobros.push(cobro);

  actualizarPedidosInState(ctx);
  recalcularDeudaPedidoInState(ctx, input.pedido_id, ts, input.registrado_por);
  dataCache.invalidate("cobros");
  dataCache.invalidate("pedidos");
  return cobro;
}

export async function updateCobroInState(
  ctx: MockStateContext,
  id: string,
  input: CobroEditInput,
): Promise<Cobro> {
  const idx = ctx.cobros.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error(`Cobro no encontrado: ${id}`);
  const ts = nowIso();
  const anterior = ctx.cobros[idx];
  const tasa = input.tasa_bcv > 0 ? input.tasa_bcv : anterior.tasa_aplicada;
  const tasaUsdRef = ctx.tasaActual("USD");
  const newMontoUsd = convertPaymentToUsd(input.monto, input.moneda, tasa, tasaUsdRef);

  // Reconcile customer wallet (overpayment delta + saldo_a_favor spend delta), matching Postgres trigger
  const ped = ctx.pedidos.find((p) => p.id === anterior.pedido_id);
  const cliIdx = ctx.clientes.findIndex((c) => c.id === anterior.cliente_id);
  if (ped && cliIdx !== -1) {
    const netObligation = Math.max(0, ped.monto_total_usd - (ped.saldo_condonado_usd ?? 0));
    const otherPaid = ctx.cobros
      .filter((c) => c.pedido_id === ped.id && c.deleted_at === null && c.id !== anterior.id)
      .reduce((sum, c) => sum + c.monto_usd, 0);
    const paidBefore = roundCurrency(otherPaid + anterior.monto_usd);
    const paidAfter = roundCurrency(otherPaid + newMontoUsd);
    const overpayBefore = Math.max(0, roundCurrency(paidBefore - netObligation));
    const overpayAfter = Math.max(0, roundCurrency(paidAfter - netObligation));
    const spendBefore = anterior.metodo_pago === "saldo_a_favor" ? anterior.monto_usd : 0;
    const spendAfter = input.metodo_pago === "saldo_a_favor" ? newMontoUsd : 0;
    const walletDelta = roundCurrency((overpayAfter - overpayBefore) - (spendAfter - spendBefore));

    if (walletDelta !== 0) {
      const currentWallet = ctx.clientes[cliIdx].saldo_a_favor_usd ?? 0;
      ctx.clientes[cliIdx] = {
        ...ctx.clientes[cliIdx],
        saldo_a_favor_usd: roundCurrency(Math.max(0, currentWallet + walletDelta)),
        version: ctx.clientes[cliIdx].version + 1,
        updated_at: ts,
      };
      dataCache.invalidate("clientes");
    }
  }

  const actualizado: Cobro = {
    ...anterior,
    monto: input.monto,
    moneda: input.moneda,
    metodo_pago: input.metodo_pago,
    numero_transaccion: input.numero_transaccion ?? null,
    banco_emisor: input.banco_emisor ?? null,
    fecha_cobro: input.fecha_cobro ?? anterior.fecha_cobro,
    tasa_aplicada: tasa,
    monto_usd: newMontoUsd,
    verificado: false,
    verificado_por: null,
    verificado_at: null,
    editado_por: input.editado_por,
    editado_en: ts,
    updated_at: ts,
  };
  ctx.cobros[idx] = actualizado;
  actualizarPedidosInState(ctx);
  recalcularDeudaPedidoInState(ctx, actualizado.pedido_id, ts, input.editado_por);
  dataCache.invalidate("cobros");
  dataCache.invalidate("pedidos");
  return actualizado;
}

export async function verificarCobroInState(
  ctx: MockStateContext,
  id: string,
  verificado: boolean,
  userId: string,
): Promise<Cobro> {
  const idx = ctx.cobros.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error(`Cobro no encontrado: ${id}`);
  const ts = nowIso();
  ctx.cobros[idx] = {
    ...ctx.cobros[idx],
    verificado,
    verificado_por: verificado ? userId : null,
    verificado_at: verificado ? ts : null,
    updated_at: ts,
  };
  dataCache.invalidate("cobros");
  return ctx.cobros[idx];
}

export async function verificarCobrosLoteInState(
  ctx: MockStateContext,
  ids: string[],
  verificado: boolean,
  userId: string,
): Promise<number> {
  if (!ids || ids.length === 0) return 0;
  const idsSet = new Set(ids);
  const ts = nowIso();
  let actualizados = 0;

  for (let i = 0; i < ctx.cobros.length; i++) {
    const c = ctx.cobros[i];
    if (idsSet.has(c.id) && c.deleted_at === null) {
      ctx.cobros[i] = {
        ...c,
        verificado,
        verificado_por: verificado ? userId : null,
        verificado_at: verificado ? ts : null,
        updated_at: ts,
      };
      actualizados++;
    }
  }

  if (actualizados > 0) {
    dataCache.invalidate("cobros");
  }
  return actualizados;
}

export async function deleteCobroInState(ctx: MockStateContext, id: string): Promise<void> {
  const idx = ctx.cobros.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error(`Cobro no encontrado: ${id}`);
  const ts = nowIso();
  const cobro = ctx.cobros[idx];

  const ped = ctx.pedidos.find((p) => p.id === cobro.pedido_id);
  const cliIdx = ctx.clientes.findIndex((c) => c.id === cobro.cliente_id);

  const otherPaid = ctx.cobros
    .filter((c) => c.pedido_id === cobro.pedido_id && c.deleted_at === null && c.id !== cobro.id)
    .reduce((sum, c) => sum + c.monto_usd, 0);

  ctx.cobros[idx] = { ...cobro, deleted_at: ts, updated_at: ts };

  if (cliIdx !== -1) {
    let walletDelta = 0;
    if (ped) {
      const netObligation = Math.max(0, ped.monto_total_usd - (ped.saldo_condonado_usd ?? 0));
      const paidBefore = roundCurrency(otherPaid + cobro.monto_usd);
      const paidAfter = roundCurrency(otherPaid);
      const overpayBefore = Math.max(0, roundCurrency(paidBefore - netObligation));
      const overpayAfter = Math.max(0, roundCurrency(paidAfter - netObligation));
      walletDelta += overpayAfter - overpayBefore;
    }
    if (cobro.metodo_pago === "saldo_a_favor") {
      walletDelta += cobro.monto_usd;
    }
    walletDelta = roundCurrency(walletDelta);

    if (walletDelta !== 0) {
      const saldoBilletera = ctx.clientes[cliIdx].saldo_a_favor_usd ?? 0;
      ctx.clientes[cliIdx] = {
        ...ctx.clientes[cliIdx],
        saldo_a_favor_usd: roundCurrency(Math.max(0, saldoBilletera + walletDelta)),
        version: ctx.clientes[cliIdx].version + 1,
        updated_at: ts,
      };
      dataCache.invalidate("clientes");
    }
  }

  actualizarPedidosInState(ctx);
  recalcularDeudaPedidoInState(ctx, cobro.pedido_id, ts, cobro.registrado_por);
  dataCache.invalidate("cobros");
  dataCache.invalidate("pedidos");
}
