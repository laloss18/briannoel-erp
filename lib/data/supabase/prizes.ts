import type { Pedido, Prize, PrizeRedemption, PrizeStockMovement } from "@/types";
import {
  anularCanjePremioInState,
  cambiarModalidadPremioPedidoInState,
  canjearPremioPedidoInState,
  createPremioInState,
  deletePremioInState,
  listCanjesPremiosInState,
  listMovimientosPremiosInState,
  listPremiosInState,
  otorgarConcesionPremioInState,
  registrarMovimientoPremioInState,
  revocarConcesionPremioInState,
  updatePremioInState,
} from "../mock/prizes";
import { putSynced } from "../offline/db";
import type {
  CreatePrizeInput,
  PrizeStockMovementInput,
  RedeemPrizeInput,
  UpdatePrizeInput,
} from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function listPrizesOp(host: SupabaseProviderHost): Promise<Prize[]> {
  await host.ensureInitialized();
  return listPremiosInState(host);
}

export async function createPrizeOp(
  host: SupabaseProviderHost,
  input: CreatePrizeInput,
): Promise<Prize> {
  await host.ensureInitialized();
  const prevMovCount = host.movimientosPremios.length;
  const prize = await createPremioInState(host, input);
  await host.persistAndEnqueue("premio", "create", prize, prize);
  if (host.movimientosPremios.length > prevMovCount) {
    const mov = host.movimientosPremios[host.movimientosPremios.length - 1];
    await host.persistAndEnqueue("premio_stock", "create", mov, mov);
  }
  return prize;
}

export async function updatePrizeOp(
  host: SupabaseProviderHost,
  id: string,
  patch: UpdatePrizeInput,
): Promise<Prize> {
  await host.ensureInitialized();
  const updated = await updatePremioInState(host, id, patch);
  await host.persistAndEnqueue("premio", "update", updated, updated);
  return updated;
}

export async function deletePrizeOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  await deletePremioInState(host, id);
  const deleted = host.premios.find((p) => p.id === id);
  if (deleted) {
    await host.persistAndEnqueue("premio", "delete", deleted, deleted);
  }
}

export async function listPrizeMovementsOp(
  host: SupabaseProviderHost,
  premioId?: string,
): Promise<PrizeStockMovement[]> {
  await host.ensureInitialized();
  return listMovimientosPremiosInState(host, premioId);
}

export async function registerPrizeMovementOp(
  host: SupabaseProviderHost,
  input: PrizeStockMovementInput,
): Promise<PrizeStockMovement> {
  await host.ensureInitialized();
  const mov = await registrarMovimientoPremioInState(host, input);
  const prize = host.premios.find((p) => p.id === input.premio_id);
  if (prize) {
    await host.persistAndEnqueue("premio", "update", prize, prize);
  }
  await host.persistAndEnqueue("premio_stock", "create", mov, mov);
  return mov;
}

export async function listPrizeRedemptionsOp(
  host: SupabaseProviderHost,
  pedidoId?: string,
): Promise<PrizeRedemption[]> {
  await host.ensureInitialized();
  return listCanjesPremiosInState(host, pedidoId);
}

export async function redeemOrderPrizeOp(
  host: SupabaseProviderHost,
  input: RedeemPrizeInput,
): Promise<PrizeRedemption> {
  await host.ensureInitialized();
  const prevMovCount = host.movimientosPremios.length;
  const prevHistCount = host.historial.length;
  const redemption = await canjearPremioPedidoInState(host, input);

  // Server trigger handles atomic stock deduction & movement insert; keep local IndexedDB warm.
  const prize = host.premios.find((p) => p.id === redemption.premio_id);
  if (prize) {
    await putSynced("premio", prize.id, prize, prize.version);
  }
  if (host.movimientosPremios.length > prevMovCount) {
    const mov = host.movimientosPremios[host.movimientosPremios.length - 1];
    await putSynced("premio_stock", mov.id, mov, mov.version);
  }
  await host.persistAndEnqueue("canje_premio", "create", redemption, redemption);
  if (host.historial.length > prevHistCount) {
    const hist = host.historial[host.historial.length - 1];
    await host.persistAndEnqueue("pedido_historial", "create", hist, hist);
  }
  return redemption;
}

export async function revokePrizeRedemptionOp(
  host: SupabaseProviderHost,
  canjeId: string,
  anuladoPor: string,
  motivo: string,
): Promise<PrizeRedemption> {
  await host.ensureInitialized();
  const prevMovCount = host.movimientosPremios.length;
  const prevHistCount = host.historial.length;
  const updated = await anularCanjePremioInState(host, canjeId, anuladoPor, motivo);
  const prize = host.premios.find((p) => p.id === updated.premio_id);
  if (prize) {
    await putSynced("premio", prize.id, prize, prize.version);
  }
  if (host.movimientosPremios.length > prevMovCount) {
    const mov = host.movimientosPremios[host.movimientosPremios.length - 1];
    await putSynced("premio_stock", mov.id, mov, mov.version);
  }
  await host.persistAndEnqueue("canje_premio", "update", updated, updated);
  if (host.historial.length > prevHistCount) {
    const hist = host.historial[host.historial.length - 1];
    await host.persistAndEnqueue("pedido_historial", "create", hist, hist);
  }
  return updated;
}

export async function grantPrizeConcessionOp(
  host: SupabaseProviderHost,
  pedidoId: string,
  usuarioId: string,
  motivo: string,
): Promise<Pedido> {
  await host.ensureInitialized();
  const prevVersion = host.pedidos.find((p) => p.id === pedidoId)?.version ?? 1;
  const prevHistCount = host.historial.length;
  const updated = await otorgarConcesionPremioInState(host, pedidoId, usuarioId, motivo);
  await host.persistAndEnqueue("pedido", "update", updated, updated, prevVersion);
  if (host.historial.length > prevHistCount) {
    const hist = host.historial[host.historial.length - 1];
    await host.persistAndEnqueue("pedido_historial", "create", hist, hist, 1);
  }
  return updated;
}

export async function revokePrizeConcessionOp(
  host: SupabaseProviderHost,
  pedidoId: string,
  usuarioId: string,
  motivo: string,
): Promise<Pedido> {
  await host.ensureInitialized();
  const prevVersion = host.pedidos.find((p) => p.id === pedidoId)?.version ?? 1;
  const prevHistCount = host.historial.length;
  const updated = await revocarConcesionPremioInState(host, pedidoId, usuarioId, motivo);
  await host.persistAndEnqueue("pedido", "update", updated, updated, prevVersion);
  if (host.historial.length > prevHistCount) {
    const hist = host.historial[host.historial.length - 1];
    await host.persistAndEnqueue("pedido_historial", "create", hist, hist, 1);
  }
  return updated;
}

export async function toggleOrderPrizeModeOp(
  host: SupabaseProviderHost,
  pedidoId: string,
  conPremio: boolean,
  usuarioId: string,
  motivo?: string,
  premioSolicitado?: { id: string; nombre: string } | null,
): Promise<Pedido> {
  await host.ensureInitialized();
  const existingOrder = host.pedidos.find((p) => p.id === pedidoId);
  const prevVersion = existingOrder?.version ?? 1;
  const existingCust = existingOrder
    ? host.clientes.find((c) => c.id === existingOrder.cliente_id)
    : undefined;
  const prevCustVersion = existingCust?.version ?? 1;
  const prevCustBalance = existingCust?.saldo_a_favor_usd ?? 0;
  const prevHistCount = host.historial.length;

  const updated = await cambiarModalidadPremioPedidoInState(
    host,
    pedidoId,
    conPremio,
    usuarioId,
    motivo,
    premioSolicitado,
  );
  await host.persistAndEnqueue("pedido", "update", updated, updated, prevVersion);
  // Keep local IndexedDB pedido_detalle warm; Postgres fn_pedidos_server_totals()
  // atomically updates public.pedido_detalles in the same transaction without bumping pedido.version twice.
  if (updated.items) {
    for (const item of updated.items) {
      await putSynced("pedido_detalle", item.id, item, 1);
    }
  }
  const cust = host.clientes.find((c) => c.id === updated.cliente_id);
  if (cust && (cust.saldo_a_favor_usd ?? 0) !== prevCustBalance) {
    await host.persistAndEnqueue("cliente", "update", cust, cust, prevCustVersion);
  }
  if (host.historial.length > prevHistCount) {
    const hist = host.historial[host.historial.length - 1];
    await host.persistAndEnqueue("pedido_historial", "create", hist, hist, 1);
  }
  return updated;
}
