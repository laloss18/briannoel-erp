import { dataCache } from "../cache";
import { isCustomerActive, summarizeCustomer } from "@/lib/domain/customers";
import type { CedulaTipo, Cliente } from "@/types";
import { getPendingBalanceUsd } from "@/types";
import type { ClienteInput } from "../provider";
import { type MockStateContext, newId, nowIso } from "./state";

export function recalcularActividadClienteInState(
  ctx: MockStateContext,
  clienteId: string,
  reactivar = false,
): void {
  const idx = ctx.clientes.findIndex((c) => c.id === clienteId && c.deleted_at === null);
  if (idx === -1) return;
  const actual = ctx.clientes[idx];
  const candidate = reactivar ? { ...actual, activo: true } : actual;
  const summary = summarizeCustomer(clienteId, ctx.pedidos);
  const nextActive = isCustomerActive(candidate, summary);
  if (actual.activo !== nextActive) {
    ctx.clientes[idx] = {
      ...actual,
      activo: nextActive,
      version: actual.version + 1,
      updated_at: nowIso(),
    };
    dataCache.invalidate("clientes");
  }
}

export async function listClientesInState(ctx: MockStateContext): Promise<Cliente[]> {
  return dataCache.fetchOr("clientes", async () => {
    for (const c of ctx.clientes) {
      if (c.deleted_at === null && c.activo) {
        recalcularActividadClienteInState(ctx, c.id);
      }
    }
    return ctx.clientes.filter((c) => c.deleted_at === null);
  });
}

export async function getClienteInState(ctx: MockStateContext, id: string): Promise<Cliente | null> {
  recalcularActividadClienteInState(ctx, id);
  return ctx.clientes.find((c) => c.id === id) ?? null;
}

function normalizeDocumentNumber(raw: string): string {
  return raw.trim().replace(/\D/g, "");
}

export async function findClienteByDocumentoInState(
  ctx: MockStateContext,
  cedulaTipo: CedulaTipo,
  cedulaNumero: string,
): Promise<Cliente | null> {
  const normalized = normalizeDocumentNumber(cedulaNumero);
  if (!normalized) return null;
  return (
    ctx.clientes.find(
      (c) =>
        c.deleted_at === null &&
        c.cedula_tipo === cedulaTipo &&
        normalizeDocumentNumber(c.cedula_numero) === normalized,
    ) ?? null
  );
}

export async function createClienteInState(
  ctx: MockStateContext,
  input: ClienteInput,
): Promise<Cliente> {
  const normalizedDoc = normalizeDocumentNumber(input.cedula_numero);
  if (normalizedDoc) {
    const duplicate = ctx.clientes.find(
      (c) =>
        c.deleted_at === null &&
        c.cedula_tipo === input.cedula_tipo &&
        normalizeDocumentNumber(c.cedula_numero) === normalizedDoc,
    );
    if (duplicate) {
      throw new Error(
        `Ya existe un cliente registrado con el documento ${input.cedula_tipo}-${normalizedDoc} (${duplicate.nombre}).`,
      );
    }
  }
  const ts = nowIso();
  const cliente: Cliente = {
    id: newId(),
    user_id: input.user_id,
    nombre: input.nombre,
    telefono: input.telefono,
    cedula_tipo: input.cedula_tipo,
    cedula_numero: normalizedDoc || input.cedula_numero.trim(),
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
    concesion_premio_habitual: input.concesion_premio_habitual ?? false,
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
  const current = ctx.clientes[idx];
  const nextTipo = patch.cedula_tipo ?? current.cedula_tipo;
  const nextNumeroRaw = patch.cedula_numero ?? current.cedula_numero;
  const normalizedDoc = normalizeDocumentNumber(nextNumeroRaw);
  if (normalizedDoc) {
    const duplicate = ctx.clientes.find(
      (c) =>
        c.id !== id &&
        c.deleted_at === null &&
        c.cedula_tipo === nextTipo &&
        normalizeDocumentNumber(c.cedula_numero) === normalizedDoc,
    );
    if (duplicate) {
      throw new Error(
        `Ya existe un cliente registrado con el documento ${nextTipo}-${normalizedDoc} (${duplicate.nombre}).`,
      );
    }
  }
  ctx.clientes[idx] = {
    ...current,
    ...patch,
    ...(patch.cedula_numero !== undefined ? { cedula_numero: normalizedDoc || patch.cedula_numero.trim() } : {}),
    version: current.version + 1,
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
