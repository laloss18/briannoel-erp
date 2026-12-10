import type {
  AppConfiguration,
  ExchangeRate,
  Municipality,
  Product,
  Profile,
  State,
  Zone,
} from "@/types";
import { toNum } from "./helpers";

export const CORE_COLUMNS = {
  perfil: [
    "id",
    "role",
    "name",
    "phone",
    "email",
    "activo",
    "estado_registro",
    "motivo_rechazo",
    "revisado_por",
    "revisado_en",
    "compensation",
    "created_at",
    "updated_at",
  ],
  estado: ["id", "nombre", "created_at", "updated_at", "version", "deleted_at"],
  municipio: ["id", "estado_id", "nombre", "created_at", "updated_at", "version", "deleted_at"],
  zona: ["id", "municipio_id", "nombre", "descripcion", "created_at", "updated_at", "version", "deleted_at"],
  producto: [
    "id",
    "codigo",
    "sku",
    "nombre",
    "descripcion",
    "precio_base_contado",
    "precio_base_credito",
    "precio_base_credito_premio",
    "activo",
    "version",
    "deleted_at",
    "created_at",
    "updated_at",
  ],
  tasa: [
    "id",
    "fecha",
    "moneda_origen",
    "moneda_destino",
    "tasa",
    "fuente",
    "created_at",
    "updated_at",
  ],
  configuracion: [
    "id",
    "clave",
    "valor",
    "descripcion",
    "updated_by",
    "created_at",
    "updated_at",
    "version",
    "deleted_at",
  ],
} as const;

export function mapCoreRowFromPostgres(
  entity: keyof typeof CORE_COLUMNS,
  row: Record<string, unknown>,
): unknown {
  switch (entity) {
    case "perfil": {
      const rawStatus = row.estado_registro;
      const estado_registro: Profile["estado_registro"] =
        rawStatus === "pendiente" || rawStatus === "rechazado" || rawStatus === "aprobado"
          ? rawStatus
          : "aprobado";
      const profile: Profile = {
        id: String(row.id),
        role: row.role as Profile["role"],
        name: String(row.name ?? ""),
        phone: String(row.phone ?? ""),
        email: String(row.email ?? ""),
        activo: row.activo === undefined ? true : Boolean(row.activo),
        estado_registro,
        motivo_rechazo:
          typeof row.motivo_rechazo === "string" ? row.motivo_rechazo : null,
        revisado_por:
          typeof row.revisado_por === "string" ? row.revisado_por : null,
        revisado_en:
          typeof row.revisado_en === "string" ? row.revisado_en : null,
        compensation: (row.compensation as Profile["compensation"]) ?? undefined,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return profile;
    }

    case "estado": {
      const state: State = {
        id: String(row.id),
        nombre: String(row.nombre ?? ""),
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return state;
    }

    case "municipio": {
      const municipality: Municipality = {
        id: String(row.id),
        estado_id: String(row.estado_id ?? ""),
        nombre: String(row.nombre ?? ""),
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return municipality;
    }

    case "zona": {
      const zone: Zone = {
        id: String(row.id),
        municipio_id: (row.municipio_id as string | null) ?? null,
        nombre: String(row.nombre ?? ""),
        descripcion: (row.descripcion as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return zone;
    }

    case "producto": {
      const product: Product = {
        id: String(row.id),
        nombre: String(row.nombre ?? ""),
        sku: String(row.sku ?? ""),
        descripcion: (row.descripcion as string | null) ?? null,
        precio_base_contado: toNum(row.precio_base_contado, 0),
        precio_base_credito: toNum(row.precio_base_credito, 0),
        precio_base_credito_premio: toNum(row.precio_base_credito_premio, 2),
        activo: Boolean(row.activo ?? true),
        version: toNum(row.version, 1),
        deleted_at: (row.deleted_at as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return product;
    }

    case "tasa": {
      const rate: ExchangeRate = {
        id: String(row.id),
        fecha: String(row.fecha ?? ""),
        moneda_origen: (row.moneda_origen as ExchangeRate["moneda_origen"]) ?? "USD",
        moneda_destino: "VES",
        tasa: toNum(row.tasa, 0),
        fuente: (row.fuente as ExchangeRate["fuente"]) ?? "BCV",
        created_at: String(row.created_at ?? ""),
      };
      return rate;
    }

    case "configuracion": {
      const cfg: AppConfiguration = {
        id: String(row.id),
        clave: String(row.clave ?? ""),
        valor: row.valor,
        descripcion: (row.descripcion as string | null) ?? null,
        updated_by: (row.updated_by as string | null) ?? null,
        created_at: String(row.created_at ?? ""),
        updated_at: String(row.updated_at ?? ""),
      };
      return cfg;
    }
  }
}
