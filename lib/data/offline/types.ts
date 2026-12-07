export type MutationEntity =
  | "cliente"
  | "pedido"
  | "pedido_detalle"
  | "pedido_historial"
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
  | "nomina_adelanto"
  | "premio"
  | "premio_stock"
  | "canje_premio"
  | "arqueo_almacen";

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
  entidad?: MutationEntity;
  registroId?: string;
  campo?: string;
  storagePath?: string;
  subido?: boolean;
}
