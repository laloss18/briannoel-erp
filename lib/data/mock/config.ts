import * as db from "@/data/mocks";
import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import { dataCache } from "../cache";
import type {
  Configuracion,
  Estado,
  Municipio,
  Producto,
  Profile,
  Role,
  TasaCambio,
  Zona,
} from "@/types";
import type { CreateUsuarioInput } from "../provider";
import { type MockStateContext, newId, nowIso } from "./state";

export async function getPerfilInState(ctx: MockStateContext, userId: string): Promise<Profile | null> {
  return ctx.profiles.find((p) => p.id === userId) ?? null;
}

export async function listProfilesInState(ctx: MockStateContext, role?: Role): Promise<Profile[]> {
  const key = role ? `profiles:${role}` : "profiles:all";
  return dataCache.fetchOr(key, async () =>
    role ? ctx.profiles.filter((p) => p.role === role) : [...ctx.profiles],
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
  const perfil: Profile = {
    id: newId(),
    role: input.role,
    name: input.nombre,
    phone: input.telefono,
    email: input.email,
    created_at: ts,
    updated_at: ts,
  };
  ctx.profiles.push(perfil);
  dataCache.invalidate("profiles");
  return perfil;
}

export async function listEstadosFromMocks(): Promise<Estado[]> {
  return dataCache.fetchOr("estados", async () => [...db.estados]);
}

export async function listMunicipiosFromMocks(): Promise<Municipio[]> {
  return dataCache.fetchOr("municipios", async () => [...db.municipios]);
}

export async function listZonasInState(ctx: MockStateContext): Promise<Zona[]> {
  return dataCache.fetchOr("zonas", async () => [...ctx.zonas]);
}

export async function createZonaInState(
  ctx: MockStateContext,
  input: { municipio_id: string | null; nombre: string },
): Promise<Zona> {
  const ts = nowIso();
  const existente = ctx.zonas.find(
    (z) => z.municipio_id === input.municipio_id && z.nombre.toLowerCase() === input.nombre.toLowerCase(),
  );
  if (existente) return existente;
  const zona: Zona = {
    id: newId(),
    municipio_id: input.municipio_id,
    nombre: input.nombre,
    descripcion: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.zonas.push(zona);
  dataCache.invalidate("zonas");
  return zona;
}

export async function updateZonaInState(
  ctx: MockStateContext,
  id: string,
  patch: { nombre?: string; municipio_id?: string | null },
): Promise<Zona> {
  const idx = ctx.zonas.findIndex((z) => z.id === id);
  if (idx === -1) throw new Error("Zona no encontrada");
  const ts = nowIso();
  const actual = ctx.zonas[idx];
  const actualizada: Zona = {
    ...actual,
    nombre: patch.nombre !== undefined ? patch.nombre.trim() : actual.nombre,
    municipio_id: patch.municipio_id !== undefined ? patch.municipio_id : actual.municipio_id,
    updated_at: ts,
  };
  ctx.zonas[idx] = actualizada;
  dataCache.invalidate("zonas");
  return actualizada;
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
  const nuevo: Producto = {
    ...input,
    id: newId(),
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  ctx.productos.push(nuevo);
  dataCache.invalidate("productos");
  return { ...nuevo };
}

export async function updateProductoInState(
  ctx: MockStateContext,
  id: string,
  patch: Partial<Producto>,
): Promise<Producto> {
  const idx = ctx.productos.findIndex((item) => item.id === id);
  if (idx === -1) throw new Error("Producto no encontrado");
  const ts = nowIso();
  ctx.productos[idx] = {
    ...ctx.productos[idx],
    ...patch,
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
  return dataCache.fetchOr(`tasa:actual:${divisa}`, async () => {
    const ordenadas = [...db.tasas_cambio]
      .filter((t) => (t.moneda_origen ?? "USD") === divisa)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    return ordenadas[0] ?? null;
  });
}

export async function createTasaInMocks(input: {
  tasa: number;
  moneda_origen?: "USD" | "EUR";
  fuente?: "BCV" | "manual";
}): Promise<TasaCambio> {
  const ahora = new Date().toISOString();
  const divisa = input.moneda_origen ?? "USD";
  const nueva: TasaCambio = {
    id: `tasa-${Date.now()}`,
    fecha: ahora.slice(0, 10),
    moneda_origen: divisa,
    moneda_destino: "VES",
    tasa: input.tasa,
    fuente: (input.fuente ?? "BCV") as "BCV" | "manual",
    created_at: ahora,
  };
  db.tasas_cambio.unshift(nueva);
  dataCache.clear();
  if (typeof window !== "undefined") {
    setStoredExchangeRate(nueva.tasa, divisa);
    window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: nueva }));
  }
  return nueva;
}

export async function getConfigFromMocks(): Promise<Configuracion[]> {
  return dataCache.fetchOr("config", async () => [...db.configuracion]);
}

export async function updateConfigClaveInMocks(
  clave: string,
  valor: number | string | boolean,
): Promise<Configuracion> {
  const ahora = new Date().toISOString();
  let row = db.configuracion.find((c) => c.clave === clave);
  if (row) {
    row.valor = valor;
    row.updated_at = ahora;
    row.updated_by = null;
  } else {
    const nueva: Configuracion = {
      id: `cfg-${Date.now()}`,
      clave,
      valor,
      descripcion: null,
      updated_by: null,
      created_at: ahora,
      updated_at: ahora,
    };
    db.configuracion.push(nueva);
    row = nueva;
  }
  dataCache.clear();
  return row;
}
