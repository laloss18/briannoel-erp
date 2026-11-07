import * as db from "@/data/mocks";
import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Configuracion,
  Customer,
  Devolucion,
  ExchangeRate,
  Order,
  Payment,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  Product,
  Profile,
  ProfileCompensationConfig,
  Supplier,
  SupplierPayment,
  VehicleStock,
  VisitaProgramada,
  Zone,
} from "@/types";
import { dataCache } from "./cache";
import { MockDataProvider } from "./mock-provider";
import {
  clearAllOfflineData,
  enqueuePending,
  listSynced,
  putSynced,
  removeSynced,
  seedIfEmpty,
} from "./offline/db";
import type { MutationAction, MutationEntity, PendingMutation } from "./offline/types";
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
  DevolucionInput,
  DisbursePayrollInput,
  PaySupplierInput,
  PedidoInput,
  RefundCustomerInput,
  RefundExpenseInput,
  StockMovimientoInput,
  TransferCashInput,
  UpdateCashAccountInput,
} from "./provider";

export class IndexedDbDataProvider extends MockDataProvider {
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  constructor() {
    super();
    if (typeof window !== "undefined") {
      (window as unknown as { __briannoel_reset_db?: () => Promise<void> }).__briannoel_reset_db =
        () => this.resetAndReseed();
      if (typeof window.indexedDB !== "undefined") {
        this.init();
      }
    }
  }

  private buildSeedPayload() {
    return {
      clientes: this.clientes,
      pedidos: this.pedidos,
      cobros: this.cobros,
      zonas: this.zonas,
      productos: this.productos,
      stock: this.stock,
      profiles: this.profiles,
      tasas: db.tasas_cambio,
      configuracion: db.configuracion,
      estados: db.estados,
      municipios: db.municipios,
      visitas: this.visitas,
      devoluciones: this.devoluciones,
      cajas: this.cajas,
      flujoCaja: this.flujoCaja,
      categoriasFlujo: this.categoriasFlujo,
      proveedores: this.proveedores,
      cuentasPorPagar: this.cuentasPorPagar,
      pagosProveedores: this.pagosProveedores,
      payrollPeriodos: this.payrollPeriodos,
      payrollDetalles: this.payrollDetalles,
      payrollAdelantos: this.payrollAdelantos,
    };
  }

  private async syncAndEnqueue<T extends { id: string; version?: number }>(
    entidad: MutationEntity,
    accion: MutationAction,
    record: T,
    payload: unknown,
  ): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const version = typeof record.version === "number" ? record.version : 1;
      await putSynced(entidad, record.id, record, version);
      const mutation: PendingMutation = {
        id: generateUuid(),
        entidad,
        accion,
        registroId: record.id,
        payload,
        version,
        timestamp: new Date().toISOString(),
        intentos: 0,
      };
      await enqueuePending(mutation);
    } catch (err) {
      console.warn(`[IndexedDbDataProvider] Failed to persist ${entidad} (${accion}) offline:`, err);
    }
  }

  async init(): Promise<void> {
    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") return;
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const seeded = await seedIfEmpty(this.buildSeedPayload());

        if (!seeded) {
          const [
            customersDb,
            ordersDb,
            paymentsDb,
            zonesDb,
            productsDb,
            stockDb,
            profilesDb,
            ratesDb,
            configDb,
            visitasDb,
            devolucionesDb,
            cajasDb,
            flujoDb,
            categoriasDb,
            proveedoresDb,
            cxpDb,
            pagosProvDb,
            payrollPerDb,
            payrollDetDb,
            payrollAdvDb,
          ] = await Promise.all([
            listSynced<Customer>("cliente"),
            listSynced<Order>("pedido"),
            listSynced<Payment>("cobro"),
            listSynced<Zone>("zona"),
            listSynced<Product>("producto"),
            listSynced<VehicleStock>("stock"),
            listSynced<Profile>("perfil"),
            listSynced<ExchangeRate>("tasa"),
            listSynced<Configuracion>("configuracion"),
            listSynced<VisitaProgramada>("visita"),
            listSynced<Devolucion>("devolucion"),
            listSynced<CashAccount>("caja_cuenta"),
            listSynced<CashFlowMovement>("flujo_caja"),
            listSynced<CashCategory>("categoria_flujo"),
            listSynced<Supplier>("proveedor"),
            listSynced<AccountPayable>("cuenta_por_pagar"),
            listSynced<SupplierPayment>("pago_proveedor"),
            listSynced<PayrollPeriod>("nomina_periodo"),
            listSynced<PayrollDetail>("nomina_detalle"),
            listSynced<PayrollAdvance>("nomina_adelanto"),
          ]);

          if (customersDb.length > 0) this.clientes = customersDb;
          if (ordersDb.length > 0) this.pedidos = ordersDb;
          if (paymentsDb.length > 0) this.cobros = paymentsDb;
          if (zonesDb.length > 0) this.zonas = zonesDb;
          if (productsDb.length > 0) this.productos = productsDb;
          if (stockDb.length > 0) this.stock = stockDb;
          if (profilesDb.length > 0) this.profiles = profilesDb;
          if (visitasDb.length > 0) this.visitas = visitasDb;
          if (devolucionesDb.length > 0) this.devoluciones = devolucionesDb;
          if (cajasDb.length > 0) this.cajas = cajasDb;
          if (flujoDb.length > 0) this.flujoCaja = flujoDb;
          if (categoriasDb.length > 0) this.categoriasFlujo = categoriasDb;
          if (proveedoresDb.length > 0) this.proveedores = proveedoresDb;
          if (cxpDb.length > 0) this.cuentasPorPagar = cxpDb;
          if (pagosProvDb.length > 0) this.pagosProveedores = pagosProvDb;
          if (payrollPerDb.length > 0) this.payrollPeriodos = payrollPerDb;
          if (payrollDetDb.length > 0) this.payrollDetalles = payrollDetDb;
          if (payrollAdvDb.length > 0) this.payrollAdelantos = payrollAdvDb;

          if (ratesDb.length > 0) {
            db.tasas_cambio.length = 0;
            db.tasas_cambio.push(...ratesDb.sort((a, b) => (a.fecha < b.fecha ? 1 : -1)));
          }
          if (configDb.length > 0) {
            db.configuracion.length = 0;
            db.configuracion.push(...configDb);
          }
        }

        this.initialized = true;
        dataCache.clear();
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to initialize IndexedDB:", err);
      }
    })();

    return this.initPromise;
  }

  private async ensureInitialized() {
    if (typeof window === "undefined") return;
    if (!this.initialized) {
      await this.init();
    }
  }

  override async listClientes(): Promise<Customer[]> {
    await this.ensureInitialized();
    return super.listClientes();
  }

  override async getCliente(id: string): Promise<Customer | null> {
    await this.ensureInitialized();
    return super.getCliente(id);
  }

  override async listPedidos(): Promise<Order[]> {
    await this.ensureInitialized();
    return super.listPedidos();
  }

  override async listCobros(pedidoId?: string): Promise<Payment[]> {
    await this.ensureInitialized();
    return super.listCobros(pedidoId);
  }

  override async listProductos(): Promise<Product[]> {
    await this.ensureInitialized();
    return super.listProductos();
  }

  override async listZonas(): Promise<Zone[]> {
    await this.ensureInitialized();
    return super.listZonas();
  }

  override async listStock(): Promise<VehicleStock[]> {
    await this.ensureInitialized();
    return super.listStock();
  }

  override async listCajasCuentas(): Promise<CashAccount[]> {
    await this.ensureInitialized();
    return super.listCajasCuentas();
  }

  override async listFlujoCajaMovimientos(cajaId?: string): Promise<CashFlowMovement[]> {
    await this.ensureInitialized();
    return super.listFlujoCajaMovimientos(cajaId);
  }

  override async listCategoriasFlujo(): Promise<CashCategory[]> {
    await this.ensureInitialized();
    return super.listCategoriasFlujo();
  }

  override async listProveedores(): Promise<Supplier[]> {
    await this.ensureInitialized();
    return super.listProveedores();
  }

  override async listCuentasPorPagar(): Promise<AccountPayable[]> {
    await this.ensureInitialized();
    return super.listCuentasPorPagar();
  }

  override async listPagosProveedores(cuentaPorPagarId?: string): Promise<SupplierPayment[]> {
    await this.ensureInitialized();
    return super.listPagosProveedores(cuentaPorPagarId);
  }

  override async listPayrollPeriods(): Promise<PayrollPeriod[]> {
    await this.ensureInitialized();
    return super.listPayrollPeriods();
  }

  override async listPayrollDetails(periodId?: string): Promise<PayrollDetail[]> {
    await this.ensureInitialized();
    return super.listPayrollDetails(periodId);
  }

  override async listPayrollAdvances(collaboratorId?: string): Promise<PayrollAdvance[]> {
    await this.ensureInitialized();
    return super.listPayrollAdvances(collaboratorId);
  }

  override async getConfig(): Promise<Configuracion[]> {
    await this.ensureInitialized();
    return super.getConfig();
  }

  override async updateConfigClave(
    clave: string,
    valor: number | string | boolean,
  ): Promise<Configuracion> {
    await this.ensureInitialized();
    const updated = await super.updateConfigClave(clave, valor);
    await this.syncAndEnqueue("configuracion", "update", updated, { clave, valor });
    return updated;
  }

  override async createPedido(input: PedidoInput): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.createPedido(input);
    await this.syncAndEnqueue("pedido", "create", order, input);

    if (typeof window !== "undefined") {
      const customer = this.clientes.find((c) => c.id === order.cliente_id);
      if (customer) {
        await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
      }
    }
    return order;
  }

  override async cambiarEstadoPedido(input: CambioEstadoPedidoInput): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.cambiarEstadoPedido(input);
    await this.syncAndEnqueue("pedido", "update", order, input);
    return order;
  }

  override async cerrarPedidoManual(input: CerrarPedidoManualInput): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.cerrarPedidoManual(input);
    await this.syncAndEnqueue("pedido", "update", order, input);
    return order;
  }

  override async updatePedido(id: string, patch: Partial<Order>): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.updatePedido(id, patch);
    await this.syncAndEnqueue("pedido", "update", order, patch);
    return order;
  }

  override async deletePedido(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deletePedido(id);
    const order = this.pedidos.find((p) => p.id === id);
    if (order) {
      await this.syncAndEnqueue("pedido", "delete", order, { id });
    }
  }

  override async createCobro(input: CobroInput): Promise<Payment> {
    await this.ensureInitialized();
    const payment = await super.createCobro(input);
    await this.syncAndEnqueue("cobro", "create", payment, input);

    if (typeof window !== "undefined") {
      if (payment.pedido_id) {
        const order = this.pedidos.find((p) => p.id === payment.pedido_id);
        if (order) await putSynced("pedido", order.id, order, order.version).catch(() => {});
      }
      const customer = this.clientes.find((c) => c.id === payment.cliente_id);
      if (customer) await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
    }
    return payment;
  }

  override async updateCobro(id: string, input: CobroEditInput): Promise<Payment> {
    await this.ensureInitialized();
    const payment = await super.updateCobro(id, input);
    await this.syncAndEnqueue("cobro", "update", payment, input);

    if (typeof window !== "undefined" && payment.pedido_id) {
      const order = this.pedidos.find((p) => p.id === payment.pedido_id);
      if (order) await putSynced("pedido", order.id, order, order.version).catch(() => {});
    }
    return payment;
  }

  override async deleteCobro(id: string): Promise<void> {
    await this.ensureInitialized();
    const existing = this.cobros.find((c) => c.id === id);
    const pedidoId = existing?.pedido_id;
    const clienteId = existing?.cliente_id;
    const wasWallet = existing?.metodo_pago === "saldo_a_favor";

    await super.deleteCobro(id);

    if (typeof window !== "undefined") {
      try {
        const deletedPayment = this.cobros.find((c) => c.id === id);
        if (deletedPayment) {
          await this.syncAndEnqueue("cobro", "delete", deletedPayment, { id });
        }
        if (pedidoId) {
          const order = this.pedidos.find((p) => p.id === pedidoId);
          if (order) await putSynced("pedido", order.id, order, order.version);
        }
        if (wasWallet && clienteId) {
          const customer = this.clientes.find((c) => c.id === clienteId);
          if (customer) await putSynced("cliente", customer.id, customer, customer.version);
        }
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist payment deletion offline:", err);
      }
    }
  }

  override async verificarCobro(id: string, verificado: boolean, userId: string): Promise<Payment> {
    await this.ensureInitialized();
    const payment = await super.verificarCobro(id, verificado, userId);
    if (typeof window !== "undefined") {
      await putSynced("cobro", payment.id, payment, 1).catch(() => {});
    }
    return payment;
  }

  override async verificarCobrosLote(
    ids: string[],
    verificado: boolean,
    userId: string,
  ): Promise<number> {
    await this.ensureInitialized();
    const count = await super.verificarCobrosLote(ids, verificado, userId);

    if (typeof window !== "undefined" && count > 0) {
      const idsSet = new Set(ids);
      for (const payment of this.cobros) {
        if (idsSet.has(payment.id)) {
          await putSynced("cobro", payment.id, payment, 1).catch(() => {});
        }
      }
    }
    return count;
  }

  override async createCliente(input: ClienteInput): Promise<Customer> {
    await this.ensureInitialized();
    const customer = await super.createCliente(input);
    await this.syncAndEnqueue("cliente", "create", customer, input);
    return customer;
  }

  override async updateCliente(id: string, patch: Partial<ClienteInput>): Promise<Customer> {
    await this.ensureInitialized();
    const customer = await super.updateCliente(id, patch);
    await this.syncAndEnqueue("cliente", "update", customer, patch);
    return customer;
  }

  override async deleteCliente(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteCliente(id);
    const customer = this.clientes.find((c) => c.id === id);
    if (customer) {
      await this.syncAndEnqueue("cliente", "delete", customer, { deleted_at: customer.deleted_at });
    }
  }

  override async createProducto(
    input: Omit<Product, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<Product> {
    await this.ensureInitialized();
    const product = await super.createProducto(input);
    await this.syncAndEnqueue("producto", "create", product, input);
    return product;
  }

  override async updateProducto(id: string, patch: Partial<Product>): Promise<Product> {
    await this.ensureInitialized();
    const product = await super.updateProducto(id, patch);
    await this.syncAndEnqueue("producto", "update", product, patch);
    return product;
  }

  override async deleteProducto(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteProducto(id);
    const product = this.productos.find((p) => p.id === id);
    if (product) {
      await this.syncAndEnqueue("producto", "delete", product, { deleted_at: product.deleted_at });
    }
  }

  override async createZona(input: { municipio_id: string | null; nombre: string }): Promise<Zone> {
    await this.ensureInitialized();
    const zone = await super.createZona(input);
    await this.syncAndEnqueue("zona", "create", zone, input);
    return zone;
  }

  override async deleteZona(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteZona(id);

    if (typeof window !== "undefined") {
      try {
        await removeSynced("zona", id);
        await enqueuePending({
          id: generateUuid(),
          entidad: "zona",
          accion: "delete",
          registroId: id,
          payload: { id },
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        });
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist zone deletion offline:", err);
      }
    }
  }

  override async createStockMovimiento(input: StockMovimientoInput): Promise<VehicleStock> {
    await this.ensureInitialized();
    const movement = await super.createStockMovimiento(input);
    await this.syncAndEnqueue("stock", "create", movement, input);
    return movement;
  }

  override async createDevolucion(input: DevolucionInput): Promise<Devolucion> {
    await this.ensureInitialized();
    const dev = await super.createDevolucion(input);
    await this.syncAndEnqueue("devolucion", "create", dev, input);
    return dev;
  }

  override async createVisita(
    input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<VisitaProgramada> {
    await this.ensureInitialized();
    const visita = await super.createVisita(input);
    await this.syncAndEnqueue("visita", "create", visita, input);
    return visita;
  }

  override async createCajaCuenta(input: CreateCashAccountInput): Promise<CashAccount> {
    await this.ensureInitialized();
    const account = await super.createCajaCuenta(input);
    await this.syncAndEnqueue("caja_cuenta", "create", account, input);
    return account;
  }

  override async updateCajaCuenta(id: string, patch: UpdateCashAccountInput): Promise<CashAccount> {
    await this.ensureInitialized();
    const account = await super.updateCajaCuenta(id, patch);
    await this.syncAndEnqueue("caja_cuenta", "update", account, patch);
    return account;
  }

  override async createCategoriaFlujo(input: CreateCategoryInput): Promise<CashCategory> {
    await this.ensureInitialized();
    const cat = await super.createCategoriaFlujo(input);
    await this.syncAndEnqueue("categoria_flujo", "create", cat, input);
    return cat;
  }

  override async updateCategoriaFlujo(
    id: string,
    patch: Partial<Pick<CashCategory, "nombre" | "activo">>,
  ): Promise<CashCategory> {
    await this.ensureInitialized();
    const cat = await super.updateCategoriaFlujo(id, patch);
    await this.syncAndEnqueue("categoria_flujo", "update", cat, patch);
    return cat;
  }

  override async createProveedor(input: CreateSupplierInput): Promise<Supplier> {
    await this.ensureInitialized();
    const supplier = await super.createProveedor(input);
    await this.syncAndEnqueue("proveedor", "create", supplier, input);
    return supplier;
  }

  override async createCuentaPorPagar(input: CreatePayableInput): Promise<AccountPayable> {
    await this.ensureInitialized();
    const payable = await super.createCuentaPorPagar(input);
    await this.syncAndEnqueue("cuenta_por_pagar", "create", payable, input);
    return payable;
  }

  override async registrarAbonoProveedor(input: PaySupplierInput): Promise<SupplierPayment> {
    await this.ensureInitialized();
    const payment = await super.registrarAbonoProveedor(input);
    await this.syncAndEnqueue("pago_proveedor", "create", payment, input);
    return payment;
  }

  override async createFlujoCajaMovimiento(input: CashMovementInput): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.createFlujoCajaMovimiento(input);
    await this.syncAndEnqueue("flujo_caja", "create", mov, input);
    const acc = this.cajas.find((c) => c.id === mov.caja_cuenta_id);
    if (acc && typeof window !== "undefined") {
      await putSynced("caja_cuenta", acc.id, acc, 1).catch(() => {});
    }
    return mov;
  }

  override async updateFlujoCajaEstado(
    id: string,
    estado: CashFlowMovement["estado"],
    aprobadoPor: string,
  ): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.updateFlujoCajaEstado(id, estado, aprobadoPor);
    await this.syncAndEnqueue("flujo_caja", "update", mov, { id, estado, aprobadoPor });
    return mov;
  }

  override async transferirEntreCajas(input: TransferCashInput): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.transferirEntreCajas(input);
    await this.syncAndEnqueue("flujo_caja", "create", mov, input);
    return mov;
  }

  override async registrarReembolsoCliente(input: RefundCustomerInput): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.registrarReembolsoCliente(input);
    await this.syncAndEnqueue("flujo_caja", "create", mov, input);
    return mov;
  }

  override async registrarReembolsoGasto(input: RefundExpenseInput): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.registrarReembolsoGasto(input);
    await this.syncAndEnqueue("flujo_caja", "create", mov, input);
    return mov;
  }

  override async createPayrollPeriod(input: CreatePayrollPeriodInput): Promise<PayrollPeriod> {
    await this.ensureInitialized();
    const period = await super.createPayrollPeriod(input);
    await this.syncAndEnqueue("nomina_periodo", "create", period, input);
    for (const det of this.payrollDetalles.filter((d) => d.nomina_periodo_id === period.id)) {
      await putSynced("nomina_detalle", det.id, det, 1).catch(() => {});
    }
    return period;
  }

  override async updatePayrollPeriod(
    id: string,
    patch: Partial<PayrollPeriod>,
  ): Promise<PayrollPeriod> {
    await this.ensureInitialized();
    const period = await super.updatePayrollPeriod(id, patch);
    await this.syncAndEnqueue("nomina_periodo", "update", period, patch);
    return period;
  }

  override async updatePayrollDetail(
    id: string,
    patch: Partial<PayrollDetail>,
  ): Promise<PayrollDetail> {
    await this.ensureInitialized();
    const detail = await super.updatePayrollDetail(id, patch);
    await this.syncAndEnqueue("nomina_detalle", "update", detail, patch);
    return detail;
  }

  override async createPayrollAdvance(input: CreatePayrollAdvanceInput): Promise<PayrollAdvance> {
    await this.ensureInitialized();
    const advance = await super.createPayrollAdvance(input);
    await this.syncAndEnqueue("nomina_adelanto", "create", advance, input);
    return advance;
  }

  override async updatePayrollAdvance(
    id: string,
    patch: Partial<PayrollAdvance>,
  ): Promise<PayrollAdvance> {
    await this.ensureInitialized();
    const advance = await super.updatePayrollAdvance(id, patch);
    await this.syncAndEnqueue("nomina_adelanto", "update", advance, patch);
    return advance;
  }

  override async disbursePayroll(
    input: DisbursePayrollInput,
  ): Promise<{ period: PayrollPeriod; movements: CashFlowMovement[] }> {
    await this.ensureInitialized();
    const res = await super.disbursePayroll(input);
    await this.syncAndEnqueue("nomina_periodo", "update", res.period, input);
    for (const mov of res.movements) {
      await putSynced("flujo_caja", mov.id, mov, 1).catch(() => {});
    }
    return res;
  }

  override async updateProfileCompensation(
    profileId: string,
    config: ProfileCompensationConfig,
  ): Promise<Profile> {
    await this.ensureInitialized();
    const profile = await super.updateProfileCompensation(profileId, config);
    await this.syncAndEnqueue("perfil", "update", profile, { profileId, config });
    return profile;
  }

  override async listTasas(): Promise<ExchangeRate[]> {
    await this.ensureInitialized();
    const synced = await listSynced<ExchangeRate>("tasa");
    if (synced.length > 0) {
      return synced.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    }
    return super.listTasas();
  }

  override async getTasaActual(currency: "USD" | "EUR" = "USD"): Promise<ExchangeRate | null> {
    await this.ensureInitialized();
    const rates = await this.listTasas();
    const filtered = rates.filter((r) => (r.moneda_origen ?? "USD") === currency);
    if (filtered.length > 0) return filtered[0];
    return super.getTasaActual(currency);
  }

  override async createTasa(input: {
    tasa: number;
    moneda_origen?: "USD" | "EUR";
    fuente?: "BCV" | "manual";
  }): Promise<ExchangeRate> {
    await this.ensureInitialized();
    const rate = await super.createTasa(input);
    await this.syncAndEnqueue("tasa", "create", rate, input);

    if (typeof window !== "undefined") {
      setStoredExchangeRate(rate.tasa, rate.moneda_origen ?? "USD");
      window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: rate }));
    }
    return rate;
  }

  async resetAndReseed(): Promise<void> {
    this.clientes = [...db.clientes];
    this.pedidos = [...db.pedidos];
    this.cobros = [...db.cobros];
    this.zonas = [...db.zonas];
    this.productos = [...db.productos];
    this.stock = [...db.stock_vehiculo];
    this.profiles = [...db.profiles];
    this.visitas = [...db.visitas_programadas];
    this.devoluciones = [...db.devoluciones];
    this.cajas = [...(db.cajas_cuentas ?? [])];
    this.flujoCaja = [...(db.flujo_caja_movimientos ?? [])];
    this.categoriasFlujo = [...(db.categorias_flujo ?? [])];
    this.proveedores = [...(db.proveedores ?? [])];
    this.cuentasPorPagar = [...(db.cuentas_por_pagar ?? [])];
    this.pagosProveedores = [...(db.pagos_proveedores ?? [])];
    this.payrollPeriodos = [...(db.payroll_periodos ?? [])];
    this.payrollDetalles = [...(db.payroll_detalles ?? [])];
    this.payrollAdelantos = [...(db.payroll_adelantos ?? [])];

    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
      return;
    }

    try {
      await clearAllOfflineData();
    } catch {
      // Ignore if stores could not be cleared
    }

    this.initialized = false;
    this.initPromise = null;

    try {
      await seedIfEmpty(this.buildSeedPayload());
    } catch (err) {
      console.warn("[IndexedDbDataProvider] Error during resetAndReseed seeding:", err);
    }

    this.initialized = true;
    dataCache.clear();
  }
}
