import { assignMissingOrderNumbers } from "@/lib/domain/orders";
import { setRuntimeConfig, setRuntimeRates } from "@/lib/domain/runtime-store";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { invalidateCacheForEntity, syncEngine } from "@/lib/sync/sync-engine";
import { generateUuid } from "@/lib/utils/uuid";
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
  KpiDiario,
  Municipio,
  Nomina,
  OrderItem,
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
  Recompensa,
  Role,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TasaCambio,
  VisitaProgramada,
  WarehouseAudit,
  Zona,
} from "@/types";
import { dataCache } from "../cache";
import {
  clearAllOfflineData,
  enqueuePending,
  getMeta,
  listPending,
  listSynced,
  putSynced,
  removeSynced,
} from "../offline/db";
import type { MutationAction, MutationEntity, PendingMutation } from "../offline/types";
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
  StockMovimientoInput,
  SyncResult,
  TransferCashInput,
  UpdateCashAccountInput,
  UpdatePrizeInput,
} from "../provider";
import * as cashflowOps from "./cashflow";
import * as configOps from "./config";
import * as customerOps from "./customers";
import * as orderOps from "./orders";
import * as paymentOps from "./payments";
import * as payrollOps from "./payroll";
import * as prizeOps from "./prizes";
import * as stockOps from "./stock";
import type { SupabaseProviderHost } from "./types";

/**
 * Offline-first DataProvider backed by IndexedDB + Supabase PostgreSQL sync.
 * Completely isolated from mock seed datasets for minimal production bundle footprint.
 */
export class SupabaseOfflineProvider implements DataProvider, SupabaseProviderHost {
  clientes: Cliente[] = [];
  pedidos: Pedido[] = [];
  cobros: Cobro[] = [];
  visitas: VisitaProgramada[] = [];
  devoluciones: Devolucion[] = [];
  historial: PedidoHistorial[] = [];
  stock: StockVehiculo[] = [];
  profiles: Profile[] = [];
  zonas: Zona[] = [];
  productos: Producto[] = [];
  cajas: CashAccount[] = [];
  flujoCaja: CashFlowMovement[] = [];
  categoriasFlujo: CashCategory[] = [];
  proveedores: Supplier[] = [];
  cuentasPorPagar: AccountPayable[] = [];
  pagosProveedores: SupplierPayment[] = [];
  payrollPeriodos: PayrollPeriod[] = [];
  payrollDetalles: PayrollDetail[] = [];
  payrollAdelantos: PayrollAdvance[] = [];
  premios: Prize[] = [];
  movimientosPremios: PrizeStockMovement[] = [];
  canjesPremios: PrizeRedemption[] = [];
  arqueosAlmacen: WarehouseAudit[] = [];

  estados: Estado[] = [];
  municipios: Municipio[] = [];
  tasas: TasaCambio[] = [];
  configuracion: Configuracion[] = [];

  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private reloadPromise: Promise<void> | null = null;

  constructor() {
    dataCache.clear();
    if (typeof window !== "undefined") {
      (window as unknown as { __briannoel_reset_db?: () => Promise<void> }).__briannoel_reset_db =
        () => this.resetAndReseed();

      window.addEventListener("briannoel-data-updated", (evt) => {
        const detail = (evt as CustomEvent<{ entidad?: MutationEntity | "all" }>).detail;
        void this.reloadEntityFromIndexedDb(detail?.entidad ?? "all");
      });

      if (typeof window.indexedDB !== "undefined") {
        void this.init();
      }
    }
  }

  tasaActual(currency: "USD" | "EUR" = "USD"): number {
    const sorted = [...this.tasas]
      .filter((t) => (t.moneda_origen ?? "USD") === currency)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    if (sorted[0]?.tasa) return sorted[0].tasa;
    return currency === "EUR" ? 46.2 : 42.5;
  }

  syncRuntimeConfigAndRates(): void {
    setRuntimeConfig(this.configuracion);
    setRuntimeRates(this.tasas);
  }

  private async loadAllFromIndexedDb(): Promise<void> {
    const [
      customersDb,
      ordersDb,
      orderItemsDb,
      orderHistoryDb,
      paymentsDb,
      zonesDb,
      statesDb,
      municipalitiesDb,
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
      listSynced<Cliente>("cliente"),
      listSynced<Pedido>("pedido"),
      listSynced<OrderItem>("pedido_detalle"),
      listSynced<PedidoHistorial>("pedido_historial"),
      listSynced<Cobro>("cobro"),
      listSynced<Zona>("zona"),
      listSynced<Estado>("estado"),
      listSynced<Municipio>("municipio"),
      listSynced<Producto>("producto"),
      listSynced<StockVehiculo>("stock"),
      listSynced<Profile>("perfil"),
      listSynced<TasaCambio>("tasa"),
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

    const itemsByOrder = new Map<string, OrderItem[]>();
    for (const item of orderItemsDb) {
      const list = itemsByOrder.get(item.pedido_id);
      if (list) list.push(item);
      else itemsByOrder.set(item.pedido_id, [item]);
    }

    this.clientes = customersDb;
    this.pedidos = assignMissingOrderNumbers(
      ordersDb.map((order) => {
        const items = itemsByOrder.get(order.id);
        return items && items.length > 0 ? { ...order, items } : order;
      }),
    );
    this.historial = orderHistoryDb;
    this.cobros = paymentsDb;
    this.zonas = zonesDb;
    this.estados = statesDb;
    this.municipios = municipalitiesDb;
    this.productos = productsDb;
    this.stock = stockDb;
    this.profiles = profilesDb;
    this.tasas = ratesDb.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    this.configuracion = configDb;
    this.visitas = visitasDb;
    this.devoluciones = devolucionesDb;
    this.cajas = cajasDb;
    this.flujoCaja = flujoDb;
    this.categoriasFlujo = categoriasDb;
    this.proveedores = proveedoresDb;
    this.cuentasPorPagar = cxpDb;
    this.pagosProveedores = pagosProvDb;
    this.payrollPeriodos = payrollPerDb;
    this.payrollDetalles = payrollDetDb;
    this.payrollAdelantos = payrollAdvDb;
    this.premios = premiosDb;
    this.movimientosPremios = movPremiosDb;
    this.canjesPremios = canjesPremiosDb;
    this.arqueosAlmacen = arqueosAlmacenDb;

    this.syncRuntimeConfigAndRates();
  }

  private async reloadEntityFromIndexedDb(entity: MutationEntity | "all"): Promise<void> {
    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") return;
    if (entity === "all") {
      if (this.reloadPromise) return this.reloadPromise;
      this.reloadPromise = (async () => {
        try {
          await this.loadAllFromIndexedDb();
          dataCache.clear();
        } finally {
          this.reloadPromise = null;
        }
      })();
      return this.reloadPromise;
    }

    switch (entity) {
      case "cliente":
        this.clientes = await listSynced<Cliente>("cliente");
        break;
      case "pedido":
      case "pedido_detalle": {
        const [ordersDb, itemsDb] = await Promise.all([
          listSynced<Pedido>("pedido"),
          listSynced<OrderItem>("pedido_detalle"),
        ]);
        const byOrder = new Map<string, OrderItem[]>();
        for (const item of itemsDb) {
          const list = byOrder.get(item.pedido_id);
          if (list) list.push(item);
          else byOrder.set(item.pedido_id, [item]);
        }
        this.pedidos = ordersDb.map((o) => {
          const items = byOrder.get(o.id);
          return items && items.length > 0 ? { ...o, items } : o;
        });
        break;
      }
      case "pedido_historial":
        this.historial = await listSynced<PedidoHistorial>("pedido_historial");
        break;
      case "cobro":
        this.cobros = await listSynced<Cobro>("cobro");
        break;
      case "zona":
        this.zonas = await listSynced<Zona>("zona");
        break;
      case "estado":
        this.estados = await listSynced<Estado>("estado");
        break;
      case "municipio":
        this.municipios = await listSynced<Municipio>("municipio");
        break;
      case "producto":
        this.productos = await listSynced<Producto>("producto");
        break;
      case "stock":
        this.stock = await listSynced<StockVehiculo>("stock");
        break;
      case "perfil":
        this.profiles = await listSynced<Profile>("perfil");
        break;
      case "tasa":
        this.tasas = (await listSynced<TasaCambio>("tasa")).sort((a, b) =>
          a.fecha < b.fecha ? 1 : -1,
        );
        this.syncRuntimeConfigAndRates();
        break;
      case "configuracion":
        this.configuracion = await listSynced<Configuracion>("configuracion");
        this.syncRuntimeConfigAndRates();
        break;
      case "visita":
        this.visitas = await listSynced<VisitaProgramada>("visita");
        break;
      case "devolucion":
        this.devoluciones = await listSynced<Devolucion>("devolucion");
        break;
      case "caja_cuenta":
        this.cajas = await listSynced<CashAccount>("caja_cuenta");
        break;
      case "flujo_caja":
        this.flujoCaja = await listSynced<CashFlowMovement>("flujo_caja");
        break;
      case "categoria_flujo":
        this.categoriasFlujo = await listSynced<CashCategory>("categoria_flujo");
        break;
      case "proveedor":
        this.proveedores = await listSynced<Supplier>("proveedor");
        break;
      case "cuenta_por_pagar":
        this.cuentasPorPagar = await listSynced<AccountPayable>("cuenta_por_pagar");
        break;
      case "pago_proveedor":
        this.pagosProveedores = await listSynced<SupplierPayment>("pago_proveedor");
        break;
      case "nomina_periodo":
        this.payrollPeriodos = await listSynced<PayrollPeriod>("nomina_periodo");
        break;
      case "nomina_detalle":
        this.payrollDetalles = await listSynced<PayrollDetail>("nomina_detalle");
        break;
      case "nomina_adelanto":
        this.payrollAdelantos = await listSynced<PayrollAdvance>("nomina_adelanto");
        break;
      case "premio":
        this.premios = await listSynced<Prize>("premio");
        break;
      case "premio_stock":
        this.movimientosPremios = await listSynced<PrizeStockMovement>("premio_stock");
        break;
      case "canje_premio":
        this.canjesPremios = await listSynced<PrizeRedemption>("canje_premio");
        break;
      case "arqueo_almacen":
        this.arqueosAlmacen = await listSynced<WarehouseAudit>("arqueo_almacen");
        break;
    }

    invalidateCacheForEntity(entity);
  }

  async init(): Promise<void> {
    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") return;
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        await this.loadAllFromIndexedDb();

        const lastSync = await getMeta<string>("lastSyncAt");
        const hasWarmLocalData = Boolean(lastSync) && this.profiles.length > 0;

        if (hasWarmLocalData) {
          // Non-blocking SWR startup: unblock UI immediately with local IndexedDB data
          // and run delta sync in the background.
          this.initialized = true;
          dataCache.clear();
          if (typeof navigator === "undefined" || navigator.onLine) {
            void (async () => {
              try {
                const supabase = createSupabaseBrowserClient();
                const { data } = await supabase.auth.getSession();
                if (data.session) {
                  await syncEngine.pullDelta();
                }
              } catch (err) {
                console.warn("[SupabaseOfflineProvider] Background delta sync skipped:", err);
              }
            })();
          }
          return;
        }

        if (typeof navigator === "undefined" || navigator.onLine) {
          try {
            const supabase = createSupabaseBrowserClient();
            const { data } = await supabase.auth.getSession();
            if (data.session) {
              await syncEngine.pullAll();
              await this.loadAllFromIndexedDb();
            }
          } catch (err) {
            console.warn("[SupabaseOfflineProvider] Initial Supabase pull skipped:", err);
          }
        }

        this.initialized = true;
        dataCache.clear();
      } catch (err) {
        console.warn("[SupabaseOfflineProvider] Failed to initialize:", err);
      }
    })();

    return this.initPromise;
  }

  async ensureInitialized(): Promise<void> {
    if (typeof window === "undefined") return;
    if (!this.initialized) {
      await this.init();
    }
  }

  async persistAndEnqueue<T extends { id: string; version?: number }>(
    entity: MutationEntity,
    action: MutationAction,
    record: T,
    payload: unknown,
    authoritativeVersion?: number,
  ): Promise<void> {
    if (typeof window === "undefined") return;

    const version =
      authoritativeVersion ?? (typeof record.version === "number" ? record.version : 1);

    if ("version" in record && typeof record.version === "number" && record.version !== version) {
      (record as { version: number }).version = version;
    }

    if (action === "delete") {
      await removeSynced(entity, record.id);
    } else {
      await putSynced(entity, record.id, record, version);
    }

    const existingPending = await listPending();
    const sameTarget = existingPending.find(
      (m) => m.entidad === entity && m.registroId === record.id,
    );

    if (sameTarget && action === "update" && (sameTarget.accion === "create" || sameTarget.accion === "update")) {
      const updatedMutation: PendingMutation = {
        ...sameTarget,
        payload: action === "update" && sameTarget.accion === "create" ? record : payload,
        version: sameTarget.version,
        timestamp: new Date().toISOString(),
      };
      await enqueuePending(updatedMutation);
    } else if (sameTarget && action === "delete" && sameTarget.accion === "create") {
      const { dequeuePending } = await import("../offline/db");
      await dequeuePending(sameTarget.id);
    } else {
      const mutation: PendingMutation = {
        id: generateUuid(),
        entidad: entity,
        accion: action,
        registroId: record.id,
        payload,
        version,
        timestamp: new Date().toISOString(),
        intentos: 0,
      };
      await enqueuePending(mutation);
    }

    if (typeof navigator !== "undefined" && navigator.onLine) {
      void syncEngine.sincronizar();
    }
  }

  // Profiles & Configuration
  getPerfil = (userId: string) => configOps.getProfileOp(this, userId);
  listProfiles = (role?: Role) => configOps.listProfilesOp(this, role);
  updatePerfil = (userId: string, patch: Partial<Pick<Profile, "name" | "phone" | "email">>) =>
    configOps.updateProfileOp(this, userId, patch);
  createUsuario = (input: CreateUsuarioInput) => configOps.createUserOp(this, input);
  updateProfileCompensation = (profileId: string, config: ProfileCompensationConfig | null) =>
    configOps.updateProfileCompensationOp(this, profileId, config);
  listEstados = () => configOps.listStatesOp(this);
  listMunicipios = () => configOps.listMunicipalitiesOp(this);
  listZonas = () => configOps.listZonesOp(this);
  createZona = (input: { municipio_id: string | null; nombre: string }) =>
    configOps.createZoneOp(this, input);
  updateZona = (id: string, patch: { nombre?: string; municipio_id?: string | null }) =>
    configOps.updateZoneOp(this, id, patch);
  deleteZona = (id: string) => configOps.deleteZoneOp(this, id);
  listProductos = () => configOps.listProductsOp(this);
  getProducto = (id: string) => configOps.getProductOp(this, id);
  createProducto = (
    input: Omit<Producto, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ) => configOps.createProductOp(this, input);
  updateProducto = (id: string, patch: Partial<Producto>) =>
    configOps.updateProductOp(this, id, patch);
  deleteProducto = (id: string) => configOps.deleteProductOp(this, id);
  listTasas = () => configOps.listRatesOp(this);
  getTasaActual = (currency: "USD" | "EUR" = "USD") => configOps.getCurrentRateOp(this, currency);
  createTasa = (input: { tasa: number; moneda_origen?: "USD" | "EUR"; fuente?: "BCV" | "manual" }) =>
    configOps.createRateOp(this, input);
  getConfig = () => configOps.getConfigOp(this);
  updateConfigClave = (key: string, value: number | string | boolean) =>
    configOps.updateConfigKeyOp(this, key, value);

  // Customers & Visits
  listClientes = () => customerOps.listCustomersOp(this);
  getCliente = (id: string) => customerOps.getCustomerOp(this, id);
  findClienteByDocumento = (cedulaTipo: CedulaTipo, cedulaNumero: string) =>
    customerOps.findCustomerByDocumentOp(this, cedulaTipo, cedulaNumero);
  createCliente = (input: ClienteInput) => customerOps.createCustomerOp(this, input);
  updateCliente = (id: string, patch: Partial<Cliente>) =>
    customerOps.updateCustomerOp(this, id, patch);
  deleteCliente = (id: string) => customerOps.deleteCustomerOp(this, id);
  listVisitas = () => customerOps.listVisitsOp(this);
  createVisita = (
    input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ) => customerOps.createVisitOp(this, input);

  // Orders & History
  listPedidos = () => orderOps.listOrdersOp(this);
  createPedido = (input: PedidoInput) => orderOps.createOrderOp(this, input);
  updatePedido = (id: string, patch: Partial<Pedido>) => orderOps.updateOrderOp(this, id, patch);
  cambiarEstadoPedido = (input: CambioEstadoPedidoInput) =>
    orderOps.changeOrderStatusOp(this, input);
  cerrarPedidoManual = (input: CerrarPedidoManualInput) =>
    orderOps.manualCloseOrderOp(this, input);
  deletePedido = (id: string) => orderOps.deleteOrderOp(this, id);
  listHistorial = (pedidoId?: string) => orderOps.listOrderHistoryOp(this, pedidoId);

  // Payments
  listCobros = (pedidoId?: string) => paymentOps.listPaymentsOp(this, pedidoId);
  createCobro = (input: CobroInput) => paymentOps.createPaymentOp(this, input);
  updateCobro = (id: string, input: CobroEditInput) => paymentOps.updatePaymentOp(this, id, input);
  verificarCobro = (id: string, verificado: boolean, userId: string) =>
    paymentOps.verifyPaymentOp(this, id, verificado, userId);
  verificarCobrosLote = (ids: string[], verificado: boolean, userId: string) =>
    paymentOps.verifyPaymentsBatchOp(this, ids, verificado, userId);
  deleteCobro = (id: string) => paymentOps.deletePaymentOp(this, id);

  // Stock, Returns, Warehouse Audits & Read-Only Feeds
  listDevoluciones = (pedidoId?: string) => stockOps.listReturnsOp(this, pedidoId);
  createDevolucion = (input: DevolucionInput) => stockOps.createReturnOp(this, input);
  listStock = () => stockOps.listStockOp(this);
  createStockMovimiento = (input: StockMovimientoInput) =>
    stockOps.createStockMovementOp(this, input);
  updateStockMovimiento = (
    id: string,
    patch: Partial<Pick<StockVehiculo, "tipo_movimiento" | "cantidad" | "notas">>,
  ) => stockOps.updateStockMovementOp(this, id, patch);
  deleteStockMovimiento = (id: string) => stockOps.deleteStockMovementOp(this, id);
  listArqueosAlmacen = (supervisorId?: string) =>
    stockOps.listWarehouseAuditsOp(this, supervisorId);
  createArqueoAlmacen = (input: CreateWarehouseAuditInput) =>
    stockOps.createWarehouseAuditOp(this, input);
  deleteArqueoAlmacen = (id: string) => stockOps.deleteWarehouseAuditOp(this, id);
  listRecompensas = (): Promise<Recompensa[]> => stockOps.listRewardsOp(this);
  listKpis = (): Promise<KpiDiario[]> => stockOps.listKpisOp(this);
  listNominas = (): Promise<Nomina[]> => stockOps.listLegacyPayrollOp(this);

  // Treasury / Multi-Caja / Payables
  listCajasCuentas = () => cashflowOps.listCashAccountsOp(this);
  createCajaCuenta = (input: CreateCashAccountInput) => cashflowOps.createCashAccountOp(this, input);
  updateCajaCuenta = (id: string, patch: UpdateCashAccountInput) =>
    cashflowOps.updateCashAccountOp(this, id, patch);
  deleteCajaCuenta = (id: string) => cashflowOps.deleteCashAccountOp(this, id);
  listCategoriasFlujo = () => cashflowOps.listCashCategoriesOp(this);
  createCategoriaFlujo = (input: CreateCategoryInput) =>
    cashflowOps.createCashCategoryOp(this, input);
  updateCategoriaFlujo = (id: string, patch: Partial<Pick<CashCategory, "nombre" | "activo">>) =>
    cashflowOps.updateCashCategoryOp(this, id, patch);
  listProveedores = () => cashflowOps.listSuppliersOp(this);
  createProveedor = (input: CreateSupplierInput) => cashflowOps.createSupplierOp(this, input);
  listCuentasPorPagar = () => cashflowOps.listPayablesOp(this);
  createCuentaPorPagar = (input: CreatePayableInput) => cashflowOps.createPayableOp(this, input);
  listPagosProveedores = (cuentaPorPagarId?: string) =>
    cashflowOps.listSupplierPaymentsOp(this, cuentaPorPagarId);
  registrarAbonoProveedor = (input: PaySupplierInput) =>
    cashflowOps.registerSupplierPaymentOp(this, input);
  registrarReembolsoCliente = (input: RefundCustomerInput) =>
    cashflowOps.registerCustomerRefundOp(this, input);
  registrarReembolsoProveedor = (input: RefundSupplierInput) =>
    cashflowOps.registerSupplierRefundOp(this, input);
  registrarReembolsoGasto = (input: RefundExpenseInput) =>
    cashflowOps.registerExpenseRefundOp(this, input);
  listFlujoCajaMovimientos = (cajaId?: string) => cashflowOps.listCashMovementsOp(this, cajaId);
  createFlujoCajaMovimiento = (input: CashMovementInput) =>
    cashflowOps.createCashMovementOp(this, input);
  updateFlujoCajaMovimiento = (id: string, patch: Partial<CashMovementInput>) =>
    cashflowOps.updateCashMovementOp(this, id, patch);
  deleteFlujoCajaMovimiento = (id: string) => cashflowOps.deleteCashMovementOp(this, id);
  updateFlujoCajaEstado = (id: string, estado: CashFlowMovement["estado"], aprobadoPor: string) =>
    cashflowOps.updateCashMovementStatusOp(this, id, estado, aprobadoPor);
  transferirEntreCajas = (input: TransferCashInput) =>
    cashflowOps.transferBetweenAccountsOp(this, input);

  // Payroll
  listPayrollPeriods = () => payrollOps.listPayrollPeriodsOp(this);
  getPayrollPeriod = (id: string) => payrollOps.getPayrollPeriodOp(this, id);
  createPayrollPeriod = (input: CreatePayrollPeriodInput) =>
    payrollOps.createPayrollPeriodOp(this, input);
  recalculatePayrollPeriod = (periodId: string) =>
    payrollOps.recalculatePayrollPeriodOp(this, periodId);
  updatePayrollPeriod = (id: string, patch: Partial<PayrollPeriod>) =>
    payrollOps.updatePayrollPeriodOp(this, id, patch);
  deletePayrollPeriod = (id: string) => payrollOps.deletePayrollPeriodOp(this, id);
  listPayrollDetails = (periodId?: string) => payrollOps.listPayrollDetailsOp(this, periodId);
  updatePayrollDetail = (id: string, patch: Partial<PayrollDetail>) =>
    payrollOps.updatePayrollDetailOp(this, id, patch);
  listPayrollAdvances = (collaboratorId?: string) =>
    payrollOps.listPayrollAdvancesOp(this, collaboratorId);
  createPayrollAdvance = (input: CreatePayrollAdvanceInput) =>
    payrollOps.createPayrollAdvanceOp(this, input);
  updatePayrollAdvance = (id: string, patch: Partial<PayrollAdvance>) =>
    payrollOps.updatePayrollAdvanceOp(this, id, patch);
  deletePayrollAdvance = (id: string) => payrollOps.deletePayrollAdvanceOp(this, id);
  disbursePayroll = (input: DisbursePayrollInput) => payrollOps.disbursePayrollOp(this, input);

  // Prizes & Concessions
  listPremios = () => prizeOps.listPrizesOp(this);
  createPremio = (input: CreatePrizeInput) => prizeOps.createPrizeOp(this, input);
  updatePremio = (id: string, patch: UpdatePrizeInput) => prizeOps.updatePrizeOp(this, id, patch);
  deletePremio = (id: string) => prizeOps.deletePrizeOp(this, id);
  listMovimientosPremios = (premioId?: string) =>
    prizeOps.listPrizeMovementsOp(this, premioId);
  registrarMovimientoPremio = (input: PrizeStockMovementInput) =>
    prizeOps.registerPrizeMovementOp(this, input);
  listCanjesPremios = (pedidoId?: string) => prizeOps.listPrizeRedemptionsOp(this, pedidoId);
  canjearPremioPedido = (input: RedeemPrizeInput) => prizeOps.redeemOrderPrizeOp(this, input);
  anularCanjePremio = (canjeId: string, anuladoPor: string, motivo: string) =>
    prizeOps.revokePrizeRedemptionOp(this, canjeId, anuladoPor, motivo);
  otorgarConcesionPremio = (pedidoId: string, usuarioId: string, motivo: string) =>
    prizeOps.grantPrizeConcessionOp(this, pedidoId, usuarioId, motivo);
  revocarConcesionPremio = (pedidoId: string, usuarioId: string, motivo: string) =>
    prizeOps.revokePrizeConcessionOp(this, pedidoId, usuarioId, motivo);
  cambiarModalidadPremioPedido = (
    pedidoId: string,
    conPremio: boolean,
    usuarioId: string,
    motivo?: string,
    premioSolicitado?: { id: string; nombre: string } | null,
  ) =>
    prizeOps.toggleOrderPrizeModeOp(
      this,
      pedidoId,
      conPremio,
      usuarioId,
      motivo,
      premioSolicitado,
    );

  // Sync & Reset
  async sincronizar(): Promise<SyncResult> {
    const res = await syncEngine.sincronizar();
    if (typeof navigator !== "undefined" && navigator.onLine) {
      await syncEngine.pullDelta();
    }
    await this.reloadEntityFromIndexedDb("all");
    dataCache.clear();
    return { sincronizados: res.sincronizados, conflictos: res.conflictos };
  }

  async resetAndReseed(): Promise<void> {
    if (typeof window !== "undefined" && typeof window.indexedDB !== "undefined") {
      try {
        await clearAllOfflineData();
      } catch {
        // Ignore clear errors
      }
    }

    this.clientes = [];
    this.pedidos = [];
    this.cobros = [];
    this.visitas = [];
    this.devoluciones = [];
    this.historial = [];
    this.stock = [];
    this.profiles = [];
    this.zonas = [];
    this.estados = [];
    this.municipios = [];
    this.productos = [];
    this.cajas = [];
    this.flujoCaja = [];
    this.categoriasFlujo = [];
    this.proveedores = [];
    this.cuentasPorPagar = [];
    this.pagosProveedores = [];
    this.payrollPeriodos = [];
    this.payrollDetalles = [];
    this.payrollAdelantos = [];
    this.premios = [];
    this.movimientosPremios = [];
    this.canjesPremios = [];
    this.arqueosAlmacen = [];
    this.tasas = [];
    this.configuracion = [];
    this.syncRuntimeConfigAndRates();

    this.initialized = false;
    this.initPromise = null;
    dataCache.clear();

    await this.init();
  }
}
