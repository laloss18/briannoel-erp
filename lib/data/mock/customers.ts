import { dataCache } from "../cache";
import type { CedulaTipo, Cliente } from "@/types";
import { getPendingBalanceUsd } from "@/types";
import type { ClienteInput } from "../provider";
import { type MockStateContext, newId, nowIso } from "./state";

export async function listClientesInState(ctx: MockStateContext): Promise<Cliente[]> {
  return dataCache.fetchOr("clientes", async () =>
    ctx.clientes.filter((c) => c.deleted_at === null),
  );
}

export async function getClienteInState(ctx: MockStateContext, id: string): Promise<Cliente | null> {
  return ctx.clientes.find((c) => c.id === id) ?? null;
}

export async function findClienteByDocumentoInState(
  ctx: MockStateContext,
  cedulaTipo: CedulaTipo,
  cedulaNumero: string,
): Promise<Cliente | null> {
  return (
    ctx.clientes.find(
      (c) => c.cedula_tipo === cedulaTipo && c.cedula_numero === cedulaNumero,
    ) ?? null
  );
}

export async function createClienteInState(
  ctx: MockStateContext,
  input: ClienteInput,
): Promise<Cliente> {
  const ts = nowIso();
  const cliente: Cliente = {
    id: newId(),
    user_id: input.user_id,
    nombre: input.nombre,
    telefono: input.telefono,
    cedula_tipo: input.cedula_tipo,
    cedula_numero: input.cedula_numero,
    direccion: input.direccion,
    latitud: input.latitud,
    longitud: input.longitud,
    ubicacion_fuente: input.ubicacion_fuente,
    zona_id: input.zona_id,
    limite_credito: input.limite_credito,
    score_crediticio: input.score_crediticio,
    consentimiento: input.consentimiento,
    activo: true,
    foto_fachada: input.foto_fachada,
    foto_cliente: input.foto_cliente,
    foto_identidad: input.foto_identidad,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.clientes.push(cliente);
  dataCache.invalidate("clientes");
  return cliente;
}

export async function updateClienteInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<Cliente>,
): Promise<Cliente> {
  const idx = ctx.clientes.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error(`Cliente no encontrado: ${id}`);
  ctx.clientes[idx] = {
    ...ctx.clientes[idx],
    ...patch,
    version: ctx.clientes[idx].version + 1,
    updated_at: nowIso(),
  };
  dataCache.invalidate("clientes");
  return ctx.clientes[idx];
}

export async function deleteClienteInState(ctx: MockStateContext, id: string): Promise<void> {
  const idx = ctx.clientes.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error(`Cliente no encontrado: ${id}`);
  const conSaldo = ctx.pedidos.some(
    (p) => p.cliente_id === id && p.deleted_at === null && getPendingBalanceUsd(p) > 0,
  );
  if (conSaldo) {
    throw new Error("No puedes eliminar un cliente con pedidos con saldo pendiente.");
  }
  const ts = nowIso();
  ctx.clientes[idx] = {
    ...ctx.clientes[idx],
    deleted_at: ts,
    version: ctx.clientes[idx].version + 1,
    updated_at: ts,
  };
  dataCache.invalidate("clientes");
}
