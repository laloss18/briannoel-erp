export type MutationEntity =
  | "cliente"
  | "pedido"
  | "cobro"
  | "zona"
  | "producto"
  | "stock"
  | "perfil"
  | "tasa"
  | "configuracion"
  | "visita"
  | "devolucion"
  | "estado"
  | "municipio"
  | "caja_cuenta"
  | "flujo_caja"
  | "categoria_flujo"
  | "proveedor"
  | "cuenta_por_pagar"
  | "pago_proveedor"
  | "nomina_periodo"
  | "nomina_detalle"
  | "nomina_adelanto";

export type MutationAction = "create" | "update" | "delete";

export interface PendingMutation {
  id: string;
  entidad: MutationEntity;
  accion: MutationAction;
  registroId: string;
  payload: unknown;
  version: number;
  timestamp: string;
  intentos: number;
  ultimoError?: string | null;
}

export interface SyncedRecord<T = unknown> {
  key: string; // formato: `${entidad}:${id}`
  entidad: MutationEntity;
  id: string;
  data: T;
  version: number;
  updated_at: string;
}

export interface BlobRecord {
  id: string;
  blob: Blob | ArrayBuffer;
  mimeType: string;
  tamano: number;
  creado_en: string;
}
