import * as db from "@/data/mocks";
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
  Producto,
  Profile,
  ProfileCompensationConfig,
  Role,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TasaCambio,
  VisitaProgramada,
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
  CreateSupplierInput,
  CreateUsuarioInput,
  DataProvider,
  DevolucionInput,
  DisbursePayrollInput,
  PaySupplierInput,
  PedidoInput,
  RefundCustomerInput,
  RefundExpenseInput,
  StockMovimientoInput,
  SyncResult,
  TransferCashInput,
  UpdateCashAccountInput,
} from "./provider";
import {
  createCajaCuentaInState,
  createCategoriaFlujoInState,
  createCuentaPorPagarInState,
  createFlujoCajaMovimientoInState,
  createProveedorInState,
  listCajasCuentasInState,
  listCategoriasFlujoInState,
  listCuentasPorPagarInState,
  listFlujoCajaMovimientosInState,
  listPagosProveedoresInState,
  listProveedoresInState,
  registrarAbonoProveedorInState,
  registrarReembolsoClienteInState,
  registrarReembolsoGastoInState,
  transferirEntreCajasInState,
  updateCajaCuentaInState,
  updateCategoriaFlujoInState,
  updateFlujoCajaEstadoInState,
} from "./mock/cashflow";
import {
  createProductoInState,
  createTasaInMocks,
  createUsuarioInState,
  createZonaInState,
  deleteProductoInState,
  deleteZonaInState,
  getConfigFromMocks,
  getPerfilInState,
  getProductoInState,
  getTasaActualFromState,
  listEstadosFromMocks,
  listMunicipiosFromMocks,
  listProductosInState,
  listProfilesInState,
  listZonasInState,
  updateConfigClaveInMocks,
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
  disbursePayrollInState,
  getPayrollPeriodInState,
  listPayrollAdvancesInState,
  listPayrollDetailsInState,
  listPayrollPeriodsInState,
  updatePayrollAdvanceInState,
  updatePayrollDetailInState,
  updatePayrollPeriodInState,
  updateProfileCompensationInState,
} from "./mock/payroll";
import { getTasaActualFromMocks, type MockStateContext } from "./mock/state";
import {
  createDevolucionInState,
  createStockMovimientoInState,
  createVisitaInState,
  deleteStockMovimientoInState,
  listDevolucionesInState,
  listStockInState,
  listVisitasInState,
  updateStockMovimientoInState,
} from "./mock/stock";

export class MockDataProvider implements DataProvider, MockStateContext {
  clientes: Cliente[] = [...db.clientes];
  pedidos: Pedido[] = [...db.pedidos];
  cobros: Cobro[] = [...db.cobros];
  visitas: VisitaProgramada[] = [...db.visitas_programadas];
  devoluciones: Devolucion[] = [...db.devoluciones];
  historial: PedidoHistorial[] = [...db.pedidos_historial];
  stock: StockVehiculo[] = [...db.stock_vehiculo];
  profiles: Profile[] = [...db.profiles];
  zonas: Zona[] = [...db.zonas];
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

  constructor() {
    dataCache.clear();
  }

  tasaActual(divisa: "USD" | "EUR" = "USD"): number {
    return getTasaActualFromMocks(divisa);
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

  async listEstados(): Promise<Estado[]> {
    return listEstadosFromMocks();
  }

  async listMunicipios(): Promise<Municipio[]> {
    return listMunicipiosFromMocks();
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
    return createTasaInMocks(input);
  }

  async getConfig() {
    return getConfigFromMocks();
  }

  async updateConfigClave(
    clave: string,
    valor: number | string | boolean,
  ): Promise<Configuracion> {
    return updateConfigClaveInMocks(clave, valor);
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

  async registrarReembolsoGasto(input: RefundExpenseInput): Promise<CashFlowMovement> {
    return registrarReembolsoGastoInState(this, input);
  }

  async listFlujoCajaMovimientos(cajaId?: string): Promise<CashFlowMovement[]> {
    return listFlujoCajaMovimientosInState(this, cajaId);
  }

  async createFlujoCajaMovimiento(input: CashMovementInput): Promise<CashFlowMovement> {
    return createFlujoCajaMovimientoInState(this, input);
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

  async updatePayrollPeriod(id: string, patch: Partial<PayrollPeriod>): Promise<PayrollPeriod> {
    return updatePayrollPeriodInState(this, id, patch);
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

  async disbursePayroll(input: DisbursePayrollInput): Promise<{
    period: PayrollPeriod;
    movements: CashFlowMovement[];
  }> {
    return disbursePayrollInState(this, input);
  }

  async updateProfileCompensation(
    profileId: string,
    config: ProfileCompensationConfig,
  ): Promise<Profile> {
    return updateProfileCompensationInState(this, profileId, config);
  }

  async sincronizar(): Promise<SyncResult> {
    dataCache.clear();
    return { sincronizados: 0, conflictos: 0 };
  }
}
