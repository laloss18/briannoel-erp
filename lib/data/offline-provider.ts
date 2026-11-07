import * as db from "@/data/mocks";
import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import { generateUuid } from "@/lib/utils/uuid";
import type {
  Customer,
  ExchangeRate,
  Order,
  Payment,
  Product,
  Profile,
  VehicleStock,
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
import type { PendingMutation } from "./offline/types";
import type {
  CambioEstadoPedidoInput,
  CerrarPedidoManualInput,
  ClienteInput,
  CobroInput,
  CobroEditInput,
  PedidoInput,
  StockMovimientoInput,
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

  async init(): Promise<void> {
    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") return;
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const seeded = await seedIfEmpty({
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
        });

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
          ] = await Promise.all([
            listSynced<Customer>("cliente"),
            listSynced<Order>("pedido"),
            listSynced<Payment>("cobro"),
            listSynced<Zone>("zona"),
            listSynced<Product>("producto"),
            listSynced<VehicleStock>("stock"),
            listSynced<Profile>("perfil"),
            listSynced<ExchangeRate>("tasa"),
          ]);

          if (customersDb.length > 0) this.clientes = customersDb;
          if (ordersDb.length > 0) this.pedidos = ordersDb;
          if (paymentsDb.length > 0) this.cobros = paymentsDb;
          if (zonesDb.length > 0) this.zonas = zonesDb;
          if (productsDb.length > 0) this.productos = productsDb;
          if (stockDb.length > 0) this.stock = stockDb;
          if (profilesDb.length > 0) this.profiles = profilesDb;
          if (ratesDb.length > 0) {
            db.tasas_cambio.length = 0;
            db.tasas_cambio.push(...ratesDb.sort((a, b) => (a.fecha < b.fecha ? 1 : -1)));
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

  override async createPedido(input: PedidoInput): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.createPedido(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("pedido", order.id, order, order.version);
        const customer = this.clientes.find((c) => c.id === order.cliente_id);
        if (customer) {
          await putSynced("cliente", customer.id, customer, customer.version);
        }

        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "pedido",
          accion: "create",
          registroId: order.id,
          payload: input,
          version: order.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist order offline:", err);
      }
    }

    return order;
  }

  override async cambiarEstadoPedido(input: CambioEstadoPedidoInput): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.cambiarEstadoPedido(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("pedido", order.id, order, order.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "pedido",
          accion: "update",
          registroId: order.id,
          payload: input,
          version: order.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist order status offline:", err);
      }
    }

    return order;
  }

  override async cerrarPedidoManual(input: CerrarPedidoManualInput): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.cerrarPedidoManual(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("pedido", order.id, order, order.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "pedido",
          accion: "update",
          registroId: order.id,
          payload: input,
          version: order.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist manual order close offline:", err);
      }
    }

    return order;
  }

  override async updatePedido(id: string, patch: Partial<Order>): Promise<Order> {
    await this.ensureInitialized();
    const order = await super.updatePedido(id, patch);

    if (typeof window !== "undefined") {
      try {
        await putSynced("pedido", order.id, order, order.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "pedido",
          accion: "update",
          registroId: order.id,
          payload: patch,
          version: order.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist order update offline:", err);
      }
    }

    return order;
  }

  override async deletePedido(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deletePedido(id);

    if (typeof window !== "undefined") {
      try {
        const order = this.pedidos.find((p) => p.id === id);
        if (order) {
          await putSynced("pedido", order.id, order, order.version);
        }
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "pedido",
          accion: "delete",
          registroId: id,
          payload: { id },
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist order deletion offline:", err);
      }
    }
  }

  override async createCobro(input: CobroInput): Promise<Payment> {
    await this.ensureInitialized();
    const payment = await super.createCobro(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("cobro", payment.id, payment, 1);

        if (payment.pedido_id) {
          const order = this.pedidos.find((p) => p.id === payment.pedido_id);
          if (order) await putSynced("pedido", order.id, order, order.version);
        }
        const customer = this.clientes.find((c) => c.id === payment.cliente_id);
        if (customer) await putSynced("cliente", customer.id, customer, customer.version);

        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "cobro",
          accion: "create",
          registroId: payment.id,
          payload: input,
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist payment offline:", err);
      }
    }

    return payment;
  }

  override async updateCobro(id: string, input: CobroEditInput): Promise<Payment> {
    await this.ensureInitialized();
    const payment = await super.updateCobro(id, input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("cobro", payment.id, payment, 1);

        if (payment.pedido_id) {
          const order = this.pedidos.find((p) => p.id === payment.pedido_id);
          if (order) await putSynced("pedido", order.id, order, order.version);
        }

        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "cobro",
          accion: "update",
          registroId: payment.id,
          payload: input,
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist payment update offline:", err);
      }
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
          await putSynced("cobro", deletedPayment.id, deletedPayment, 1);
        }

        if (pedidoId) {
          const order = this.pedidos.find((p) => p.id === pedidoId);
          if (order) await putSynced("pedido", order.id, order, order.version);
        }

        if (wasWallet && clienteId) {
          const customer = this.clientes.find((c) => c.id === clienteId);
          if (customer) await putSynced("cliente", customer.id, customer, customer.version);
        }

        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "cobro",
          accion: "delete",
          registroId: id,
          payload: { id },
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist payment deletion offline:", err);
      }
    }
  }

  override async verificarCobro(id: string, verificado: boolean, userId: string): Promise<Payment> {
    await this.ensureInitialized();
    const payment = await super.verificarCobro(id, verificado, userId);

    if (typeof window !== "undefined") {
      try {
        await putSynced("cobro", payment.id, payment, 1);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist verified payment offline:", err);
      }
    }

    return payment;
  }

  override async verificarCobrosLote(ids: string[], verificado: boolean, userId: string): Promise<number> {
    await this.ensureInitialized();
    const count = await super.verificarCobrosLote(ids, verificado, userId);

    if (typeof window !== "undefined" && count > 0) {
      try {
        const idsSet = new Set(ids);
        for (const payment of this.cobros) {
          if (idsSet.has(payment.id)) {
            await putSynced("cobro", payment.id, payment, 1);
          }
        }
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist batch verified payments offline:", err);
      }
    }

    return count;
  }

  override async createCliente(input: ClienteInput): Promise<Customer> {
    await this.ensureInitialized();
    const customer = await super.createCliente(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("cliente", customer.id, customer, customer.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "cliente",
          accion: "create",
          registroId: customer.id,
          payload: input,
          version: customer.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist customer offline:", err);
      }
    }

    return customer;
  }

  override async updateCliente(id: string, patch: Partial<ClienteInput>): Promise<Customer> {
    await this.ensureInitialized();
    const customer = await super.updateCliente(id, patch);

    if (typeof window !== "undefined") {
      try {
        await putSynced("cliente", customer.id, customer, customer.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "cliente",
          accion: "update",
          registroId: customer.id,
          payload: patch,
          version: customer.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist customer update offline:", err);
      }
    }

    return customer;
  }

  override async deleteCliente(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteCliente(id);

    if (typeof window !== "undefined") {
      try {
        const customer = this.clientes.find((c) => c.id === id);
        if (customer) {
          await putSynced("cliente", customer.id, customer, customer.version);
          const mutation: PendingMutation = {
            id: generateUuid(),
            entidad: "cliente",
            accion: "delete",
            registroId: id,
            payload: { deleted_at: customer.deleted_at },
            version: customer.version,
            timestamp: new Date().toISOString(),
            intentos: 0,
          };
          await enqueuePending(mutation);
        }
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist customer deletion offline:", err);
      }
    }
  }

  override async createProducto(
    input: Omit<Product, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<Product> {
    await this.ensureInitialized();
    const product = await super.createProducto(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("producto", product.id, product, product.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "producto",
          accion: "create",
          registroId: product.id,
          payload: input,
          version: product.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist product offline:", err);
      }
    }

    return product;
  }

  override async updateProducto(id: string, patch: Partial<Product>): Promise<Product> {
    await this.ensureInitialized();
    const product = await super.updateProducto(id, patch);

    if (typeof window !== "undefined") {
      try {
        await putSynced("producto", product.id, product, product.version);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "producto",
          accion: "update",
          registroId: product.id,
          payload: patch,
          version: product.version,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist product update offline:", err);
      }
    }

    return product;
  }

  override async deleteProducto(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteProducto(id);

    if (typeof window !== "undefined") {
      try {
        const product = this.productos.find((p) => p.id === id);
        if (product) {
          await putSynced("producto", product.id, product, product.version);
          const mutation: PendingMutation = {
            id: generateUuid(),
            entidad: "producto",
            accion: "delete",
            registroId: id,
            payload: { deleted_at: product.deleted_at },
            version: product.version,
            timestamp: new Date().toISOString(),
            intentos: 0,
          };
          await enqueuePending(mutation);
        }
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist product deletion offline:", err);
      }
    }
  }

  override async createZona(input: { municipio_id: string | null; nombre: string }): Promise<Zone> {
    await this.ensureInitialized();
    const zone = await super.createZona(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("zona", zone.id, zone, 1);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "zona",
          accion: "create",
          registroId: zone.id,
          payload: input,
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist zone offline:", err);
      }
    }

    return zone;
  }

  override async deleteZona(id: string): Promise<void> {
    await this.ensureInitialized();
    await super.deleteZona(id);

    if (typeof window !== "undefined") {
      try {
        await removeSynced("zona", id);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "zona",
          accion: "delete",
          registroId: id,
          payload: { id },
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist zone deletion offline:", err);
      }
    }
  }

  override async createStockMovimiento(input: StockMovimientoInput): Promise<VehicleStock> {
    await this.ensureInitialized();
    const movement = await super.createStockMovimiento(input);

    if (typeof window !== "undefined") {
      try {
        await putSynced("stock", movement.id, movement, 1);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "stock",
          accion: "create",
          registroId: movement.id,
          payload: input,
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist stock movement offline:", err);
      }
    }

    return movement;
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

    if (typeof window !== "undefined") {
      try {
        await putSynced("tasa", rate.id, rate, 1);
        const mutation: PendingMutation = {
          id: generateUuid(),
          entidad: "tasa",
          accion: "create",
          registroId: rate.id,
          payload: input,
          version: 1,
          timestamp: new Date().toISOString(),
          intentos: 0,
        };
        await enqueuePending(mutation);

        setStoredExchangeRate(rate.tasa, rate.moneda_origen ?? "USD");
        window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: rate }));
      } catch (err) {
        console.warn("[IndexedDbDataProvider] Failed to persist exchange rate offline:", err);
      }
    }

    return rate;
  }

  async resetAndReseed(): Promise<void> {
    if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
      this.clientes = [...db.clientes];
      this.pedidos = [...db.pedidos];
      this.cobros = [...db.cobros];
      this.zonas = [...db.zonas];
      this.productos = [...db.productos];
      this.stock = [...db.stock_vehiculo];
      this.profiles = [...db.profiles];
      return;
    }

    try {
      await clearAllOfflineData();
    } catch {
      // Ignore if stores could not be cleared
    }

    this.initialized = false;
    this.initPromise = null;

    this.clientes = [...db.clientes];
    this.pedidos = [...db.pedidos];
    this.cobros = [...db.cobros];
    this.zonas = [...db.zonas];
    this.productos = [...db.productos];
    this.stock = [...db.stock_vehiculo];
    this.profiles = [...db.profiles];

    try {
      await seedIfEmpty({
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
      });
    } catch (err) {
      console.warn("[IndexedDbDataProvider] Error during resetAndReseed seeding:", err);
    }

    this.initialized = true;
    dataCache.clear();
  }
}
