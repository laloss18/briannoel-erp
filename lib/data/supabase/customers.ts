import type { CedulaTipo, Cliente, VisitaProgramada } from "@/types";
import {
  createClienteInState,
  deleteClienteInState,
  findClienteByDocumentoInState,
  getClienteInState,
  listClientesInState,
  updateClienteInState,
} from "../mock/customers";
import { createVisitaInState, listVisitasInState } from "../mock/stock";
import type { ClienteInput } from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function listCustomersOp(host: SupabaseProviderHost): Promise<Cliente[]> {
  await host.ensureInitialized();
  return listClientesInState(host);
}

export async function getCustomerOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<Cliente | null> {
  await host.ensureInitialized();
  return getClienteInState(host, id);
}

export async function findCustomerByDocumentOp(
  host: SupabaseProviderHost,
  cedulaTipo: CedulaTipo,
  cedulaNumero: string,
): Promise<Cliente | null> {
  await host.ensureInitialized();
  return findClienteByDocumentoInState(host, cedulaTipo, cedulaNumero);
}

export async function createCustomerOp(
  host: SupabaseProviderHost,
  input: ClienteInput,
): Promise<Cliente> {
  await host.ensureInitialized();
  const customer = await createClienteInState(host, input);
  await host.persistAndEnqueue("cliente", "create", customer, input, 1);
  return customer;
}

export async function updateCustomerOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<Cliente>,
): Promise<Cliente> {
  await host.ensureInitialized();
  const prevVersion = host.clientes.find((c) => c.id === id)?.version ?? 1;
  const customer = await updateClienteInState(host, id, patch);
  await host.persistAndEnqueue("cliente", "update", customer, patch, prevVersion);
  return customer;
}

export async function deleteCustomerOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const prevVersion = host.clientes.find((c) => c.id === id)?.version ?? 1;
  await deleteClienteInState(host, id);
  const customer = host.clientes.find((c) => c.id === id);
  if (customer) {
    await host.persistAndEnqueue(
      "cliente",
      "delete",
      customer,
      { deleted_at: customer.deleted_at },
      prevVersion,
    );
  }
}

export async function listVisitsOp(host: SupabaseProviderHost): Promise<VisitaProgramada[]> {
  await host.ensureInitialized();
  return listVisitasInState(host);
}

export async function createVisitOp(
  host: SupabaseProviderHost,
  input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
): Promise<VisitaProgramada> {
  await host.ensureInitialized();
  const visit = await createVisitaInState(host, input);
  await host.persistAndEnqueue("visita", "create", visit, input, 1);
  return visit;
}
