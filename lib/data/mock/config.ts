import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import {
  getLatestRuntimeRate,
  getRuntimeConfigRows,
  prependRuntimeRate,
  upsertRuntimeConfigRow,
} from "@/lib/domain/runtime-store";
import { generateUuid } from "@/lib/utils/uuid";
import {
  roundUnitPrice,
  type Configuracion,
  type Estado,
  type Municipio,
  type Producto,
  type Profile,
  type Role,
  type TasaCambio,
  type Zona,
} from "@/types";
import { dataCache } from "../cache";
import type {
  CreateUsuarioInput,
  RegisterPendingProfileInput,
  ReviewRegistrationInput,
} from "../provider";
import { type MockStateContext, newId, nowIso } from "./state";

export async function getPerfilInState(ctx: MockStateContext, userId: string): Promise<Profile | null> {
  return ctx.profiles.find((p) => p.id === userId) ?? null;
}

export async function listProfilesInState(ctx: MockStateContext, role?: Role): Promise<Profile[]> {
  const key = role ? `profiles:${role}` : "profiles:all";
  return dataCache.fetchOr(key, async () =>
    role
      ? ctx.profiles.filter(
          (p) =>
            p.role === role &&
            p.activo !== false &&
            (p.estado_registro ?? "aprobado") === "aprobado",
        )
      : [...ctx.profiles],
  );
}

export async function updatePerfilInState(
  ctx: MockStateContext,
  userId: string,
  patch: Partial<Pick<Profile, "name" | "phone" | "email">>,
): Promise<Profile> {
  const idx = ctx.profiles.findIndex((p) => p.id === userId);
  if (idx === -1) throw new Error(`Perfil no encontrado: ${userId}`);
  ctx.profiles[idx] = {
    ...ctx.profiles[idx],
    ...patch,
    updated_at: nowIso(),
  };
  dataCache.invalidate("profiles");
  return ctx.profiles[idx];
}

export async function createUsuarioInState(
  ctx: MockStateContext,
  input: CreateUsuarioInput,
): Promise<Profile> {
  const ts = nowIso();
  const profile: Profile = {
    id: newId(),
    role: input.role,
    name: input.nombre,
    phone: input.telefono,
    email: input.email,
    activo: true,
    estado_registro: "aprobado",
    motivo_rechazo: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.profiles.push(profile);
  dataCache.invalidate("profiles");
  return profile;
}

export async function registerPendingProfileInState(
  ctx: MockStateContext,
  input: RegisterPendingProfileInput,
): Promise<Profile> {
  const email = input.email.trim().toLowerCase();
  const existing = ctx.profiles.find((p) => p.email.trim().toLowerCase() === email);
  if (existing) {
    throw new Error("Ya existe una cuenta registrada con ese correo.");
  }
  const ts = nowIso();
  const profile: Profile = {
    id: newId(),
    role: "promotor",
    name: input.name.trim(),
    phone: input.phone.trim(),
    email,
    activo: false,
    estado_registro: "pendiente",
    motivo_rechazo: null,
    revisado_por: null,
    revisado_en: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.profiles.push(profile);
  dataCache.invalidate("profiles");
  return profile;
}

export async function reviewRegistrationInState(
  ctx: MockStateContext,
  userId: string,
  decision: ReviewRegistrationInput,
): Promise<Profile | null> {
  const idx = ctx.profiles.findIndex((p) => p.id === userId);
  if (idx === -1) throw new Error(`Perfil no encontrado: ${userId}`);

  const current = ctx.profiles[idx];
  const currentStatus = current.estado_registro ?? "aprobado";
  const ts = nowIso();

  if (decision.action === "approve") {
    if (currentStatus !== "pendiente" && currentStatus !== "rechazado") {
      throw new Error("Este usuario ya se encuentra aprobado.");
    }
    const updated: Profile = {
      ...current,
      role: decision.role,
      activo: true,
      estado_registro: "aprobado",
      motivo_rechazo: null,
      revisado_por: decision.reviewerId ?? null,
      revisado_en: ts,
      updated_at: ts,
    };
    ctx.profiles[idx] = updated;
    dataCache.invalidate("profiles");
    return updated;
  }

  if (decision.action === "reject") {
    if (currentStatus !== "pendiente") {
      throw new Error("Solo se pueden rechazar solicitudes pendientes.");
    }
    const reason = decision.reason.trim();
    if (reason.length < 3 || reason.length > 300) {
      throw new Error("Debes indicar un motivo de rechazo (entre 3 y 300 caracteres).");
    }
    const updated: Profile = {
      ...current,
      activo: false,
      estado_registro: "rechazado",
      motivo_rechazo: reason,
      revisado_por: decision.reviewerId ?? null,
      revisado_en: ts,
      updated_at: ts,
    };
    ctx.profiles[idx] = updated;
    dataCache.invalidate("profiles");
    return updated;
  }

  if (currentStatus !== "rechazado") {
    throw new Error("Solo se pueden eliminar solicitudes en estado rechazado.");
  }
  ctx.profiles.splice(idx, 1);
  dataCache.invalidate("profiles");
  return null;
}

export async function listEstadosInState(ctx: MockStateContext): Promise<Estado[]> {
  return dataCache.fetchOr("estados", async () => [...(ctx.estados ?? [])]);
}

export async function listMunicipiosInState(ctx: MockStateContext): Promise<Municipio[]> {
  return dataCache.fetchOr("municipios", async () => [...(ctx.municipios ?? [])]);
}

export async function listZonasInState(ctx: MockStateContext): Promise<Zona[]> {
  return dataCache.fetchOr("zonas", async () => [...ctx.zonas]);
}

export async function createZonaInState(
  ctx: MockStateContext,
  input: { municipio_id: string | null; nombre: string },
): Promise<Zona> {
  const ts = nowIso();
  const existing = ctx.zonas.find(
    (z) => z.municipio_id === input.municipio_id && z.nombre.toLowerCase() === input.nombre.toLowerCase(),
  );
  if (existing) return existing;
  const zone: Zona = {
    id: newId(),
    municipio_id: input.municipio_id,
    nombre: input.nombre,
    descripcion: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.zonas.push(zone);
  dataCache.invalidate("zonas");
  return zone;
}

export async function updateZonaInState(
  ctx: MockStateContext,
  id: string,
  patch: { nombre?: string; municipio_id?: string | null },
): Promise<Zona> {
  const idx = ctx.zonas.findIndex((z) => z.id === id);
  if (idx === -1) throw new Error("Zona no encontrada");
  const ts = nowIso();
  const current = ctx.zonas[idx];
  const updated: Zona = {
    ...current,
    nombre: patch.nombre !== undefined ? patch.nombre.trim() : current.nombre,
    municipio_id: patch.municipio_id !== undefined ? patch.municipio_id : current.municipio_id,
    updated_at: ts,
  };
  ctx.zonas[idx] = updated;
  dataCache.invalidate("zonas");
  return updated;
}

export async function deleteZonaInState(ctx: MockStateContext, id: string): Promise<void> {
  const idx = ctx.zonas.findIndex((z) => z.id === id);
  if (idx === -1) return;
  ctx.zonas.splice(idx, 1);
  dataCache.invalidate("zonas");
}

export async function listProductosInState(ctx: MockStateContext): Promise<Producto[]> {
  return dataCache.fetchOr("productos", async () =>
    ctx.productos.filter((p) => p.deleted_at === null),
  );
}

export async function getProductoInState(ctx: MockStateContext, id: string): Promise<Producto | null> {
  const p = ctx.productos.find((item) => item.id === id && item.deleted_at === null);
  return p ? { ...p } : null;
}

export async function createProductoInState(
  ctx: MockStateContext,
  input: Omit<Producto, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
): Promise<Producto> {
  const ts = nowIso();
  const created: Producto = {
    ...input,
    precio_base_contado: roundUnitPrice(input.precio_base_contado),
    precio_base_credito: roundUnitPrice(input.precio_base_credito),
    precio_base_credito_premio:
      input.precio_base_credito_premio !== undefined
        ? roundUnitPrice(input.precio_base_credito_premio)
        : undefined,
    id: newId(),
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.productos.push(created);
  dataCache.invalidate("productos");
  return { ...created };
}

export async function updateProductoInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<Producto>,
): Promise<Producto> {
  const idx = ctx.productos.findIndex((item) => item.id === id);
  if (idx === -1) throw new Error("Producto no encontrado");
  const ts = nowIso();
  const normalizedPatch: Partial<Producto> = {
    ...patch,
    ...(patch.precio_base_contado !== undefined
      ? { precio_base_contado: roundUnitPrice(patch.precio_base_contado) }
      : {}),
    ...(patch.precio_base_credito !== undefined
      ? { precio_base_credito: roundUnitPrice(patch.precio_base_credito) }
      : {}),
    ...(patch.precio_base_credito_premio !== undefined
      ? { precio_base_credito_premio: roundUnitPrice(patch.precio_base_credito_premio) }
      : {}),
  };
  ctx.productos[idx] = {
    ...ctx.productos[idx],
    ...normalizedPatch,
    updated_at: ts,
    version: ctx.productos[idx].version + 1,
  };
  dataCache.invalidate("productos");
  return { ...ctx.productos[idx] };
}

export async function deleteProductoInState(ctx: MockStateContext, id: string): Promise<void> {
  const idx = ctx.productos.findIndex((item) => item.id === id);
  if (idx === -1) return;
  const ts = nowIso();
  ctx.productos[idx] = {
    ...ctx.productos[idx],
    deleted_at: ts,
    activo: false,
    version: ctx.productos[idx].version + 1,
  };
  dataCache.invalidate("productos");
}

export async function getTasaActualFromState(divisa: "USD" | "EUR" = "USD"): Promise<TasaCambio | null> {
  return dataCache.fetchOr(`tasa:actual:${divisa}`, async () => getLatestRuntimeRate(divisa));
}

export async function createTasaInRuntime(input: {
  tasa: number;
  moneda_origen?: "USD" | "EUR";
  fuente?: "BCV" | "manual";
}): Promise<TasaCambio> {
  const now = new Date().toISOString();
  const currency = input.moneda_origen ?? "USD";
  const created: TasaCambio = {
    id: generateUuid(),
    fecha: now.slice(0, 10),
    moneda_origen: currency,
    moneda_destino: "VES",
    tasa: input.tasa,
    fuente: (input.fuente ?? "BCV") as "BCV" | "manual",
    created_at: now,
  };
  prependRuntimeRate(created);
  dataCache.clear();
  if (typeof window !== "undefined") {
    setStoredExchangeRate(created.tasa, currency);
    window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: created }));
  }
  return created;
}

export async function getConfigFromRuntime(): Promise<Configuracion[]> {
  return dataCache.fetchOr("config", async () => getRuntimeConfigRows());
}

export async function updateConfigClaveInRuntime(
  clave: string,
  valor: number | string | boolean,
): Promise<Configuracion> {
  const now = new Date().toISOString();
  const existing = getRuntimeConfigRows().find((c) => c.clave === clave);
  const row: Configuracion = existing
    ? { ...existing, valor, updated_at: now, updated_by: null }
    : {
        id: generateUuid(),
        clave,
        valor,
        descripcion: null,
        updated_by: null,
        created_at: now,
        updated_at: now,
      };
  upsertRuntimeConfigRow(row);
  dataCache.clear();
  return row;
}
