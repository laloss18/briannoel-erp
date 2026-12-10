import * as db from "@/data/mocks";
import {
  setRuntimeConfig,
  setRuntimeRates,
} from "@/lib/domain/runtime-store";
import { assignMissingOrderNumbers } from "@/lib/domain/orders";
import { dataCache } from "./cache";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  CedulaTipo,
  Cliente,
  Cobro,
  Configuracion,
  Devolucion,
  Estado,
  Municipio,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  Pedido,
  PedidoHistorial,
  Prize,
  PrizeRedemption,
  PrizeStockMovement,
  Producto,
  Profile,
  ProfileCompensationConfig,
  Role,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TasaCambio,
  VisitaProgramada,
  WarehouseAudit,
  Zona,
} from "@/types";
import type {
  CambioEstadoPedidoInput,
  CashMovementInput,
  CerrarPedidoManualInput,
  ClienteInput,
  CobroEditInput,
  CobroInput,
  CreateCashAccountInput,
  CreateCategoryInput,
  CreatePayableInput,
  CreatePayrollAdvanceInput,
  CreatePayrollPeriodInput,
  CreatePrizeInput,
  CreateSupplierInput,
  CreateUsuarioInput,
  CreateWarehouseAuditInput,
  DataProvider,
  DevolucionInput,
  DisbursePayrollInput,
  PaySupplierInput,
  PedidoInput,
  PrizeStockMovementInput,
  RedeemPrizeInput,
  RefundCustomerInput,
  RefundExpenseInput,
  RefundSupplierInput,
  RegisterPendingProfileInput,
  ReviewRegistrationInput,
  StockMovimientoInput,
  SyncResult,
  TransferCashInput,
  UpdateCashAccountInput,
  UpdatePrizeInput,
} from "./provider";
import {
  createCajaCuentaInState,
  createCategoriaFlujoInState,
  createCuentaPorPagarInState,
  createFlujoCajaMovimientoInState,
  createProveedorInState,
  deleteCajaCuentaInState,
  deleteFlujoCajaMovimientoInState,
  listCajasCuentasInState,
  listCategoriasFlujoInState,
  listCuentasPorPagarInState,
  listFlujoCajaMovimientosInState,
  listPagosProveedoresInState,
  listProveedoresInState,
  registrarAbonoProveedorInState,
  registrarReembolsoClienteInState,
  registrarReembolsoGastoInState,
  registrarReembolsoProveedorInState,
  transferirEntreCajasInState,
  updateCajaCuentaInState,
  updateCategoriaFlujoInState,
  updateFlujoCajaEstadoInState,
  updateFlujoCajaMovimientoInState,
} from "./mock/cashflow";
import {
  createProductoInState,
  createTasaInRuntime,
  createUsuarioInState,
  createZonaInState,
  deleteProductoInState,
  deleteZonaInState,
  getConfigFromRuntime,
  getPerfilInState,
  getProductoInState,
  getTasaActualFromState,
  listEstadosInState,
  listMunicipiosInState,
  listProductosInState,
  listProfilesInState,
  registerPendingProfileInState,
  reviewRegistrationInState,
  listZonasInState,
  updateConfigClaveInRuntime,
  updatePerfilInState,
  updateProductoInState,
  updateZonaInState,
} from "./mock/config";
import {
  createClienteInState,
  deleteClienteInState,
  findClienteByDocumentoInState,
  getClienteInState,
  listClientesInState,
  updateClienteInState,
} from "./mock/customers";
import {
  cambiarEstadoPedidoInState,
  cerrarPedidoManualInState,
  createPedidoInState,
  deletePedidoInState,
  listPedidosInState,
  updatePedidoInState,
} from "./mock/orders";
import {
  createCobroInState,
  deleteCobroInState,
  listCobrosInState,
  updateCobroInState,
  verificarCobroInState,
  verificarCobrosLoteInState,
} from "./mock/payments";
import {
  createPayrollAdvanceInState,
  createPayrollPeriodInState,
  deletePayrollAdvanceInState,
  deletePayrollPeriodInState,
  disbursePayrollInState,
  getPayrollPeriodInState,
  listPayrollAdvancesInState,
  listPayrollDetailsInState,
  listPayrollPeriodsInState,
  recalculatePayrollPeriodInState,
  updatePayrollAdvanceInState,
  updatePayrollDetailInState,
  updatePayrollPeriodInState,
  updateProfileCompensationInState,
} from "./mock/payroll";
import {
  anularCanjePremioInState,
  cambiarModalidadPremioPedidoInState,
  canjearPremioPedidoInState,
  createPremioInState,
  deletePremioInState,
  listCanjesPremiosInState,
  listMovimientosPremiosInState,
  listPremiosInState,
  otorgarConcesionPremioInState,
  registrarMovimientoPremioInState,
  revocarConcesionPremioInState,
  updatePremioInState,
} from "./mock/prizes";
import { getTasaActualFromRuntime, type MockStateContext } from "./mock/state";
import {
  createArqueoAlmacenInState,
  createDevolucionInState,
  createStockMovimientoInState,
  createVisitaInState,
  deleteArqueoAlmacenInState,
  deleteStockMovimientoInState,
  listArqueosAlmacenInState,
  listDevolucionesInState,
  listStockInState,
  listVisitasInState,
  updateStockMovimientoInState,
} from "./mock/stock";

export class MockDataProvider implements DataProvider, MockStateContext {
  clientes: Cliente[] = [...db.clientes];
  pedidos: Pedido[] = assignMissingOrderNumbers([...db.pedidos]);
  cobros: Cobro[] = [...db.cobros];
  visitas: VisitaProgramada[] = [...db.visitas_programadas];
  devoluciones: Devolucion[] = [...db.devoluciones];
  historial: PedidoHistorial[] = [...db.pedidos_historial];
  stock: StockVehiculo[] = [...db.stock_vehiculo];
  profiles: Profile[] = [...db.profiles];
  zonas: Zona[] = [...db.zonas];
  estados: Estado[] = [...db.estados];
  municipios: Municipio[] = [...db.municipios];
  productos: Producto[] = [...(db.productos ?? [])];
  cajas: CashAccount[] = [...(db.cajas_cuentas ?? [])];
  flujoCaja: CashFlowMovement[] = [...(db.flujo_caja_movimientos ?? [])];
  categoriasFlujo: CashCategory[] = [...(db.categorias_flujo ?? [])];
  proveedores: Supplier[] = [...(db.proveedores ?? [])];
  cuentasPorPagar: AccountPayable[] = [...(db.cuentas_por_pagar ?? [])];
  pagosProveedores: SupplierPayment[] = [...(db.pagos_proveedores ?? [])];
  payrollPeriodos: PayrollPeriod[] = [...(db.payroll_periodos ?? [])];
  payrollDetalles: PayrollDetail[] = [...(db.payroll_detalles ?? [])];
  payrollAdelantos: PayrollAdvance[] = [...(db.payroll_adelantos ?? [])];
  premios: Prize[] = [...(db.premios ?? [])];
  movimientosPremios: PrizeStockMovement[] = [...(db.premios_stock_movimientos ?? [])];
  canjesPremios: PrizeRedemption[] = [...(db.canjes_premios ?? [])];
  arqueosAlmacen: WarehouseAudit[] = [];

  constructor() {
    setRuntimeConfig(db.configuracion);
    setRuntimeRates(db.tasas_cambio);
    dataCache.clear();
  }

  tasaActual(divisa: "USD" | "EUR" = "USD"): number {
    return getTasaActualFromRuntime(divisa);
  }

  async getPerfil(userId: string) {
    return getPerfilInState(this, userId);
  }

  async listProfiles(role?: Role) {
    return listProfilesInState(this, role);
  }

  async updatePerfil(
    userId: string,
    patch: Partial<Pick<Profile, "name" | "phone" | "email">>,
  ): Promise<Profile> {
    return updatePerfilInState(this, userId, patch);
  }

  async createUsuario(input: CreateUsuarioInput): Promise<Profile> {
    return createUsuarioInState(this, input);
  }

  async registerPendingProfile(input: RegisterPendingProfileInput): Promise<Profile> {
    return registerPendingProfileInState(this, input);
  }

  async reviewRegistration(
    userId: string,
    decision: ReviewRegistrationInput,
  ): Promise<Profile | null> {
    return reviewRegistrationInState(this, userId, decision);
  }

  async listEstados(): Promise<Estado[]> {
    return listEstadosInState(this);
  }

  async listMunicipios(): Promise<Municipio[]> {
    return listMunicipiosInState(this);
  }

  async listZonas() {
    return listZonasInState(this);
  }

  async createZona(input: { municipio_id: string | null; nombre: string }): Promise<Zona> {
    return createZonaInState(this, input);
  }

  async updateZona(
    id: string,
    patch: { nombre?: string; municipio_id?: string | null },
  ): Promise<Zona> {
    return updateZonaInState(this, id, patch);
  }

  async deleteZona(id: string): Promise<void> {
    return deleteZonaInState(this, id);
  }

  async listProductos(): Promise<Producto[]> {
    return listProductosInState(this);
  }

  async getProducto(id: string): Promise<Producto | null> {
    return getProductoInState(this, id);
  }

  async createProducto(
    input: Omit<Producto, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<Producto> {
    return createProductoInState(this, input);
  }

  async updateProducto(id: string, patch: Partial<Producto>): Promise<Producto> {
    return updateProductoInState(this, id, patch);
  }

  async deleteProducto(id: string): Promise<void> {
    return deleteProductoInState(this, id);
  }

  async listClientes() {
    return listClientesInState(this);
  }

  async getCliente(id: string) {
    return getClienteInState(this, id);
  }

  async findClienteByDocumento(
    cedulaTipo: CedulaTipo,
    cedulaNumero: string,
  ): Promise<Cliente | null> {
    return findClienteByDocumentoInState(this, cedulaTipo, cedulaNumero);
  }

  async createCliente(input: ClienteInput): Promise<Cliente> {
    return createClienteInState(this, input);
  }

  async updateCliente(id: string, patch: Partial<Cliente>): Promise<Cliente> {
    return updateClienteInState(this, id, patch);
  }

  async deleteCliente(id: string): Promise<void> {
    return deleteClienteInState(this, id);
  }

  async listPedidos() {
    return listPedidosInState(this);
  }

  async createPedido(input: PedidoInput): Promise<Pedido> {
    return createPedidoInState(this, input);
  }

  async updatePedido(id: string, patch: Partial<Pedido>): Promise<Pedido> {
    return updatePedidoInState(this, id, patch);
  }

  async cambiarEstadoPedido(input: CambioEstadoPedidoInput): Promise<Pedido> {
    return cambiarEstadoPedidoInState(this, input);
  }

  async cerrarPedidoManual(input: CerrarPedidoManualInput): Promise<Pedido> {
    return cerrarPedidoManualInState(this, input);
  }

  async deletePedido(id: string): Promise<void> {
    return deletePedidoInState(this, id);
  }

  async listHistorial(pedidoId?: string) {
    const todos = [...this.historial];
    return pedidoId ? todos.filter((h) => h.pedido_id === pedidoId) : todos;
  }

  async listCobros(pedidoId?: string) {
    return listCobrosInState(this, pedidoId);
  }

  async createCobro(input: CobroInput): Promise<Cobro> {
    return createCobroInState(this, input);
  }

  async updateCobro(id: string, input: CobroEditInput): Promise<Cobro> {
    return updateCobroInState(this, id, input);
  }

  async verificarCobro(id: string, verificado: boolean, userId: string): Promise<Cobro> {
    return verificarCobroInState(this, id, verificado, userId);
  }

  async verificarCobrosLote(ids: string[], verificado: boolean, userId: string): Promise<number> {
    return verificarCobrosLoteInState(this, ids, verificado, userId);
  }

  async deleteCobro(id: string): Promise<void> {
    return deleteCobroInState(this, id);
  }

  async listDevoluciones(pedidoId?: string) {
    return listDevolucionesInState(this, pedidoId);
  }

  async createDevolucion(input: DevolucionInput): Promise<Devolucion> {
    return createDevolucionInState(this, input);
  }

  async listVisitas() {
    return listVisitasInState(this);
  }

  async createVisita(
    input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<VisitaProgramada> {
    return createVisitaInState(this, input);
  }

  async listStock() {
    return listStockInState(this);
  }

  async createStockMovimiento(input: StockMovimientoInput) {
    return createStockMovimientoInState(this, input);
  }

  async updateStockMovimiento(
    id: string,
    patch: Partial<Pick<StockVehiculo, "tipo_movimiento" | "cantidad" | "notas">>,
  ) {
    return updateStockMovimientoInState(this, id, patch);
  }

  async deleteStockMovimiento(id: string) {
    return deleteStockMovimientoInState(this, id);
  }

  async listRecompensas() {
    return [...db.recompensas];
  }

  async listKpis() {
    return [...db.kpis_diarios];
  }

  async listNominas() {
    return [...db.nominas];
  }

  async listTasas() {
    return [...db.tasas_cambio];
  }

  async getTasaActual(divisa: "USD" | "EUR" = "USD"): Promise<TasaCambio | null> {
    return getTasaActualFromState(divisa);
  }

  async createTasa(input: {
    tasa: number;
    moneda_origen?: "USD" | "EUR";
    fuente?: "BCV" | "manual";
  }): Promise<TasaCambio> {
    return createTasaInRuntime(input);
  }

  async getConfig() {
    return getConfigFromRuntime();
  }

  async updateConfigClave(
    clave: string,
    valor: number | string | boolean,
  ): Promise<Configuracion> {
    return updateConfigClaveInRuntime(clave, valor);
  }

  async listCajasCuentas(): Promise<CashAccount[]> {
    return listCajasCuentasInState(this);
  }

  async createCajaCuenta(input: CreateCashAccountInput): Promise<CashAccount> {
    return createCajaCuentaInState(this, input);
  }

  async updateCajaCuenta(id: string, patch: UpdateCashAccountInput): Promise<CashAccount> {
    return updateCajaCuentaInState(this, id, patch);
  }

  async deleteCajaCuenta(id: string): Promise<void> {
    return deleteCajaCuentaInState(this, id);
  }

  async listCategoriasFlujo(): Promise<CashCategory[]> {
    return listCategoriasFlujoInState(this);
  }

  async createCategoriaFlujo(input: CreateCategoryInput): Promise<CashCategory> {
    return createCategoriaFlujoInState(this, input);
  }

  async updateCategoriaFlujo(
    id: string,
    patch: Partial<Pick<CashCategory, "nombre" | "activo">>,
  ): Promise<CashCategory> {
    return updateCategoriaFlujoInState(this, id, patch);
  }

  async listProveedores(): Promise<Supplier[]> {
    return listProveedoresInState(this);
  }

  async createProveedor(input: CreateSupplierInput): Promise<Supplier> {
    return createProveedorInState(this, input);
  }

  async listCuentasPorPagar(): Promise<AccountPayable[]> {
    return listCuentasPorPagarInState(this);
  }

  async createCuentaPorPagar(input: CreatePayableInput): Promise<AccountPayable> {
    return createCuentaPorPagarInState(this, input);
  }

  async listPagosProveedores(cuentaPorPagarId?: string): Promise<SupplierPayment[]> {
    return listPagosProveedoresInState(this, cuentaPorPagarId);
  }

  async registrarAbonoProveedor(input: PaySupplierInput): Promise<SupplierPayment> {
    return registrarAbonoProveedorInState(this, input);
  }

  async registrarReembolsoCliente(input: RefundCustomerInput): Promise<CashFlowMovement> {
    return registrarReembolsoClienteInState(this, input);
  }

  async registrarReembolsoProveedor(input: RefundSupplierInput): Promise<CashFlowMovement> {
    return registrarReembolsoProveedorInState(this, input);
  }

  async registrarReembolsoGasto(input: RefundExpenseInput): Promise<CashFlowMovement> {
    return registrarReembolsoGastoInState(this, input);
  }

  async listFlujoCajaMovimientos(cajaId?: string): Promise<CashFlowMovement[]> {
    return listFlujoCajaMovimientosInState(this, cajaId);
  }

  async createFlujoCajaMovimiento(input: CashMovementInput): Promise<CashFlowMovement> {
    return createFlujoCajaMovimientoInState(this, input);
  }

  async updateFlujoCajaMovimiento(
    id: string,
    patch: Partial<CashMovementInput>,
  ): Promise<CashFlowMovement> {
    return updateFlujoCajaMovimientoInState(this, id, patch);
  }

  async deleteFlujoCajaMovimiento(id: string): Promise<void> {
    return deleteFlujoCajaMovimientoInState(this, id);
  }

  async updateFlujoCajaEstado(
    id: string,
    estado: CashFlowMovement["estado"],
    aprobadoPor: string,
  ): Promise<CashFlowMovement> {
    return updateFlujoCajaEstadoInState(this, id, estado, aprobadoPor);
  }

  async transferirEntreCajas(input: TransferCashInput): Promise<CashFlowMovement> {
    return transferirEntreCajasInState(this, input);
  }

  async listPayrollPeriods(): Promise<PayrollPeriod[]> {
    return listPayrollPeriodsInState(this);
  }

  async getPayrollPeriod(id: string): Promise<PayrollPeriod | null> {
    return getPayrollPeriodInState(this, id);
  }

  async createPayrollPeriod(input: CreatePayrollPeriodInput): Promise<PayrollPeriod> {
    return createPayrollPeriodInState(this, input);
  }

  async recalculatePayrollPeriod(
    periodId: string,
  ): Promise<{ period: PayrollPeriod; details: PayrollDetail[] }> {
    return recalculatePayrollPeriodInState(this, periodId);
  }

  async updatePayrollPeriod(id: string, patch: Partial<PayrollPeriod>): Promise<PayrollPeriod> {
    return updatePayrollPeriodInState(this, id, patch);
  }

  async deletePayrollPeriod(id: string): Promise<void> {
    await deletePayrollPeriodInState(this, id);
  }

  async listPayrollDetails(periodId?: string): Promise<PayrollDetail[]> {
    return listPayrollDetailsInState(this, periodId);
  }

  async updatePayrollDetail(id: string, patch: Partial<PayrollDetail>): Promise<PayrollDetail> {
    return updatePayrollDetailInState(this, id, patch);
  }

  async listPayrollAdvances(collaboratorId?: string): Promise<PayrollAdvance[]> {
    return listPayrollAdvancesInState(this, collaboratorId);
  }

  async createPayrollAdvance(input: CreatePayrollAdvanceInput): Promise<PayrollAdvance> {
    return createPayrollAdvanceInState(this, input);
  }

  async updatePayrollAdvance(
    id: string,
    patch: Partial<PayrollAdvance>,
  ): Promise<PayrollAdvance> {
    return updatePayrollAdvanceInState(this, id, patch);
  }

  async deletePayrollAdvance(id: string): Promise<void> {
    await deletePayrollAdvanceInState(this, id);
  }

  async disbursePayroll(input: DisbursePayrollInput): Promise<{
    period: PayrollPeriod;
    movements: CashFlowMovement[];
  }> {
    return disbursePayrollInState(this, input);
  }

  async updateProfileCompensation(
    profileId: string,
    config: ProfileCompensationConfig | null,
  ): Promise<Profile> {
    return updateProfileCompensationInState(this, profileId, config);
  }

  async listPremios(): Promise<Prize[]> {
    return listPremiosInState(this);
  }

  async createPremio(input: CreatePrizeInput): Promise<Prize> {
    return createPremioInState(this, input);
  }

  async updatePremio(id: string, patch: UpdatePrizeInput): Promise<Prize> {
    return updatePremioInState(this, id, patch);
  }

  async deletePremio(id: string): Promise<void> {
    return deletePremioInState(this, id);
  }

  async listMovimientosPremios(premioId?: string): Promise<PrizeStockMovement[]> {
    return listMovimientosPremiosInState(this, premioId);
  }

  async registrarMovimientoPremio(input: PrizeStockMovementInput): Promise<PrizeStockMovement> {
    return registrarMovimientoPremioInState(this, input);
  }

  async listCanjesPremios(pedidoId?: string): Promise<PrizeRedemption[]> {
    return listCanjesPremiosInState(this, pedidoId);
  }

  async canjearPremioPedido(input: RedeemPrizeInput): Promise<PrizeRedemption> {
    return canjearPremioPedidoInState(this, input);
  }

  async anularCanjePremio(
    canjeId: string,
    anuladoPor: string,
    motivo: string,
  ): Promise<PrizeRedemption> {
    return anularCanjePremioInState(this, canjeId, anuladoPor, motivo);
  }

  async otorgarConcesionPremio(
    pedidoId: string,
    usuarioId: string,
    motivo: string,
  ): Promise<Pedido> {
    return otorgarConcesionPremioInState(this, pedidoId, usuarioId, motivo);
  }

  async revocarConcesionPremio(
    pedidoId: string,
    usuarioId: string,
    motivo: string,
  ): Promise<Pedido> {
    return revocarConcesionPremioInState(this, pedidoId, usuarioId, motivo);
  }

  async cambiarModalidadPremioPedido(
    pedidoId: string,
    conPremio: boolean,
    usuarioId: string,
    motivo?: string,
    premioSolicitado?: { id: string; nombre: string } | null,
  ): Promise<Pedido> {
    return cambiarModalidadPremioPedidoInState(
      this,
      pedidoId,
      conPremio,
      usuarioId,
      motivo,
      premioSolicitado,
    );
  }

  async listArqueosAlmacen(supervisorId?: string): Promise<WarehouseAudit[]> {
    return listArqueosAlmacenInState(this, supervisorId);
  }

  async createArqueoAlmacen(input: CreateWarehouseAuditInput): Promise<WarehouseAudit> {
    return createArqueoAlmacenInState(this, input);
  }

  async deleteArqueoAlmacen(id: string): Promise<void> {
    return deleteArqueoAlmacenInState(this, id);
  }

  async sincronizar(): Promise<SyncResult> {
    dataCache.clear();
    return { sincronizados: 0, conflictos: 0 };
  }
}
