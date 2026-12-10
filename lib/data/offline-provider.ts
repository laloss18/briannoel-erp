import * as db from "@/data/mocks";
import { setRuntimeConfig, setRuntimeRates } from "@/lib/domain/runtime-store";
import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import { assignMissingOrderNumbers } from "@/lib/domain/orders";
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
  Prize,
  PrizeRedemption,
  PrizeStockMovement,
  Product,
  Profile,
  ProfileCompensationConfig,
  Role,
  Supplier,
  SupplierPayment,
  VehicleStock,
  VisitaProgramada,
  WarehouseAudit,
  Zone,
} from "@/types";
import { dataCache } from "./cache";
import { deletePayrollPeriodInState } from "./mock/payroll";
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
  CreatePrizeInput,
  CreateSupplierInput,
  CreateWarehouseAuditInput,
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
  TransferCashInput,
  UpdateCashAccountInput,
  UpdatePrizeInput,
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
      premios: this.premios,
      movimientosPremios: this.movimientosPremios,
      canjesPremios: this.canjesPremios,
      arqueosAlmacen: this.arqueosAlmacen,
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
            premiosDb,
            movPremiosDb,
            canjesPremiosDb,
            arqueosAlmacenDb,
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
            listSynced<Prize>("premio"),
            listSynced<PrizeStockMovement>("premio_stock"),
            listSynced<PrizeRedemption>("canje_premio"),
            listSynced<WarehouseAudit>("arqueo_almacen"),
          ]);

          if (customersDb.length > 0) this.clientes = customersDb;
          if (ordersDb.length > 0) this.pedidos = assignMissingOrderNumbers(ordersDb);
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

          // Idempotent backfill for browsers with previously populated IndexedDB (ADR-44)
          if (premiosDb.length > 0) {
            this.premios = premiosDb;
          } else if (this.premios.length > 0) {
            await Promise.all(this.premios.map((p) => putSynced("premio", p.id, p, p.version)));
          }
          if (movPremiosDb.length > 0) {
            this.movimientosPremios = movPremiosDb;
          } else if (this.movimientosPremios.length > 0) {
            await Promise.all(
              this.movimientosPremios.map((m) => putSynced("premio_stock", m.id, m, m.version)),
            );
          }
          if (canjesPremiosDb.length > 0) {
            this.canjesPremios = canjesPremiosDb;
          }
          if (arqueosAlmacenDb.length > 0) {
            this.arqueosAlmacen = arqueosAlmacenDb;
          }

          if (ratesDb.length > 0) {
            setRuntimeRates(ratesDb);
          }
          if (configDb.length > 0) {
            const existingKeys = new Set(configDb.map((c) => c.clave));
            const missingSeedConfigs = db.configuracion.filter((c) => !existingKeys.has(c.clave));
            if (missingSeedConfigs.length > 0) {
              await Promise.all(
                missingSeedConfigs.map((c) => putSynced("configuracion", c.id, c, 1)),
              );
              configDb.push(...missingSeedConfigs);
            }
            setRuntimeConfig(configDb);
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

    if (typeof window !== "undefined") {
      const customer = this.clientes.find((c) => c.id === order.cliente_id);
      if (customer) {
        await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
      }
    }
    return order;
  }

  override async updatePedido(id: string, patch: Partial<Order>): Promise<Order> {
    await this.ensureInitialized();
    const prevHistCount = this.historial.length;
    const order = await super.updatePedido(id, patch);
    await this.syncAndEnqueue("pedido", "update", order, patch);
    if (this.historial.length > prevHistCount) {
      const newEntries = this.historial.slice(prevHistCount);
      for (const entry of newEntries) {
        await this.syncAndEnqueue("pedido_historial", "create", entry, entry);
      }
    }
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

    if (typeof window !== "undefined") {
      const order = this.pedidos.find((p) => p.id === input.pedido_id);
      if (order) {
        await putSynced("pedido", order.id, order, order.version).catch(() => {});
      }
      const customer = this.clientes.find((c) => c.id === input.cliente_id);
      if (customer) {
        await putSynced("cliente", customer.id, customer, customer.version).catch(() => {});
      }
    }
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

  override async deleteCajaCuenta(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteCajaCuenta(id);
    await this.syncAndEnqueue("caja_cuenta", "delete", { id } as CashAccount, { id });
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
    if (
      input.caja_cuenta_id &&
      (input.condicion_pago === "contado" || (input.inicial_usd ?? 0) > 0.01) &&
      typeof window !== "undefined"
    ) {
      const mov = this.flujoCaja.find((m) => m.cuenta_por_pagar_id === payable.id);
      if (mov) await putSynced("flujo_caja", mov.id, mov, 1).catch(() => {});
      const pago = this.pagosProveedores.find((p) => p.cuenta_por_pagar_id === payable.id);
      if (pago) await putSynced("pago_proveedor", pago.id, pago, 1).catch(() => {});
    }
    return payable;
  }

  override async registrarAbonoProveedor(input: PaySupplierInput): Promise<SupplierPayment> {
    await this.ensureInitialized();
    const payment = await super.registrarAbonoProveedor(input);
    await this.syncAndEnqueue("pago_proveedor", "create", payment, input);
    if (typeof window !== "undefined") {
      const mov = this.flujoCaja.find((m) => m.id === payment.movimiento_flujo_id);
      if (mov) await putSynced("flujo_caja", mov.id, mov, 1).catch(() => {});
      const updatedPayable = this.cuentasPorPagar.find((c) => c.id === payment.cuenta_por_pagar_id);
      if (updatedPayable) {
        await putSynced("cuenta_por_pagar", updatedPayable.id, updatedPayable, 1).catch(() => {});
      }
    }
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

  override async updateFlujoCajaMovimiento(
    id: string,
    patch: Partial<CashMovementInput>,
  ): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.updateFlujoCajaMovimiento(id, patch);
    await this.syncAndEnqueue("flujo_caja", "update", mov, { id, ...patch });
    return mov;
  }

  override async deleteFlujoCajaMovimiento(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteFlujoCajaMovimiento(id);
    await this.syncAndEnqueue("flujo_caja", "delete", { id } as unknown as CashFlowMovement, { id });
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

  override async registrarReembolsoProveedor(input: RefundSupplierInput): Promise<CashFlowMovement> {
    await this.ensureInitialized();
    const mov = await super.registrarReembolsoProveedor(input);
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

  override async recalculatePayrollPeriod(
    periodId: string,
  ): Promise<{ period: PayrollPeriod; details: PayrollDetail[] }> {
    await this.ensureInitialized();
    const res = await super.recalculatePayrollPeriod(periodId);
    await this.syncAndEnqueue("nomina_periodo", "update", res.period, { periodId });
    for (const det of res.details) {
      await putSynced("nomina_detalle", det.id, det, 1).catch(() => {});
    }
    return res;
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

  override async deletePayrollPeriod(id: string): Promise<void> {
    await this.ensureInitialized();
    const result = await deletePayrollPeriodInState(this, id);
    if (typeof window !== "undefined") {
      try {
        await removeSynced("nomina_periodo", id);
        await enqueuePending({
          id: generateUuid(),
          entidad: "nomina_periodo",
          accion: "delete",
          registroId: id,
          payload: { id },
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        });
        for (const detId of result.deletedDetailIds) {
          await removeSynced("nomina_detalle", detId).catch(() => {});
        }
        for (const movId of result.revertedMovementIds) {
          await removeSynced("flujo_caja", movId).catch(() => {});
        }
        for (const accId of result.revertedAccountIds) {
          const acc = this.cajas.find((c) => c.id === accId);
          if (acc) {
            await putSynced("caja_cuenta", acc.id, acc, 1).catch(() => {});
          }
        }
        for (const adv of result.restoredAdvances) {
          await putSynced("nomina_adelanto", adv.id, adv, 1).catch(() => {});
        }
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to delete nomina_periodo offline:", err);
      }
    }
  }

  override async updatePayrollDetail(
    id: string,
    patch: Partial<PayrollDetail>,
  ): Promise<PayrollDetail> {
    await this.ensureInitialized();
    const detail = await super.updatePayrollDetail(id, patch);
    await this.syncAndEnqueue("nomina_detalle", "update", detail, patch);
    const parentPeriod = this.payrollPeriodos.find((p) => p.id === detail.nomina_periodo_id);
    if (parentPeriod) {
      await putSynced("nomina_periodo", parentPeriod.id, parentPeriod, parentPeriod.version ?? 1).catch(
        () => {},
      );
    }
    return detail;
  }

  override async createPayrollAdvance(input: CreatePayrollAdvanceInput): Promise<PayrollAdvance> {
    await this.ensureInitialized();
    const prevFlowId = this.flujoCaja[0]?.id;
    const advance = await super.createPayrollAdvance(input);
    await this.syncAndEnqueue("nomina_adelanto", "create", advance, input);
    if (advance.estado === "aprobado") {
      const latestMov = this.flujoCaja[0];
      if (latestMov && latestMov.id !== prevFlowId) {
        await putSynced("flujo_caja", latestMov.id, latestMov, 1).catch(() => {});
      }
      if (advance.caja_origen_id) {
        const updatedCaja = this.cajas.find((c) => c.id === advance.caja_origen_id);
        if (updatedCaja) {
          await putSynced("caja_cuenta", updatedCaja.id, updatedCaja, 1).catch(() => {});
        }
      }
    }
    return advance;
  }

  override async updatePayrollAdvance(
    id: string,
    patch: Partial<PayrollAdvance>,
  ): Promise<PayrollAdvance> {
    await this.ensureInitialized();
    const prevCajaId = this.payrollAdelantos.find((a) => a.id === id)?.caja_origen_id;
    const advance = await super.updatePayrollAdvance(id, patch);
    await this.syncAndEnqueue("nomina_adelanto", "update", advance, patch);
    if (advance.estado === "aprobado" || advance.estado === "descontado") {
      if (advance.flujo_caja_movimiento_id) {
        const mov = this.flujoCaja.find((m) => m.id === advance.flujo_caja_movimiento_id);
        if (mov) {
          await putSynced("flujo_caja", mov.id, mov, 1).catch(() => {});
        }
      }
      const touchedCajaIds = new Set<string>();
      if (prevCajaId) touchedCajaIds.add(prevCajaId);
      if (advance.caja_origen_id) touchedCajaIds.add(advance.caja_origen_id);
      for (const cajaId of touchedCajaIds) {
        const updatedCaja = this.cajas.find((c) => c.id === cajaId);
        if (updatedCaja) {
          await putSynced("caja_cuenta", updatedCaja.id, updatedCaja, 1).catch(() => {});
        }
      }
    }
    return advance;
  }

  override async deletePayrollAdvance(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deletePayrollAdvance(id);

    if (typeof window !== "undefined") {
      try {
        await removeSynced("nomina_adelanto", id);
        await enqueuePending({
          id: generateUuid(),
          entidad: "nomina_adelanto",
          accion: "delete",
          registroId: id,
          payload: { id },
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        });
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist advance deletion offline:", err);
      }
    }
  }

  override async disbursePayroll(
    input: DisbursePayrollInput,
  ): Promise<{ period: PayrollPeriod; movements: CashFlowMovement[] }> {
    await this.ensureInitialized();
    const res = await super.disbursePayroll(input);
    await this.syncAndEnqueue("nomina_periodo", "update", res.period, input);
    for (const mov of res.movements) {
      await this.syncAndEnqueue("flujo_caja", "create", mov, mov);
    }
    if (input.cajaOrigenId) {
      const updatedCaja = this.cajas.find((c) => c.id === input.cajaOrigenId);
      if (updatedCaja) {
        await putSynced("caja_cuenta", updatedCaja.id, updatedCaja, 1).catch(() => {});
      }
    }
    if (res.period.estado === "pagada") {
      for (const det of this.payrollDetalles.filter((d) => d.nomina_periodo_id === res.period.id)) {
        await putSynced("nomina_detalle", det.id, det, 1).catch(() => {});
      }
      for (const adv of this.payrollAdelantos) {
        await putSynced("nomina_adelanto", adv.id, adv, 1).catch(() => {});
      }
    }
    return res;
  }

  override async getPerfil(userId: string): Promise<Profile | null> {
    await this.ensureInitialized();
    return super.getPerfil(userId);
  }

  override async listProfiles(role?: Role): Promise<Profile[]> {
    await this.ensureInitialized();
    return super.listProfiles(role);
  }

  override async registerPendingProfile(input: RegisterPendingProfileInput): Promise<Profile> {
    await this.ensureInitialized();
    const profile = await super.registerPendingProfile(input);
    await putSynced("perfil", profile.id, profile, 1).catch(() => {});
    return profile;
  }

  override async reviewRegistration(
    userId: string,
    decision: ReviewRegistrationInput,
  ): Promise<Profile | null> {
    await this.ensureInitialized();
    const result = await super.reviewRegistration(userId, decision);
    if (decision.action === "delete") {
      await removeSynced("perfil", userId).catch(() => {});
    } else if (result) {
      await putSynced("perfil", result.id, result, 1).catch(() => {});
    }
    return result;
  }

  override async updateProfileCompensation(
    profileId: string,
    config: ProfileCompensationConfig | null,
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

  override async listPremios(): Promise<Prize[]> {
    await this.ensureInitialized();
    return super.listPremios();
  }

  override async createPremio(input: CreatePrizeInput): Promise<Prize> {
    await this.ensureInitialized();
    const prevMovCount = this.movimientosPremios.length;
    const prize = await super.createPremio(input);
    await this.syncAndEnqueue("premio", "create", prize, prize);
    if (this.movimientosPremios.length > prevMovCount) {
      const mov = this.movimientosPremios[this.movimientosPremios.length - 1];
      await this.syncAndEnqueue("premio_stock", "create", mov, mov);
    }
    return prize;
  }

  override async updatePremio(id: string, patch: UpdatePrizeInput): Promise<Prize> {
    await this.ensureInitialized();
    const updated = await super.updatePremio(id, patch);
    await this.syncAndEnqueue("premio", "update", updated, updated);
    return updated;
  }

  override async deletePremio(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deletePremio(id);
    const deleted = this.premios.find((p) => p.id === id);
    if (deleted) {
      await this.syncAndEnqueue("premio", "delete", deleted, deleted);
    }
  }

  override async listMovimientosPremios(premioId?: string): Promise<PrizeStockMovement[]> {
    await this.ensureInitialized();
    return super.listMovimientosPremios(premioId);
  }

  override async registrarMovimientoPremio(
    input: PrizeStockMovementInput,
  ): Promise<PrizeStockMovement> {
    await this.ensureInitialized();
    const mov = await super.registrarMovimientoPremio(input);
    const prize = this.premios.find((p) => p.id === input.premio_id);
    if (prize) {
      await this.syncAndEnqueue("premio", "update", prize, prize);
    }
    await this.syncAndEnqueue("premio_stock", "create", mov, mov);
    return mov;
  }

  override async listCanjesPremios(pedidoId?: string): Promise<PrizeRedemption[]> {
    await this.ensureInitialized();
    return super.listCanjesPremios(pedidoId);
  }

  override async canjearPremioPedido(input: RedeemPrizeInput): Promise<PrizeRedemption> {
    await this.ensureInitialized();
    const prevMovCount = this.movimientosPremios.length;
    const prevHistCount = this.historial.length;
    const redemption = await super.canjearPremioPedido(input);
    const prize = this.premios.find((p) => p.id === redemption.premio_id);
    if (prize) {
      await putSynced("premio", prize.id, prize, prize.version);
    }
    await this.syncAndEnqueue("canje_premio", "create", redemption, redemption);
    if (this.movimientosPremios.length > prevMovCount) {
      const mov = this.movimientosPremios[this.movimientosPremios.length - 1];
      await putSynced("premio_stock", mov.id, mov, mov.version);
    }
    if (this.historial.length > prevHistCount) {
      const hist = this.historial[this.historial.length - 1];
      await this.syncAndEnqueue("pedido_historial", "create", hist, hist);
    }
    return redemption;
  }

  override async anularCanjePremio(
    canjeId: string,
    anuladoPor: string,
    motivo: string,
  ): Promise<PrizeRedemption> {
    await this.ensureInitialized();
    const prevMovCount = this.movimientosPremios.length;
    const prevHistCount = this.historial.length;
    const updated = await super.anularCanjePremio(canjeId, anuladoPor, motivo);
    const prize = this.premios.find((p) => p.id === updated.premio_id);
    if (prize) {
      await putSynced("premio", prize.id, prize, prize.version);
    }
    await this.syncAndEnqueue("canje_premio", "update", updated, updated);
    if (this.movimientosPremios.length > prevMovCount) {
      const mov = this.movimientosPremios[this.movimientosPremios.length - 1];
      await putSynced("premio_stock", mov.id, mov, mov.version);
    }
    if (this.historial.length > prevHistCount) {
      const hist = this.historial[this.historial.length - 1];
      await this.syncAndEnqueue("pedido_historial", "create", hist, hist);
    }
    return updated;
  }

  override async otorgarConcesionPremio(
    pedidoId: string,
    usuarioId: string,
    motivo: string,
  ): Promise<Order> {
    await this.ensureInitialized();
    const prevHistCount = this.historial.length;
    const updated = await super.otorgarConcesionPremio(pedidoId, usuarioId, motivo);
    await this.syncAndEnqueue("pedido", "update", updated, updated);
    if (this.historial.length > prevHistCount) {
      const hist = this.historial[this.historial.length - 1];
      await this.syncAndEnqueue("pedido_historial", "create", hist, hist);
    }
    return updated;
  }

  override async revocarConcesionPremio(
    pedidoId: string,
    usuarioId: string,
    motivo: string,
  ): Promise<Order> {
    await this.ensureInitialized();
    const prevHistCount = this.historial.length;
    const updated = await super.revocarConcesionPremio(pedidoId, usuarioId, motivo);
    await this.syncAndEnqueue("pedido", "update", updated, updated);
    if (this.historial.length > prevHistCount) {
      const hist = this.historial[this.historial.length - 1];
      await this.syncAndEnqueue("pedido_historial", "create", hist, hist);
    }
    return updated;
  }

  override async cambiarModalidadPremioPedido(
    pedidoId: string,
    conPremio: boolean,
    usuarioId: string,
    motivo?: string,
    premioSolicitado?: { id: string; nombre: string } | null,
  ): Promise<Order> {
    await this.ensureInitialized();
    const prevHistCount = this.historial.length;
    const updated = await super.cambiarModalidadPremioPedido(
      pedidoId,
      conPremio,
      usuarioId,
      motivo,
      premioSolicitado,
    );
    await this.syncAndEnqueue("pedido", "update", updated, updated);
    if (updated.items) {
      for (const item of updated.items) {
        await this.syncAndEnqueue("pedido_detalle", "update", { ...item, version: updated.version }, item);
      }
    }
    const cust = this.clientes.find((c) => c.id === updated.cliente_id);
    if (cust) {
      await this.syncAndEnqueue("cliente", "update", cust, cust);
    }
    if (this.historial.length > prevHistCount) {
      const hist = this.historial[this.historial.length - 1];
      await this.syncAndEnqueue("pedido_historial", "create", hist, hist);
    }
    return updated;
  }

  override async listArqueosAlmacen(supervisorId?: string): Promise<WarehouseAudit[]> {
    await this.ensureInitialized();
    return super.listArqueosAlmacen(supervisorId);
  }

  override async createArqueoAlmacen(input: CreateWarehouseAuditInput): Promise<WarehouseAudit> {
    await this.ensureInitialized();
    const record = await super.createArqueoAlmacen(input);
    await this.syncAndEnqueue("arqueo_almacen", "create", record, record);
    return record;
  }

  override async deleteArqueoAlmacen(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteArqueoAlmacen(id);
    const updated = this.arqueosAlmacen.find((a) => a.id === id);
    if (updated) {
      await this.syncAndEnqueue("arqueo_almacen", "delete", updated, {
        deleted_at: updated.deleted_at,
      });
    }
  }

  async resetAndReseed(): Promise<void> {
    this.clientes = [...db.clientes];
    this.pedidos = assignMissingOrderNumbers([...db.pedidos]);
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
    this.premios = [...(db.premios ?? [])];
    this.movimientosPremios = [...(db.premios_stock_movimientos ?? [])];
    this.canjesPremios = [...(db.canjes_premios ?? [])];
    this.arqueosAlmacen = [];
    setRuntimeConfig(db.configuracion);
    setRuntimeRates(db.tasas_cambio);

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
