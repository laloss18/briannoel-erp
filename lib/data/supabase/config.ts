import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  Configuracion,
  Estado,
  Municipio,
  Producto,
  Profile,
  ProfileCompensationConfig,
  Role,
  TasaCambio,
  Zona,
} from "@/types";
import { dataCache } from "../cache";
import {
  createProductoInState,
  createZonaInState,
  deleteProductoInState,
  deleteZonaInState,
  getPerfilInState,
  getProductoInState,
  listProductosInState,
  listProfilesInState,
  listZonasInState,
  updatePerfilInState,
  updateProductoInState,
  updateZonaInState,
} from "../mock/config";
import { updateProfileCompensationInState } from "../mock/payroll";
import { putSynced } from "../offline/db";
import type { CreateUsuarioInput } from "../provider";
import type { SupabaseProviderHost } from "./types";

export async function getProfileOp(
  host: SupabaseProviderHost,
  userId: string,
): Promise<Profile | null> {
  await host.ensureInitialized();
  return getPerfilInState(host, userId);
}

export async function listProfilesOp(
  host: SupabaseProviderHost,
  role?: Role,
): Promise<Profile[]> {
  await host.ensureInitialized();
  return listProfilesInState(host, role);
}

export async function updateProfileOp(
  host: SupabaseProviderHost,
  userId: string,
  patch: Partial<Pick<Profile, "name" | "phone" | "email">>,
): Promise<Profile> {
  await host.ensureInitialized();
  const profile = await updatePerfilInState(host, userId, patch);
  await host.persistAndEnqueue("perfil", "update", profile, patch, 1);
  return profile;
}

export async function createUserOp(
  host: SupabaseProviderHost,
  input: CreateUsuarioInput,
): Promise<Profile> {
  await host.ensureInitialized();
  const res = await fetch("/api/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    let message = `Error al crear usuario (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.error || body.message || message;
    } catch {
      // Preserve HTTP fallback message
    }
    throw new Error(message);
  }

  const body = (await res.json()) as { profile?: Profile; user?: Profile } | Profile;
  const created: Profile =
    "profile" in body && body.profile
      ? body.profile
      : "user" in body && body.user
        ? body.user
        : (body as Profile);

  const idx = host.profiles.findIndex((p) => p.id === created.id);
  if (idx !== -1) host.profiles[idx] = created;
  else host.profiles.push(created);

  await putSynced("perfil", created.id, created, 1);
  dataCache.invalidate("profiles");
  return created;
}

export async function updateProfileCompensationOp(
  host: SupabaseProviderHost,
  profileId: string,
  config: ProfileCompensationConfig | null,
): Promise<Profile> {
  await host.ensureInitialized();
  const profile = await updateProfileCompensationInState(host, profileId, config);
  await host.persistAndEnqueue("perfil", "update", profile, { compensation: config }, 1);
  return profile;
}

export async function listStatesOp(host: SupabaseProviderHost): Promise<Estado[]> {
  await host.ensureInitialized();
  return dataCache.fetchOr("estados", async () => [...host.estados]);
}

export async function listMunicipalitiesOp(host: SupabaseProviderHost): Promise<Municipio[]> {
  await host.ensureInitialized();
  return dataCache.fetchOr("municipios", async () => [...host.municipios]);
}

export async function listZonesOp(host: SupabaseProviderHost): Promise<Zona[]> {
  await host.ensureInitialized();
  return listZonasInState(host);
}

export async function createZoneOp(
  host: SupabaseProviderHost,
  input: { municipio_id: string | null; nombre: string },
): Promise<Zona> {
  await host.ensureInitialized();
  const existed = host.zonas.some(
    (z) =>
      z.municipio_id === input.municipio_id &&
      z.nombre.toLowerCase() === input.nombre.toLowerCase(),
  );
  const zone = await createZonaInState(host, input);
  if (!existed) {
    await host.persistAndEnqueue("zona", "create", zone, input, 1);
  }
  return zone;
}

export async function updateZoneOp(
  host: SupabaseProviderHost,
  id: string,
  patch: { nombre?: string; municipio_id?: string | null },
): Promise<Zona> {
  await host.ensureInitialized();
  const prevVersion =
    (host.zonas.find((z) => z.id === id) as (Zona & { version?: number }) | undefined)
      ?.version ?? 1;
  const zone = await updateZonaInState(host, id, patch);
  await host.persistAndEnqueue("zona", "update", zone, patch, prevVersion);
  return zone;
}

export async function deleteZoneOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const prevVersion =
    (host.zonas.find((z) => z.id === id) as (Zona & { version?: number }) | undefined)
      ?.version ?? 1;
  await deleteZonaInState(host, id);
  await host.persistAndEnqueue("zona", "delete", { id, version: prevVersion }, { id }, prevVersion);
}

export async function listProductsOp(host: SupabaseProviderHost): Promise<Producto[]> {
  await host.ensureInitialized();
  return listProductosInState(host);
}

export async function getProductOp(
  host: SupabaseProviderHost,
  id: string,
): Promise<Producto | null> {
  await host.ensureInitialized();
  return getProductoInState(host, id);
}

export async function createProductOp(
  host: SupabaseProviderHost,
  input: Omit<Producto, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
): Promise<Producto> {
  await host.ensureInitialized();
  const product = await createProductoInState(host, input);
  await host.persistAndEnqueue("producto", "create", product, input, 1);
  return product;
}

export async function updateProductOp(
  host: SupabaseProviderHost,
  id: string,
  patch: Partial<Producto>,
): Promise<Producto> {
  await host.ensureInitialized();
  const prevVersion = host.productos.find((p) => p.id === id)?.version ?? 1;
  const product = await updateProductoInState(host, id, patch);
  await host.persistAndEnqueue("producto", "update", product, patch, prevVersion);
  return product;
}

export async function deleteProductOp(host: SupabaseProviderHost, id: string): Promise<void> {
  await host.ensureInitialized();
  const prevVersion = host.productos.find((p) => p.id === id)?.version ?? 1;
  await deleteProductoInState(host, id);
  const product = host.productos.find((p) => p.id === id);
  if (product) {
    await host.persistAndEnqueue(
      "producto",
      "delete",
      product,
      { deleted_at: product.deleted_at },
      prevVersion,
    );
  }
}

export async function listRatesOp(host: SupabaseProviderHost): Promise<TasaCambio[]> {
  await host.ensureInitialized();
  return [...host.tasas];
}

export async function getCurrentRateOp(
  host: SupabaseProviderHost,
  currency: "USD" | "EUR" = "USD",
): Promise<TasaCambio | null> {
  await host.ensureInitialized();
  return dataCache.fetchOr(`tasa:actual:${currency}`, async () => {
    const filtered = host.tasas
      .filter((r) => (r.moneda_origen ?? "USD") === currency)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    return filtered[0] ?? null;
  });
}

export async function createRateOp(
  host: SupabaseProviderHost,
  input: { tasa: number; moneda_origen?: "USD" | "EUR"; fuente?: "BCV" | "manual" },
): Promise<TasaCambio> {
  await host.ensureInitialized();
  const now = new Date().toISOString();
  const currency = input.moneda_origen ?? "USD";
  const rate: TasaCambio = {
    id: generateUuid(),
    fecha: now.slice(0, 10),
    moneda_origen: currency,
    moneda_destino: "VES",
    tasa: input.tasa,
    fuente: input.fuente ?? "BCV",
    created_at: now,
  };

  host.tasas.unshift(rate);
  host.syncRuntimeConfigAndRates();
  dataCache.clear();

  await host.persistAndEnqueue("tasa", "create", rate, input, 1);

  if (typeof window !== "undefined") {
    setStoredExchangeRate(rate.tasa, currency);
    window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: rate }));
  }

  return rate;
}

export async function getConfigOp(host: SupabaseProviderHost): Promise<Configuracion[]> {
  await host.ensureInitialized();
  return dataCache.fetchOr("config", async () => [...host.configuracion]);
}

export async function updateConfigKeyOp(
  host: SupabaseProviderHost,
  key: string,
  value: number | string | boolean,
): Promise<Configuracion> {
  await host.ensureInitialized();
  const now = new Date().toISOString();
  const idx = host.configuracion.findIndex((c) => c.clave === key);

  if (idx !== -1) {
    const existing = host.configuracion[idx];
    const prevVersion =
      (existing as Configuracion & { version?: number }).version ?? 1;
    const updated: Configuracion = {
      ...existing,
      valor: value,
      updated_at: now,
      updated_by: null,
    };
    host.configuracion[idx] = updated;
    host.syncRuntimeConfigAndRates();
    dataCache.clear();
    await host.persistAndEnqueue(
      "configuracion",
      "update",
      updated,
      { clave: key, valor: value },
      prevVersion,
    );
    return updated;
  }

  const created: Configuracion = {
    id: generateUuid(),
    clave: key,
    valor: value,
    descripcion: null,
    updated_by: null,
    created_at: now,
    updated_at: now,
  };
  host.configuracion.push(created);
  host.syncRuntimeConfigAndRates();
  dataCache.clear();
  await host.persistAndEnqueue(
    "configuracion",
    "create",
    created,
    { clave: key, valor: value },
    1,
  );
  return created;
}
