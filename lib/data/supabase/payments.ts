import type { Cobro } from "@/types";
import {
  createCobroInState,
  deleteCobroInState,
  listCobrosInState,
  updateCobroInState,
  verificarCobroInState,
  verificarCobrosLoteInState,
} from "../mock/payments";
import { putSynced } from "../offline/db";
import type { CobroEditInput, CobroInput } from "../provider";
import type { SupabaseProviderHost } from "./types";

type VersionedPayment = Cobro & { version?: number };

export async function listPaymentsOp(
  host: SupabaseProviderHost,
  pedidoId?: string,
): Promise<Cobro[]> {
  await host.ensureInitialized();
  return listCobrosInState(host, pedidoId);
}

export async function createPaymentOp(
  host: SupabaseProviderHost,
  input: CobroInput,
): Promise<Cobro> {
  await host.ensureInitialized();
  const payment = await createCobroInState(host, input);
  await host.persistAndEnqueue("cobro", "create", payment, input, 1);

  // Server trigger (`fn_cobros_recalc_pedido`) updates order & customer wallet authoritatively;
  // update local IndexedDB `synced` optimistically without enqueuing redundant mutations.
  if (payment.pedido_id) {
    const order = host.pedidos.find((p) => p.id === payment.pedido_id);
    if (order) await putSynced("pedido", order.id, order, order.version).catch(() => {});
  }
  const customer = host.clientes.find((c) => c.id === payment.cliente_id);
  if (customer) {
    await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
  }

  return payment;
}

export async function updatePaymentOp(
  host: SupabaseProviderHost,
  id: string,
  input: CobroEditInput,
): Promise<Cobro> {
  await host.ensureInitialized();
  const prevVersion =
    (host.cobros.find((c) => c.id === id) as VersionedPayment | undefined)?.version ?? 1;
  const payment = await updateCobroInState(host, id, input);
  await host.persistAndEnqueue("cobro", "update", payment, input, prevVersion);

  if (payment.pedido_id) {
    const order = host.pedidos.find((p) => p.id === payment.pedido_id);
    if (order) await putSynced("pedido", order.id, order, order.version).catch(() => {});
  }
  const customer = host.clientes.find((c) => c.id === payment.cliente_id);
  if (customer) {
    await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
  }

  return payment;
}

export async function verifyPaymentOp(
  host: SupabaseProviderHost,
  id: string,
  verificado: boolean,
  userId: string,
): Promise<Cobro> {
  await host.ensureInitialized();
  const prevVersion =
    (host.cobros.find((c) => c.id === id) as VersionedPayment | undefined)?.version ?? 1;
  const payment = await verificarCobroInState(host, id, verificado, userId);
  await host.persistAndEnqueue(
    "cobro",
    "update",
    payment,
    { verificado, verificado_por: payment.verificado_por, verificado_at: payment.verificado_at },
    prevVersion,
  );
  return payment;
}

export async function verifyPaymentsBatchOp(
  host: SupabaseProviderHost,
  ids: string[],
  verificado: boolean,
  userId: string,
): Promise<number> {
  await host.ensureInitialized();
  const prevVersions = new Map<string, number>();
  for (const id of ids) {
    const prev = host.cobros.find((c) => c.id === id) as VersionedPayment | undefined;
    prevVersions.set(id, prev?.version ?? 1);
  }

  const count = await verificarCobrosLoteInState(host, ids, verificado, userId);
  if (count > 0) {
    const idsSet = new Set(ids);
    for (const payment of host.cobros) {
      if (idsSet.has(payment.id)) {
        await host.persistAndEnqueue(
          "cobro",
          "update",
          payment,
          {
            verificado: payment.verificado,
            verificado_por: payment.verificado_por,
            verificado_at: payment.verificado_at,
          },
          prevVersions.get(payment.id) ?? 1,
        );
      }
    }
  }
  return count;
}

export async function deletePaymentOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const existing = host.cobros.find((c) => c.id === id) as VersionedPayment | undefined;
  const prevVersion = existing?.version ?? 1;
  const pedidoId = existing?.pedido_id;
  const clienteId = existing?.cliente_id;

  await deleteCobroInState(host, id);

  const deletedPayment = host.cobros.find((c) => c.id === id);
  if (deletedPayment) {
    await host.persistAndEnqueue("cobro", "delete", deletedPayment, { id }, prevVersion);
  }
  if (pedidoId) {
    const order = host.pedidos.find((p) => p.id === pedidoId);
    if (order) await putSynced("pedido", order.id, order, order.version).catch(() => {});
  }
  if (clienteId) {
    const customer = host.clientes.find((c) => c.id === clienteId);
    if (customer) {
      await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
    }
  }
}
