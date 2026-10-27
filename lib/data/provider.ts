import type {
  Cliente,
  Cobro,
  Configuracion,
  CedulaTipo,
  Devolucion,
  Estado,
  EstadoPedido,
  KpiDiario,
  Municipio,
  Nomina,
  Pedido,
  PedidoHistorial,
  Profile,
  Recompensa,
  Role,
  StockVehiculo,
  TasaCambio,
  TipoVenta,
  UbicacionFuente,
  VisitaProgramada,
  Zona,
} from "@/types";

export interface ClienteInput {
  user_id: string;
  nombre: string;
  telefono: string;
  cedula_tipo: Cliente["cedula_tipo"];
  cedula_numero: string;
  direccion: string;
  latitud: number;
  longitud: number;
  ubicacion_fuente: UbicacionFuente;
  zona_id: string | null;
  limite_credito: number;
  score_crediticio: number | null;
  consentimiento: boolean;
  foto_fachada: string | null;
  foto_cliente: string | null;
  foto_identidad: string | null;
}

export interface PedidoInput {
  cliente_id: string;
  cantidad: number;
  tipo_venta: TipoVenta;
  precio_unitario_usd?: number;
  iva_pct?: number;
  dias_credito?: number;
  supervisor_id?: string | null;
  promotor_id?: string;
  descuento_usd?: number;
  recargo_mora_usd?: number;
}

export interface CreateUsuarioInput {
  nombre: string;
  telefono: string;
  email: string;
  password: string;
  role: Role;
}

export interface CobroInput {
  pedido_id: string;
  cliente_id: string;
  monto: number;
  moneda: Cobro["moneda"];
  metodo_pago: Cobro["metodo_pago"];
  numero_recibo?: string | null;
  numero_transaccion: string | null;
  banco_emisor: string | null;
  tasa_bcv: number;
  fecha_cobro?: string;
  registrado_por: string;
  cobrador_id?: string | null;
  supervisor_id?: string | null;
}

export interface CobroEditInput {
  monto: number;
  moneda: Cobro["moneda"];
  metodo_pago: Cobro["metodo_pago"];
  numero_transaccion: string | null;
  banco_emisor: string | null;
  tasa_bcv: number;
  fecha_cobro?: string;
  editado_por: string;
}

export interface DevolucionInput {
  pedido_id: string;
  cliente_id: string;
  registrado_por: string;
  cantidad: number;
  motivo: Devolucion["motivo"];
  ajusta_stock: boolean;
  ajusta_deuda: boolean;
  monto_ajuste_usd: number;
}

export interface SyncResult {
  sincronizados: number;
  conflictos: number;
}

export interface CambioEstadoPedidoInput {
  pedido_id: string;
  estado: EstadoPedido;
  cambiado_por: string;
  motivo?: string | null;
  supervisor_id?: string | null;
  fecha_entrega?: string;
  dias_credito?: number;
}

export interface StockMovimientoInput {
  supervisor_id: string;
  tipo_movimiento: StockVehiculo["tipo_movimiento"];
  cantidad: number;
  pedido_id?: string | null;
  notas?: string | null;
}

export interface DataProvider {
  getPerfil(userId: string): Promise<Profile | null>;
  listProfiles(role?: Role): Promise<Profile[]>;
  updatePerfil(userId: string, patch: Partial<Pick<Profile, "name" | "phone" | "email">>): Promise<Profile>;
  createUsuario(input: CreateUsuarioInput): Promise<Profile>;

  listEstados(): Promise<Estado[]>;
  listMunicipios(): Promise<Municipio[]>;
  listZonas(): Promise<Zona[]>;
  createZona(input: { municipio_id: string | null; nombre: string }): Promise<Zona>;
  updateZona(id: string, patch: { nombre?: string; municipio_id?: string | null }): Promise<Zona>;
  deleteZona(id: string): Promise<void>;

  listClientes(): Promise<Cliente[]>;
  getCliente(id: string): Promise<Cliente | null>;
  findClienteByDocumento(cedulaTipo: CedulaTipo, cedulaNumero: string): Promise<Cliente | null>;
  createCliente(input: ClienteInput): Promise<Cliente>;
  updateCliente(id: string, patch: Partial<Cliente>): Promise<Cliente>;
  deleteCliente(id: string): Promise<void>;

  listPedidos(): Promise<Pedido[]>;
  createPedido(input: PedidoInput): Promise<Pedido>;
  updatePedido(id: string, patch: Partial<Pedido>): Promise<Pedido>;
  cambiarEstadoPedido(input: CambioEstadoPedidoInput): Promise<Pedido>;
  deletePedido(id: string): Promise<void>;
  listHistorial(pedidoId?: string): Promise<PedidoHistorial[]>;

  listCobros(pedidoId?: string): Promise<Cobro[]>;
  createCobro(input: CobroInput): Promise<Cobro>;
  updateCobro(id: string, input: CobroEditInput): Promise<Cobro>;
  verificarCobro(id: string, verificado: boolean, userId: string): Promise<Cobro>;
  verificarCobrosLote(ids: string[], verificado: boolean, userId: string): Promise<number>;
  deleteCobro(id: string): Promise<void>;

  listDevoluciones(pedidoId?: string): Promise<Devolucion[]>;
  createDevolucion(input: DevolucionInput): Promise<Devolucion>;

  listVisitas(): Promise<VisitaProgramada[]>;
  createVisita(
    input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<VisitaProgramada>;

  listStock(): Promise<StockVehiculo[]>;
  createStockMovimiento(input: StockMovimientoInput): Promise<StockVehiculo>;
  updateStockMovimiento(
    id: string,
    patch: Partial<Pick<StockVehiculo, "tipo_movimiento" | "cantidad" | "notas">>,
  ): Promise<StockVehiculo>;
  deleteStockMovimiento(id: string): Promise<void>;
  listRecompensas(): Promise<Recompensa[]>;
  listKpis(): Promise<KpiDiario[]>;
  listNominas(): Promise<Nomina[]>;
  listTasas(): Promise<TasaCambio[]>;
  getTasaActual(): Promise<TasaCambio | null>;
  createTasa(input: { tasa: number; fuente?: "BCV" | "manual" }): Promise<TasaCambio>;
  getConfig(): Promise<Configuracion[]>;
  updateConfigClave(clave: string, valor: number | string | boolean): Promise<Configuracion>;

  sincronizar(): Promise<SyncResult>;
}
