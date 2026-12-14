import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Cliente,
  Cobro,
  Configuracion,
  Currency,
  CedulaTipo,
  Devolucion,
  Estado,
  EstadoPedido,
  KpiDiario,
  Municipio,
  Nomina,
  PayrollPeriod,
  PayrollPeriodType,
  PayrollDetail,
  PayrollAdvance,
  ProfileCompensationConfig,
  Pedido,
  PedidoHistorial,
  Prize,
  PrizeRedemption,
  PrizeStockMovement,
  PrizeStockMovementType,
  Producto,
  Profile,
  Recompensa,
  Role,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TasaCambio,
  TipoVenta,
  UbicacionFuente,
  VisitaProgramada,
  WarehouseAudit,
  WarehouseAuditDiscrepancyReason,
  WarehouseAuditPrizeLine,
  WarehouseAuditStatus,
  Zona,
} from "@/types";

export interface ClienteInput {
  user_id: string;
  nombre: string;
  telefono: string;
  cedula_tipo: Cliente["cedula_tipo"];
  cedula_numero: string;
  direccion: string;
  latitud: number | null;
  longitud: number | null;
  ubicacion_fuente: UbicacionFuente | null;
  zona_id: string | null;
  limite_credito: number;
  score_crediticio: number | null;
  consentimiento: boolean;
  foto_fachada: string | null;
  foto_cliente: string | null;
  foto_identidad: string | null;
  concesion_premio_habitual?: boolean;
}

export interface PedidoItemInput {
  producto_id: string;
  cantidad: number;
  precio_unitario_usd?: number;
}

export interface PedidoInput {
  cliente_id: string;
  cantidad?: number;
  tipo_venta: TipoVenta;
  items?: PedidoItemInput[];
  precio_unitario_usd?: number;
  iva_pct?: number;
  dias_credito?: number;
  supervisor_id?: string | null;
  promotor_id?: string;
  descuento_usd?: number;
  recargo_mora_usd?: number;
  con_premio?: boolean;
  premio_solicitado_id?: string | null;
  premio_solicitado_nombre?: string | null;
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
  tipo_resolucion?: Devolucion["tipo_resolucion"];
  destino_dinero?: Devolucion["destino_dinero"];
  caja_cuenta_id?: string | null;
  notas?: string | null;
  ajusta_stock: boolean;
  ajusta_deuda: boolean;
  monto_ajuste_usd: number;
}

export interface CashMovementInput {
  caja_cuenta_id: string;
  caja_destino_id?: string | null;
  tipo: CashFlowMovement["tipo"];
  categoria: CashFlowMovement["categoria"];
  monto: number;
  moneda: CashFlowMovement["moneda"];
  monto_usd: number;
  tasa_aplicada: number;
  referencia?: string | null;
  comprobante_url?: string | null;
  estado?: CashFlowMovement["estado"];
  registrado_por: string;
  fecha?: string;
  notas?: string | null;
  pedido_id?: string | null;
  cliente_id?: string | null;
}

export interface TransferCashInput {
  caja_origen_id: string;
  caja_destino_id: string;
  monto: number;
  moneda: Currency;
  tasa_aplicada: number;
  referencia?: string | null;
  registrado_por: string;
  notas?: string | null;
}

export interface CreateCashAccountInput {
  nombre: string;
  tipo: CashAccount["tipo"];
  moneda: Currency;
  saldo_inicial?: number;
  tasa_cambio?: number;
  es_predeterminada?: boolean;
  registrado_por: string;
}

export interface UpdateCashAccountInput {
  nombre?: string;
  activo?: boolean;
  saldo_ajustado?: number;
  motivo_reajuste?: string;
  es_predeterminada?: boolean;
  registrado_por?: string;
  tasa_cambio?: number;
}

export interface CreateCategoryInput {
  nombre: string;
  tipo: CashCategory["tipo"];
  icono?: string;
}

export interface CreateSupplierInput {
  nombre: string;
  rif?: string | null;
  telefono?: string | null;
  contacto?: string | null;
}

export interface CreatePayableInput {
  proveedor_id?: string;
  contraparte_tipo?: "proveedor" | "empleado" | "tercero";
  contraparte_id?: string | null;
  contraparte_nombre?: string | null;
  tipo?: "egreso" | "ingreso";
  categoria?: CashFlowMovement["categoria"] | null;
  numero_cuotas?: number;
  frecuencia_cuotas?: "unica" | "semanal" | "quincenal" | "mensual";
  numero_factura?: string | null;
  concepto: string;
  monto_total: number;
  moneda: Currency;
  tasa_aplicada: number;
  fecha_emision?: string;
  fecha_vencimiento: string;
  registrado_por: string;
  notas?: string | null;
  condicion_pago?: "credito" | "contado";
  inicial_usd?: number;
  caja_cuenta_id?: string;
}

export interface PaySupplierInput {
  cuenta_por_pagar_id: string;
  caja_cuenta_id: string;
  monto: number;
  moneda: Currency;
  tasa_aplicada: number;
  referencia?: string | null;
  registrado_por: string;
  notas?: string | null;
}

export interface RefundCustomerInput {
  cliente_id?: string | null;
  pedido_id?: string | null;
  caja_cuenta_id: string;
  monto: number;
  moneda: Currency;
  tasa_aplicada: number;
  motivo: string;
  referencia?: string | null;
  registrado_por: string;
}

export interface RefundSupplierInput {
  proveedor_id?: string | null;
  cuenta_por_pagar_id?: string | null;
  caja_cuenta_id: string;
  monto: number;
  moneda: Currency;
  tasa_aplicada: number;
  motivo: string;
  referencia?: string | null;
  registrado_por: string;
}

export interface RefundExpenseInput {
  gasto_original_id?: string | null;
  caja_cuenta_id: string;
  monto: number;
  moneda: Currency;
  tasa_aplicada: number;
  motivo: string;
  referencia?: string | null;
  registrado_por: string;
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

export interface CerrarPedidoManualInput {
  pedido_id: string;
  usuario_id: string;
  cerrado_por?: string;
  motivo?: string;
  asumir_perdida?: boolean;
}

export interface StockMovimientoInput {
  supervisor_id: string;
  producto?: string;
  tipo_movimiento: StockVehiculo["tipo_movimiento"];
  cantidad: number;
  pedido_id?: string | null;
  premio_id?: string | null;
  destinatario_tipo?: StockVehiculo["destinatario_tipo"];
  notas?: string | null;
}

export interface CreateWarehouseAuditInput {
  supervisor_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  referencia_externa?: string | null;
  stock_inicial_sistema: number;
  cargas_sistema: number;
  entregas_sistema: number;
  devoluciones_sistema: number;
  transferencias_neto_sistema: number;
  descargas_sistema: number;
  regalos_sistema?: number;
  ajustes_neto_sistema: number;
  stock_teorico_final: number;
  unidades_despachadas_almacen: number;
  unidades_fisicas_cierre: number;
  unidades_deterioradas: number;
  diferencia_carga: number;
  diferencia_cierre: number;
  premios_detalle: WarehouseAuditPrizeLine[];
  estado: WarehouseAuditStatus;
  motivo_diferencia: WarehouseAuditDiscrepancyReason;
  notas?: string | null;
  registrado_por: string;
}

export interface CreatePayrollPeriodInput {
  tipo_periodo: PayrollPeriodType;
  fecha_inicio: string;
  fecha_fin: string;
  colaborador_ids?: string[];
  notas?: string;
  creada_por: string;
}

export interface CreatePayrollAdvanceInput {
  colaborador_id: string;
  monto_usd: number;
  motivo: string;
  fecha_solicitud?: string;
  aprobado_por?: string;
  caja_origen_id?: string;
  cuota_por_nomina_usd?: number | null;
}

export interface DisbursePayrollInput {
  periodId: string;
  cajaOrigenId: string;
  moneda: "USD" | "VES";
  tasa: number;
  operadorId: string;
  montoUsd?: number;
}

export interface CreatePrizeInput {
  nombre: string;
  sku: string;
  categoria?: string;
  descripcion?: string | null;
  costo_referencial_usd: number;
  stock_inicial?: number;
  activo?: boolean;
  registrado_por?: string;
}

export interface UpdatePrizeInput {
  nombre?: string;
  sku?: string;
  categoria?: string;
  descripcion?: string | null;
  costo_referencial_usd?: number;
  activo?: boolean;
}

export interface PrizeStockMovementInput {
  premio_id: string;
  tipo_movimiento: Extract<PrizeStockMovementType, "entrada" | "ajuste">;
  cantidad: number;
  registrado_por: string;
  notas?: string | null;
}

export interface RedeemPrizeInput {
  pedido_id: string;
  premio_id: string;
  cantidad?: number;
  registrado_por: string;
  fecha_canje?: string;
}

export interface RegisterPendingProfileInput {
  name: string;
  phone: string;
  email: string;
}

export type ReviewRegistrationInput =
  | { action: "approve"; role: Role; reviewerId?: string }
  | { action: "reject"; reason: string; reviewerId?: string }
  | { action: "delete" };

export interface DataProvider {
  getPerfil(userId: string): Promise<Profile | null>;
  listProfiles(role?: Role): Promise<Profile[]>;
  updatePerfil(userId: string, patch: Partial<Pick<Profile, "name" | "phone" | "email">>): Promise<Profile>;
  createUsuario(input: CreateUsuarioInput): Promise<Profile>;
  registerPendingProfile?(input: RegisterPendingProfileInput): Promise<Profile>;
  reviewRegistration?(userId: string, decision: ReviewRegistrationInput): Promise<Profile | null>;

  listEstados(): Promise<Estado[]>;
  listMunicipios(): Promise<Municipio[]>;
  listZonas(): Promise<Zona[]>;
  createZona(input: { municipio_id: string | null; nombre: string }): Promise<Zona>;
  updateZona(id: string, patch: { nombre?: string; municipio_id?: string | null }): Promise<Zona>;
  deleteZona(id: string): Promise<void>;

  listProductos(): Promise<Producto[]>;
  getProducto(id: string): Promise<Producto | null>;
  createProducto(input: Omit<Producto, "id" | "created_at" | "updated_at" | "version" | "deleted_at">): Promise<Producto>;
  updateProducto(id: string, patch: Partial<Producto>): Promise<Producto>;
  deleteProducto(id: string): Promise<void>;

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
  cerrarPedidoManual(input: CerrarPedidoManualInput): Promise<Pedido>;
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
  listCajasCuentas(): Promise<CashAccount[]>;
  createCajaCuenta(input: CreateCashAccountInput): Promise<CashAccount>;
  updateCajaCuenta(
    id: string,
    patch: UpdateCashAccountInput,
  ): Promise<CashAccount>;
  deleteCajaCuenta(id: string): Promise<void>;

  listCategoriasFlujo(): Promise<CashCategory[]>;
  createCategoriaFlujo(input: CreateCategoryInput): Promise<CashCategory>;
  updateCategoriaFlujo(
    id: string,
    patch: Partial<Pick<CashCategory, "nombre" | "activo">>,
  ): Promise<CashCategory>;

  listProveedores(): Promise<Supplier[]>;
  createProveedor(input: CreateSupplierInput): Promise<Supplier>;
  listCuentasPorPagar(): Promise<AccountPayable[]>;
  createCuentaPorPagar(input: CreatePayableInput): Promise<AccountPayable>;
  listPagosProveedores(cuentaPorPagarId?: string): Promise<SupplierPayment[]>;
  registrarAbonoProveedor(input: PaySupplierInput): Promise<SupplierPayment>;

  registrarReembolsoCliente(input: RefundCustomerInput): Promise<CashFlowMovement>;
  registrarReembolsoProveedor(input: RefundSupplierInput): Promise<CashFlowMovement>;
  registrarReembolsoGasto(input: RefundExpenseInput): Promise<CashFlowMovement>;

  listFlujoCajaMovimientos(cajaId?: string): Promise<CashFlowMovement[]>;
  createFlujoCajaMovimiento(input: CashMovementInput): Promise<CashFlowMovement>;
  updateFlujoCajaMovimiento(id: string, patch: Partial<CashMovementInput>): Promise<CashFlowMovement>;
  deleteFlujoCajaMovimiento(id: string): Promise<void>;
  updateFlujoCajaEstado(
    id: string,
    estado: CashFlowMovement["estado"],
    aprobadoPor: string,
  ): Promise<CashFlowMovement>;
  transferirEntreCajas(input: TransferCashInput): Promise<CashFlowMovement>;

  listPayrollPeriods(): Promise<PayrollPeriod[]>;
  getPayrollPeriod(id: string): Promise<PayrollPeriod | null>;
  createPayrollPeriod(input: CreatePayrollPeriodInput): Promise<PayrollPeriod>;
  recalculatePayrollPeriod(periodId: string): Promise<{ period: PayrollPeriod; details: PayrollDetail[] }>;
  updatePayrollPeriod(id: string, patch: Partial<PayrollPeriod>): Promise<PayrollPeriod>;
  deletePayrollPeriod(id: string): Promise<void>;
  listPayrollDetails(periodId?: string): Promise<PayrollDetail[]>;
  updatePayrollDetail(id: string, patch: Partial<PayrollDetail>): Promise<PayrollDetail>;
  listPayrollAdvances(collaboratorId?: string): Promise<PayrollAdvance[]>;
  createPayrollAdvance(input: CreatePayrollAdvanceInput): Promise<PayrollAdvance>;
  updatePayrollAdvance(id: string, patch: Partial<PayrollAdvance>): Promise<PayrollAdvance>;
  deletePayrollAdvance(id: string): Promise<void>;
  disbursePayroll(input: DisbursePayrollInput): Promise<{ period: PayrollPeriod; movements: CashFlowMovement[] }>;
  updateProfileCompensation(profileId: string, config: ProfileCompensationConfig | null): Promise<Profile>;
  listTasas(): Promise<TasaCambio[]>;
  getTasaActual(divisa?: "USD" | "EUR"): Promise<TasaCambio | null>;
  createTasa(input: {
    tasa: number;
    moneda_origen?: "USD" | "EUR";
    fuente?: "BCV" | "manual";
  }): Promise<TasaCambio>;
  getConfig(): Promise<Configuracion[]>;
  updateConfigClave(clave: string, valor: number | string | boolean): Promise<Configuracion>;

  listPremios(): Promise<Prize[]>;
  createPremio(input: CreatePrizeInput): Promise<Prize>;
  updatePremio(id: string, patch: UpdatePrizeInput): Promise<Prize>;
  deletePremio(id: string): Promise<void>;
  listMovimientosPremios(premioId?: string): Promise<PrizeStockMovement[]>;
  registrarMovimientoPremio(input: PrizeStockMovementInput): Promise<PrizeStockMovement>;
  listCanjesPremios(pedidoId?: string): Promise<PrizeRedemption[]>;
  canjearPremioPedido(input: RedeemPrizeInput): Promise<PrizeRedemption>;
  anularCanjePremio(canjeId: string, anuladoPor: string, motivo: string): Promise<PrizeRedemption>;
  otorgarConcesionPremio(pedidoId: string, usuarioId: string, motivo: string): Promise<Pedido>;
  revocarConcesionPremio(pedidoId: string, usuarioId: string, motivo: string): Promise<Pedido>;
  cambiarModalidadPremioPedido(
    pedidoId: string,
    conPremio: boolean,
    usuarioId: string,
    motivo?: string,
    premioSolicitado?: { id: string; nombre: string } | null,
  ): Promise<Pedido>;

  listArqueosAlmacen(supervisorId?: string): Promise<WarehouseAudit[]>;
  createArqueoAlmacen(input: CreateWarehouseAuditInput): Promise<WarehouseAudit>;
  deleteArqueoAlmacen(id: string): Promise<void>;

  sincronizar(): Promise<SyncResult>;
  resetAndReseed?(): Promise<void>;
}
