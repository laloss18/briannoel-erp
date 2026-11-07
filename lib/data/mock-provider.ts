import * as db from "@/data/mocks";
import { buildAppConfig, type AppConfig } from "@/lib/domain/config";
import { setStoredExchangeRate } from "@/lib/domain/exchange-rate";
import {
  calculateCollectionsCommission,
  calculatePayrollPeriodTotals,
  calculateSalesCommission,
  calculateStaffSettlement,
  generatePayrollPeriodCode,
} from "@/lib/domain/payroll";
import { addDays, toDateOnly } from "@/lib/utils/date";
import { generateUuid } from "@/lib/utils/uuid";
import { dataCache } from "./cache";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Cliente,
  Cobro,
  Devolucion,
  Estado,
  EstadoPedido,
  Configuracion,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  ProfileCompensationConfig,
  TasaCambio,
  CedulaTipo,
  Municipio,
  Pedido,
  PedidoHistorial,
  PedidoItem,
  Producto,
  Profile,
  Role,
  StockVehiculo,
  Supplier,
  SupplierPayment,
  TipoVenta,
  VisitaProgramada,
  Zona,
} from "@/types";
import {
  DEFAULT_PRODUCT_NAME,
  calculateOrderTotals,
  convertPaymentToUsd,
  getPendingBalanceUsd,
  roundCurrency,
} from "@/types";
import type {
  CashMovementInput,
  ClienteInput,
  CambioEstadoPedidoInput,
  CerrarPedidoManualInput,
  CobroEditInput,
  CobroInput,
  CreateCashAccountInput,
  UpdateCashAccountInput,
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
} from "./provider";

const construirConfig = buildAppConfig;
const soloFecha = toDateOnly;
const sumarDias = addDays;
const guardarTasaLocal = setStoredExchangeRate;
const PRODUCTO = DEFAULT_PRODUCT_NAME;
const calcularTotalesPedido = calculateOrderTotals;
const cobroEnUsd = convertPaymentToUsd;
const redondear2 = roundCurrency;
const saldoPendienteUsd = getPendingBalanceUsd;

const nowIso = () => new Date().toISOString();
const newId = () => generateUuid();

const DIAS_CREDITO_DEFAULT = 15;
const PRODUCTOR_DEFAULT =
  db.profiles.find((p) => p.role === "promotor")?.id ?? db.profiles[12].id;
const SUPERVISOR_DEFAULT = db.profiles[2].id;

export class MockDataProvider implements DataProvider {
  protected clientes: Cliente[] = [...db.clientes];
  protected pedidos: Pedido[] = [...db.pedidos];
  protected cobros: Cobro[] = [...db.cobros];
  protected visitas: VisitaProgramada[] = [...db.visitas_programadas];
  protected devoluciones: Devolucion[] = [...db.devoluciones];
  protected historial: PedidoHistorial[] = [...db.pedidos_historial];
  protected stock: StockVehiculo[] = [...db.stock_vehiculo];
  protected profiles: Profile[] = [...db.profiles];
  protected zonas: Zona[] = [...db.zonas];
  protected productos: Producto[] = [...(db.productos ?? [])];
  protected cajas: CashAccount[] = [...(db.cajas_cuentas ?? [])];
  protected flujoCaja: CashFlowMovement[] = [...(db.flujo_caja_movimientos ?? [])];
  protected categoriasFlujo: CashCategory[] = [...(db.categorias_flujo ?? [])];
  protected proveedores: Supplier[] = [...(db.proveedores ?? [])];
  protected cuentasPorPagar: AccountPayable[] = [...(db.cuentas_por_pagar ?? [])];
  protected pagosProveedores: SupplierPayment[] = [...(db.pagos_proveedores ?? [])];
  protected payrollPeriodos: PayrollPeriod[] = [...(db.payroll_periodos ?? [])];
  protected payrollDetalles: PayrollDetail[] = [...(db.payroll_detalles ?? [])];
  protected payrollAdelantos: PayrollAdvance[] = [...(db.payroll_adelantos ?? [])];

  constructor() {
    dataCache.clear();
  }

  private config(): AppConfig {
    return construirConfig(db.configuracion);
  }

  private precioUsd(tipo: TipoVenta): number {
    const cfg = this.config();
    return tipo === "contado" ? cfg.precioUnitarioContado : cfg.precioUnitarioCredito;
  }

  private plazoDefault(): number {
    return this.config().plazoCreditoDefault || DIAS_CREDITO_DEFAULT;
  }

  private agruparCobrosVivosPorPedido(): Map<string, Cobro[]> {
    const mapa = new Map<string, Cobro[]>();
    for (const c of this.cobros) {
      if (c.deleted_at !== null) continue;
      const lista = mapa.get(c.pedido_id);
      if (lista) lista.push(c);
      else mapa.set(c.pedido_id, [c]);
    }
    return mapa;
  }

  private montoPagado(
    pedidoId: string,
    hasta?: string,
    cobrosMap?: Map<string, Cobro[]>,
  ): number {
    const lista = cobrosMap ? (cobrosMap.get(pedidoId) ?? []) : this.cobros;
    let sum = 0;
    for (const c of lista) {
      if (!cobrosMap && (c.pedido_id !== pedidoId || c.deleted_at !== null)) continue;
      if (!hasta || soloFecha(c.fecha_cobro) <= hasta) {
        sum += c.monto_usd;
      }
    }
    return redondear2(sum);
  }

  private convertirContadoVencido(
    pedido: Pedido,
    ts: string,
    idx?: number,
    cobrosMap?: Map<string, Cobro[]>,
    cfgOverride?: AppConfig,
  ): void {
    const original = pedido.tipo_venta_original ?? pedido.tipo_venta;
    if (original !== "contado" || pedido.convertido_a_credito_at) return;
    if (!pedido.fecha_entrega) return;
    const cfg = cfgOverride ?? this.config();
    const ventana = sumarDias(pedido.fecha_entrega, cfg.ventanaContadoDias);
    if (soloFecha(ts) <= ventana) return;
    const base = redondear2(
      Math.max(0, pedido.monto_total_usd - (pedido.recargo_mora_usd ?? 0)),
    );
    if (this.montoPagado(pedido.id, ventana, cobrosMap) + 0.005 >= base) return;

    const targetIdx = idx !== undefined ? idx : this.pedidos.findIndex((p) => p.id === pedido.id);
    if (targetIdx === -1) return;
    const actual = this.pedidos[targetIdx];
    const vencimiento = sumarDias(pedido.fecha_entrega, cfg.plazoCreditoDefault);
    const nuevoPrecio = cfg.precioUnitarioCredito;
    const nuevosTotales = calcularTotalesPedido({
      precioUnitario: nuevoPrecio,
      cantidad: actual.cantidad,
      descuento: actual.descuento_usd,
      ivaPct: actual.iva_pct,
      recargoMora: actual.recargo_mora_usd,
    });

    this.pedidos[targetIdx] = {
      ...actual,
      tipo_venta: "credito",
      tipo_venta_original: "contado",
      convertido_a_credito_at: `${ventana}T23:59:59.000Z`,
      dias_credito: cfg.plazoCreditoDefault,
      fecha_vencimiento: `${vencimiento}T23:59:59.000Z`,
      precio_unitario_usd: nuevoPrecio,
      subtotal_usd: nuevosTotales.subtotal,
      iva_usd: nuevosTotales.iva,
      monto_total_usd: nuevosTotales.total,
      version: actual.version + 1,
      updated_at: ts,
    };
  }

  /** Recargo único del 16% para clientes morosos (+21 días desde entrega / +6 días vencido). */
  private aplicarRecargoMora(
    pedido: Pedido,
    ts: string,
    idx?: number,
    cobrosMap?: Map<string, Cobro[]>,
    cfgOverride?: AppConfig,
  ): void {
    if (!pedido.fecha_entrega) return;
    if (pedido.recargo_mora_usd > 0) return;
    const cfg = cfgOverride ?? this.config();
    const moraDesde = sumarDias(pedido.fecha_vencimiento, cfg.diasMora);
    if (soloFecha(ts) <= moraDesde) return;
    const base = redondear2(Math.max(0, pedido.monto_total_usd));
    if (base <= 0) return;
    if (this.montoPagado(pedido.id, moraDesde, cobrosMap) + 0.005 >= base) return;

    const targetIdx = idx !== undefined ? idx : this.pedidos.findIndex((p) => p.id === pedido.id);
    if (targetIdx === -1) return;
    const actual = this.pedidos[targetIdx];
    const recargo = redondear2((base * cfg.recargoMoraPct) / 100);
    this.pedidos[targetIdx] = {
      ...actual,
      recargo_mora_usd: recargo,
      monto_total_usd: redondear2(base + recargo),
      version: actual.version + 1,
      updated_at: ts,
    };
  }

  private actualizarPedidos(): void {
    const ts = nowIso();
    const cobrosMap = this.agruparCobrosVivosPorPedido();
    const cfg = this.config();
    for (let i = 0; i < this.pedidos.length; i++) {
      const pedido = this.pedidos[i];
      if (pedido.deleted_at !== null) continue;
      if (pedido.estado !== "entregado" && pedido.estado !== "cerrado") {
        continue;
      }
      this.convertirContadoVencido(pedido, ts, i, cobrosMap, cfg);
    }
    for (let i = 0; i < this.pedidos.length; i++) {
      const pedido = this.pedidos[i];
      if (pedido.deleted_at !== null) continue;
      if (pedido.estado !== "entregado" && pedido.estado !== "cerrado") {
        continue;
      }
      this.aplicarRecargoMora(pedido, ts, i, cobrosMap, cfg);
      this.recalcularDeudaPedido(this.pedidos[i].id, ts, this.pedidos[i].promotor_id, i, cobrosMap);
    }
  }

  protected tasaActual(divisa: "USD" | "EUR" = "USD"): number {
    const ordenadas = [...db.tasas_cambio]
      .filter((t) => (t.moneda_origen ?? "USD") === divisa)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    return ordenadas[0]?.tasa ?? (divisa === "EUR" ? 46.2 : 42.5);
  }

  private registrarHistorial(
    pedidoId: string,
    estadoAnterior: EstadoPedido,
    estadoNuevo: EstadoPedido,
    motivo: string | null,
    cambiadoPor: string,
  ) {
    this.historial.push({
      id: newId(),
      pedido_id: pedidoId,
      estado_anterior: estadoAnterior,
      estado_nuevo: estadoNuevo,
      motivo,
      cambiado_por: cambiadoPor,
      created_at: nowIso(),
    });
  }

  private pushStock(input: StockMovimientoInput): StockVehiculo {
    const ts = nowIso();
    const movimiento: StockVehiculo = {
      id: newId(),
      supervisor_id: input.supervisor_id,
      producto: input.producto ?? PRODUCTO,
      tipo_movimiento: input.tipo_movimiento,
      cantidad: input.cantidad,
      pedido_id: input.pedido_id ?? null,
      notas: input.notas ?? null,
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.stock.push(movimiento);
    return movimiento;
  }

  async getPerfil(userId: string) {
    return this.profiles.find((p) => p.id === userId) ?? null;
  }

  async listProfiles(role?: Role) {
    const key = role ? `profiles:${role}` : "profiles:all";
    return dataCache.fetchOr(key, async () =>
      role ? this.profiles.filter((p) => p.role === role) : [...this.profiles],
    );
  }

  async updatePerfil(
    userId: string,
    patch: Partial<Pick<Profile, "name" | "phone" | "email">>,
  ): Promise<Profile> {
    const idx = this.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error(`Perfil no encontrado: ${userId}`);
    this.profiles[idx] = {
      ...this.profiles[idx],
      ...patch,
      updated_at: nowIso(),
    };
    dataCache.invalidate("profiles");
    return this.profiles[idx];
  }

  async createUsuario(input: CreateUsuarioInput): Promise<Profile> {
    const ts = nowIso();
    const perfil: Profile = {
      id: newId(),
      role: input.role,
      name: input.nombre,
      phone: input.telefono,
      email: input.email,
      created_at: ts,
      updated_at: ts,
    };
    this.profiles.push(perfil);
    dataCache.invalidate("profiles");
    return perfil;
  }

  async listEstados(): Promise<Estado[]> {
    return dataCache.fetchOr("estados", async () => [...db.estados]);
  }

  async listMunicipios(): Promise<Municipio[]> {
    return dataCache.fetchOr("municipios", async () => [...db.municipios]);
  }

  async listZonas() {
    return dataCache.fetchOr("zonas", async () => [...this.zonas]);
  }

  async createZona(input: { municipio_id: string | null; nombre: string }): Promise<Zona> {
    const ts = nowIso();
    const existente = this.zonas.find(
      (z) => z.municipio_id === input.municipio_id && z.nombre.toLowerCase() === input.nombre.toLowerCase(),
    );
    if (existente) return existente;
    const zona: Zona = {
      id: newId(),
      municipio_id: input.municipio_id,
      nombre: input.nombre,
      descripcion: null,
      created_at: ts,
      updated_at: ts,
    };
    this.zonas.push(zona);
    dataCache.invalidate("zonas");
    return zona;
  }

  async updateZona(
    id: string,
    patch: { nombre?: string; municipio_id?: string | null },
  ): Promise<Zona> {
    const idx = this.zonas.findIndex((z) => z.id === id);
    if (idx === -1) throw new Error("Zona no encontrada");
    const ts = nowIso();
    const actual = this.zonas[idx];
    const actualizada: Zona = {
      ...actual,
      nombre: patch.nombre !== undefined ? patch.nombre.trim() : actual.nombre,
      municipio_id: patch.municipio_id !== undefined ? patch.municipio_id : actual.municipio_id,
      updated_at: ts,
    };
    this.zonas[idx] = actualizada;
    dataCache.invalidate("zonas");
    return actualizada;
  }

  async deleteZona(id: string): Promise<void> {
    const idx = this.zonas.findIndex((z) => z.id === id);
    if (idx === -1) return;
    this.zonas.splice(idx, 1);
    dataCache.invalidate("zonas");
  }

  async listProductos(): Promise<Producto[]> {
    return dataCache.fetchOr("productos", async () =>
      this.productos.filter((p) => p.deleted_at === null),
    );
  }

  async getProducto(id: string): Promise<Producto | null> {
    const p = this.productos.find((item) => item.id === id && item.deleted_at === null);
    return p ? { ...p } : null;
  }

  async createProducto(
    input: Omit<Producto, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<Producto> {
    const ts = nowIso();
    const nuevo: Producto = {
      ...input,
      id: newId(),
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.productos.push(nuevo);
    dataCache.invalidate("productos");
    return { ...nuevo };
  }

  async updateProducto(id: string, patch: Partial<Producto>): Promise<Producto> {
    const idx = this.productos.findIndex((item) => item.id === id);
    if (idx === -1) throw new Error("Producto no encontrado");
    const ts = nowIso();
    this.productos[idx] = {
      ...this.productos[idx],
      ...patch,
      updated_at: ts,
      version: this.productos[idx].version + 1,
    };
    dataCache.invalidate("productos");
    return { ...this.productos[idx] };
  }

  async deleteProducto(id: string): Promise<void> {
    const idx = this.productos.findIndex((item) => item.id === id);
    if (idx === -1) return;
    const ts = nowIso();
    this.productos[idx] = {
      ...this.productos[idx],
      deleted_at: ts,
      activo: false,
      version: this.productos[idx].version + 1,
    };
    dataCache.invalidate("productos");
  }

  async listClientes() {
    return dataCache.fetchOr("clientes", async () =>
      this.clientes.filter((c) => c.deleted_at === null),
    );
  }

  async getCliente(id: string) {
    return this.clientes.find((c) => c.id === id) ?? null;
  }

  async findClienteByDocumento(cedulaTipo: CedulaTipo, cedulaNumero: string): Promise<Cliente | null> {
    return this.clientes.find(
      (c) => c.cedula_tipo === cedulaTipo && c.cedula_numero === cedulaNumero
    ) ?? null;
  }

  async createCliente(input: ClienteInput): Promise<Cliente> {
    const ts = nowIso();
    const cliente: Cliente = {
      id: newId(),
      user_id: input.user_id,
      nombre: input.nombre,
      telefono: input.telefono,
      cedula_tipo: input.cedula_tipo,
      cedula_numero: input.cedula_numero,
      direccion: input.direccion,
      latitud: input.latitud,
      longitud: input.longitud,
      ubicacion_fuente: input.ubicacion_fuente,
      zona_id: input.zona_id,
      limite_credito: input.limite_credito,
      score_crediticio: input.score_crediticio,
      consentimiento: input.consentimiento,
      activo: true,
      foto_fachada: input.foto_fachada,
      foto_cliente: input.foto_cliente,
      foto_identidad: input.foto_identidad,
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.clientes.push(cliente);
    dataCache.invalidate("clientes");
    return cliente;
  }

  async updateCliente(id: string, patch: Partial<Cliente>): Promise<Cliente> {
    const idx = this.clientes.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Cliente no encontrado: ${id}`);
    this.clientes[idx] = {
      ...this.clientes[idx],
      ...patch,
      version: this.clientes[idx].version + 1,
      updated_at: nowIso(),
    };
    dataCache.invalidate("clientes");
    return this.clientes[idx];
  }

  async deleteCliente(id: string): Promise<void> {
    const idx = this.clientes.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Cliente no encontrado: ${id}`);
    const conSaldo = this.pedidos.some(
      (p) => p.cliente_id === id && p.deleted_at === null && saldoPendienteUsd(p) > 0,
    );
    if (conSaldo) {
      throw new Error("No puedes eliminar un cliente con pedidos con saldo pendiente.");
    }
    const ts = nowIso();
    this.clientes[idx] = {
      ...this.clientes[idx],
      deleted_at: ts,
      version: this.clientes[idx].version + 1,
      updated_at: ts,
    };
    dataCache.invalidate("clientes");
  }

  async listPedidos() {
    return dataCache.fetchOr("pedidos", async () => {
      this.actualizarPedidos();
      return this.pedidos.filter((p) => p.deleted_at === null);
    });
  }

  async createPedido(input: PedidoInput): Promise<Pedido> {
    const ts = nowIso();
    const cfg = this.config();
    const diasCredito =
      input.dias_credito ??
      (input.tipo_venta === "contado" ? cfg.ventanaContadoDias : this.plazoDefault());
    const vencimiento = new Date(ts);
    vencimiento.setDate(vencimiento.getDate() + diasCredito);

    const precioUnitarioBase = input.precio_unitario_usd ?? this.precioUsd(input.tipo_venta);
    const ivaPct = input.iva_pct ?? cfg.ivaPct;
    const descuento = input.descuento_usd ?? 0;
    const recargoMora = input.recargo_mora_usd ?? 0;

    let items: PedidoItem[] | undefined;
    let cantidadTotal = input.cantidad ?? 0;
    let subtotalCalculado = 0;
    let nombreProducto = PRODUCTO;
    let precioUnitarioCalculado = precioUnitarioBase;

    const pedidoId = newId();

    if (input.items && input.items.length > 0) {
      items = input.items.map((it) => {
        const prod = this.productos.find((p) => p.id === it.producto_id);
        const pNombre = prod ? prod.nombre : PRODUCTO;
        const pUnitario =
          it.precio_unitario_usd ??
          (prod
            ? input.tipo_venta === "contado"
              ? prod.precio_base_contado
              : prod.precio_base_credito
            : precioUnitarioBase);
        const sub = redondear2(it.cantidad * pUnitario);
        return {
          id: newId(),
          pedido_id: pedidoId,
          producto_id: it.producto_id,
          producto_nombre: pNombre,
          cantidad: it.cantidad,
          precio_unitario_usd: pUnitario,
          subtotal_usd: sub,
        };
      });

      cantidadTotal = items.reduce((acc, it) => acc + it.cantidad, 0);
      subtotalCalculado = items.reduce((acc, it) => acc + it.subtotal_usd, 0);
      precioUnitarioCalculado = cantidadTotal > 0 ? redondear2(subtotalCalculado / cantidadTotal) : precioUnitarioBase;
      nombreProducto = items.length === 1 ? items[0].producto_nombre : `${items.length} productos`;
    }

    const totales = calcularTotalesPedido({
      precioUnitario: items ? (cantidadTotal > 0 ? subtotalCalculado / cantidadTotal : 0) : precioUnitarioCalculado,
      cantidad: cantidadTotal,
      descuento,
      ivaPct,
      recargoMora,
    });

    const pedido: Pedido = {
      id: pedidoId,
      cliente_id: input.cliente_id,
      producto: nombreProducto,
      cantidad: cantidadTotal,
      items,
      tipo_venta: input.tipo_venta,
      tipo_venta_original: input.tipo_venta,
      convertido_a_credito_at: null,
      precio_unitario_usd: redondear2(precioUnitarioCalculado),
      subtotal_usd: totales.subtotal,
      descuento_usd: descuento,
      iva_pct: ivaPct,
      iva_usd: totales.iva,
      recargo_mora_usd: recargoMora,
      monto_total_usd: totales.total,
      estado: "captado",
      motivo_rechazo: null,
      supervisor_id: input.supervisor_id ?? null,
      promotor_id: input.promotor_id ?? PRODUCTOR_DEFAULT,
      cobrador_asignado_id: null,
      tasa_bcv: this.tasaActual(),
      monto_pagado_usd: 0,
      deuda_estado: "pendiente",
      dias_credito: diasCredito,
      fecha_vencimiento: vencimiento.toISOString(),
      fecha_pedido: ts,
      fecha_entrega: null,
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.pedidos.push(pedido);
    dataCache.invalidate("pedidos");
    return pedido;
  }

  async updatePedido(id: string, patch: Partial<Pedido>): Promise<Pedido> {
    const idx = this.pedidos.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Pedido no encontrado: ${id}`);
    const anterior = this.pedidos[idx];

    const tocaMontos =
      patch.cantidad !== undefined ||
      patch.precio_unitario_usd !== undefined ||
      patch.descuento_usd !== undefined ||
      patch.iva_pct !== undefined ||
      patch.recargo_mora_usd !== undefined;

    let montos: Partial<Pedido> = {};
    if (tocaMontos) {
      const precio = patch.precio_unitario_usd ?? anterior.precio_unitario_usd;
      const cantidad = patch.cantidad ?? anterior.cantidad;
      const descuento = patch.descuento_usd ?? anterior.descuento_usd;
      const ivaPct = patch.iva_pct ?? anterior.iva_pct;
      const recargo = patch.recargo_mora_usd ?? anterior.recargo_mora_usd;
      const totales = calcularTotalesPedido({
        precioUnitario: precio,
        cantidad,
        descuento,
        ivaPct,
        recargoMora: recargo,
      });
      montos = {
        subtotal_usd: totales.subtotal,
        iva_usd: totales.iva,
        monto_total_usd: totales.total,
      };
    }

    const actualizado: Pedido = {
      ...anterior,
      ...patch,
      ...montos,
      version: anterior.version + 1,
      updated_at: nowIso(),
    };
    this.pedidos[idx] = actualizado;
    if (patch.estado && patch.estado !== anterior.estado) {
      this.registrarHistorial(
        id,
        anterior.estado,
        patch.estado,
        patch.motivo_rechazo ?? null,
        patch.supervisor_id ?? anterior.supervisor_id ?? SUPERVISOR_DEFAULT,
      );
    }
    dataCache.invalidate("pedidos");
    return actualizado;
  }

  async cambiarEstadoPedido(input: CambioEstadoPedidoInput): Promise<Pedido> {
    const idx = this.pedidos.findIndex((p) => p.id === input.pedido_id);
    if (idx === -1) throw new Error(`Pedido no encontrado: ${input.pedido_id}`);
    const anterior = this.pedidos[idx];
    const ts = nowIso();

    const patch: Partial<Pedido> = { estado: input.estado };
    if (input.supervisor_id !== undefined) patch.supervisor_id = input.supervisor_id;
    if (input.estado === "cancelado") patch.motivo_rechazo = input.motivo ?? null;

    if (input.estado === "entregado") {
      const entrega = input.fecha_entrega ?? ts;
      const cfg = this.config();
      const original = anterior.tipo_venta_original ?? anterior.tipo_venta;
      const dias =
        input.dias_credito ??
        (original === "contado" && !anterior.convertido_a_credito_at
          ? cfg.ventanaContadoDias
          : anterior.dias_credito);
      const vencimiento = new Date(entrega);
      vencimiento.setDate(vencimiento.getDate() + dias);
      patch.fecha_entrega = entrega;
      patch.tipo_venta_original = original;
      patch.dias_credito = dias;
      patch.fecha_vencimiento = vencimiento.toISOString();
      patch.deuda_estado = anterior.monto_pagado_usd > 0 ? "pagando" : "pendiente";
    }

    const actualizado: Pedido = {
      ...anterior,
      ...patch,
      version: anterior.version + 1,
      updated_at: ts,
    };
    this.pedidos[idx] = actualizado;

    if (input.estado === "entregado" && anterior.estado !== "entregado") {
      if (actualizado.items && actualizado.items.length > 0) {
        for (const item of actualizado.items) {
          this.pushStock({
            supervisor_id: actualizado.supervisor_id ?? SUPERVISOR_DEFAULT,
            producto: item.producto_nombre,
            tipo_movimiento: "entrega",
            cantidad: -item.cantidad,
            pedido_id: actualizado.id,
            notas: `Entrega de ${item.cantidad} cajas de ${item.producto_nombre} (Pedido ${actualizado.id.slice(-4).toUpperCase()})`,
          });
        }
      } else {
        this.pushStock({
          supervisor_id: actualizado.supervisor_id ?? SUPERVISOR_DEFAULT,
          producto: actualizado.producto,
          tipo_movimiento: "entrega",
          cantidad: -actualizado.cantidad,
          pedido_id: actualizado.id,
          notas: `Entrega del pedido ${actualizado.id.slice(-4).toUpperCase()}`,
        });
      }
      dataCache.invalidate("stock");
    }

    if (input.estado !== anterior.estado) {
      this.registrarHistorial(
        anterior.id,
        anterior.estado,
        input.estado,
        input.motivo ?? null,
        input.cambiado_por,
      );
    }
    dataCache.invalidate("pedidos");
    return actualizado;
  }

  async cerrarPedidoManual(input: CerrarPedidoManualInput): Promise<Pedido> {
    const idx = this.pedidos.findIndex((p) => p.id === input.pedido_id);
    if (idx === -1) throw new Error(`Pedido no encontrado: ${input.pedido_id}`);
    const pedido = this.pedidos[idx];
    const operarioId = input.cerrado_por || input.usuario_id;
    const user = this.profiles.find((p) => p.id === operarioId);
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      throw new Error("Solo los administradores o el dueño pueden cerrar cuentas manualmente.");
    }
    const saldo = saldoPendienteUsd(pedido);
    if (saldo <= 0) {
      throw new Error("El pedido ya se encuentra saldado completamente.");
    }
    const cfg = this.config();
    const umbral = cfg.umbralCierreManualUsd ?? 1.0;
    if (saldo > umbral) {
      throw new Error(
        `El saldo pendiente ($${saldo.toFixed(2)}) supera el umbral máximo de condonación ($${umbral.toFixed(2)}).`,
      );
    }
    const ts = nowIso();
    const motivo = input.motivo || "Cierre manual por saldo residual";
    const actualizado: Pedido = {
      ...pedido,
      saldo_condonado_usd: saldo,
      cerrado_por: operarioId,
      cerrado_at: ts,
      motivo_cierre: motivo,
      estado: "cerrado",
      deuda_estado: "pagado",
      version: pedido.version + 1,
      updated_at: ts,
    };
    this.pedidos[idx] = actualizado;
    this.registrarHistorial(pedido.id, pedido.estado, "cerrado", motivo, operarioId);
    dataCache.invalidate("pedidos");
    return actualizado;
  }

  async deletePedido(id: string): Promise<void> {
    const idx = this.pedidos.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Pedido no encontrado: ${id}`);
    const tieneCobros = this.cobros.some((c) => c.pedido_id === id && c.deleted_at === null);
    if (tieneCobros) {
      throw new Error("No puedes eliminar un pedido con pagos registrados. Elimina primero los cobros.");
    }
    const ts = nowIso();
    this.pedidos[idx] = {
      ...this.pedidos[idx],
      deleted_at: ts,
      version: this.pedidos[idx].version + 1,
      updated_at: ts,
    };
    dataCache.invalidate("pedidos");
  }

  async listHistorial(pedidoId?: string) {
    const todos = [...this.historial];
    return pedidoId ? todos.filter((h) => h.pedido_id === pedidoId) : todos;
  }

  async listCobros(pedidoId?: string) {
    const key = pedidoId ? `cobros:${pedidoId}` : "cobros";
    return dataCache.fetchOr(key, async () => {
      const vivos = this.cobros.filter((c) => c.deleted_at === null);
      return pedidoId ? vivos.filter((c) => c.pedido_id === pedidoId) : vivos;
    });
  }

  async createCobro(input: CobroInput): Promise<Cobro> {
    const ts = nowIso();
    const divisaCobro = input.moneda === "EUR" ? "EUR" : "USD";
    const tasa = input.tasa_bcv > 0 ? input.tasa_bcv : this.tasaActual(divisaCobro);
    const tasaUsdRef = this.tasaActual("USD");
    const quien = this.profiles.find((p) => p.id === input.registrado_por);
    const cobradorId =
      input.cobrador_id ?? (quien?.role === "cobrador" ? input.registrado_por : null);
    const supervisorId =
      input.supervisor_id ??
      (cobradorId || quien?.role !== "supervisor" ? null : input.registrado_por);
    const numeroRecibo =
      input.numero_recibo || `REC-${String(this.cobros.length + 1).padStart(5, "0")}`;
    const montoUsdCobro = cobroEnUsd(input.monto, input.moneda, tasa, tasaUsdRef);
    const pedIdx = this.pedidos.findIndex((p) => p.id === input.pedido_id);
    if (pedIdx !== -1) {
      const ped = this.pedidos[pedIdx];
      const saldoAntes = saldoPendienteUsd(ped);
      if (montoUsdCobro > saldoAntes) {
        const excedente = redondear2(montoUsdCobro - saldoAntes);
        const cliIdx = this.clientes.findIndex((c) => c.id === input.cliente_id);
        if (cliIdx !== -1) {
          this.clientes[cliIdx] = {
            ...this.clientes[cliIdx],
            saldo_a_favor_usd: redondear2((this.clientes[cliIdx].saldo_a_favor_usd ?? 0) + excedente),
          };
          dataCache.invalidate("clientes");
        }
      }
    }
    if (input.metodo_pago === "saldo_a_favor") {
      const cliIdx = this.clientes.findIndex((c) => c.id === input.cliente_id);
      if (cliIdx !== -1) {
        const saldoBilletera = this.clientes[cliIdx].saldo_a_favor_usd ?? 0;
        this.clientes[cliIdx] = {
          ...this.clientes[cliIdx],
          saldo_a_favor_usd: redondear2(Math.max(0, saldoBilletera - montoUsdCobro)),
        };
        dataCache.invalidate("clientes");
      }
    }

    const cobro: Cobro = {
      id: newId(),
      pedido_id: input.pedido_id,
      cliente_id: input.cliente_id,
      registrado_por: input.registrado_por,
      supervisor_id: supervisorId,
      cobrador_id: cobradorId,
      monto: input.monto,
      moneda: input.moneda,
      tasa_aplicada: tasa,
      monto_usd: montoUsdCobro,
      metodo_pago: input.metodo_pago,
      numero_recibo: numeroRecibo,
      numero_transaccion: input.numero_transaccion ?? null,
      banco_emisor: input.banco_emisor ?? null,
      fecha_cobro: input.fecha_cobro ?? ts,
      verificado: false,
      verificado_por: null,
      verificado_at: null,
      editado_por: null,
      editado_en: null,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.cobros.push(cobro);

    this.actualizarPedidos();
    this.recalcularDeudaPedido(input.pedido_id, ts, input.registrado_por);
    dataCache.invalidate("cobros");
    dataCache.invalidate("pedidos");
    return cobro;
  }

  /** Recalcula monto_pagado_usd, estado y deuda de un pedido desde sus cobros. */
  private recalcularDeudaPedido(
    pedidoId: string,
    ts: string,
    por: string,
    idxOverride?: number,
    cobrosMap?: Map<string, Cobro[]>,
  ): void {
    const idx =
      idxOverride !== undefined ? idxOverride : this.pedidos.findIndex((p) => p.id === pedidoId);
    if (idx === -1) return;
    const pedido = this.pedidos[idx];
    const pagado = this.montoPagado(pedido.id, undefined, cobrosMap);
    const condonado = pedido.saldo_condonado_usd ?? 0;
    const saldo = redondear2(Math.max(0, pedido.monto_total_usd - pagado - condonado));
    const vencido = new Date(pedido.fecha_vencimiento).getTime() < Date.now();
    let estado: EstadoPedido = pedido.estado;
    if (pedido.estado === "entregado" || pedido.estado === "cerrado") {
      estado = saldo <= 0 ? "cerrado" : "entregado";
    }
    const deuda: Pedido["deuda_estado"] =
      saldo <= 0 ? "pagado" : vencido ? "vencido" : pagado > 0 ? "pagando" : "pendiente";
    if (
      pedido.monto_pagado_usd === pagado &&
      pedido.deuda_estado === deuda &&
      pedido.estado === estado
    ) {
      return;
    }
    this.pedidos[idx] = {
      ...pedido,
      monto_pagado_usd: pagado,
      deuda_estado: deuda,
      estado,
      version: pedido.version + 1,
      updated_at: ts,
    };
    if (estado !== pedido.estado) {
      this.registrarHistorial(pedido.id, pedido.estado, estado, null, por);
    }
  }

  async updateCobro(id: string, input: CobroEditInput): Promise<Cobro> {
    const idx = this.cobros.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Cobro no encontrado: ${id}`);
    const ts = nowIso();
    const anterior = this.cobros[idx];
    const tasa = input.tasa_bcv > 0 ? input.tasa_bcv : anterior.tasa_aplicada;
    const actualizado: Cobro = {
      ...anterior,
      monto: input.monto,
      moneda: input.moneda,
      metodo_pago: input.metodo_pago,
      numero_transaccion: input.numero_transaccion ?? null,
      banco_emisor: input.banco_emisor ?? null,
      fecha_cobro: input.fecha_cobro ?? anterior.fecha_cobro,
      tasa_aplicada: tasa,
      monto_usd: cobroEnUsd(input.monto, input.moneda, tasa),
      // Editar un pago invalida su verificación: hay que volver a verificarlo.
      verificado: false,
      verificado_por: null,
      verificado_at: null,
      editado_por: input.editado_por,
      editado_en: ts,
      updated_at: ts,
    };
    this.cobros[idx] = actualizado;
    this.actualizarPedidos();
    this.recalcularDeudaPedido(actualizado.pedido_id, ts, input.editado_por);
    dataCache.invalidate("cobros");
    dataCache.invalidate("pedidos");
    return actualizado;
  }

  async verificarCobro(id: string, verificado: boolean, userId: string): Promise<Cobro> {
    const idx = this.cobros.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Cobro no encontrado: ${id}`);
    const ts = nowIso();
    this.cobros[idx] = {
      ...this.cobros[idx],
      verificado,
      verificado_por: verificado ? userId : null,
      verificado_at: verificado ? ts : null,
      updated_at: ts,
    };
    dataCache.invalidate("cobros");
    return this.cobros[idx];
  }

  async verificarCobrosLote(ids: string[], verificado: boolean, userId: string): Promise<number> {
    if (!ids || ids.length === 0) return 0;
    const idsSet = new Set(ids);
    const ts = nowIso();
    let actualizados = 0;

    for (let i = 0; i < this.cobros.length; i++) {
      const c = this.cobros[i];
      if (idsSet.has(c.id) && c.deleted_at === null) {
        this.cobros[i] = {
          ...c,
          verificado,
          verificado_por: verificado ? userId : null,
          verificado_at: verificado ? ts : null,
          updated_at: ts,
        };
        actualizados++;
      }
    }

    if (actualizados > 0) {
      dataCache.invalidate("cobros");
    }
    return actualizados;
  }

  async deleteCobro(id: string): Promise<void> {
    const idx = this.cobros.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Cobro no encontrado: ${id}`);
    const ts = nowIso();
    const cobro = this.cobros[idx];
    this.cobros[idx] = { ...cobro, deleted_at: ts, updated_at: ts };

    if (cobro.metodo_pago === "saldo_a_favor") {
      const cliIdx = this.clientes.findIndex((c) => c.id === cobro.cliente_id);
      if (cliIdx !== -1) {
        const saldoBilletera = this.clientes[cliIdx].saldo_a_favor_usd ?? 0;
        this.clientes[cliIdx] = {
          ...this.clientes[cliIdx],
          saldo_a_favor_usd: redondear2(saldoBilletera + cobro.monto_usd),
          version: this.clientes[cliIdx].version + 1,
          updated_at: ts,
        };
        dataCache.invalidate("clientes");
      }
    }

    this.actualizarPedidos();
    this.recalcularDeudaPedido(cobro.pedido_id, ts, cobro.registrado_por);
    dataCache.invalidate("cobros");
    dataCache.invalidate("pedidos");
  }

  async listDevoluciones(pedidoId?: string) {
    const todas = [...this.devoluciones];
    return pedidoId ? todas.filter((d) => d.pedido_id === pedidoId) : todas;
  }

  async createDevolucion(input: DevolucionInput): Promise<Devolucion> {
    const ts = nowIso();
    const devolucion: Devolucion = {
      id: newId(),
      pedido_id: input.pedido_id,
      cliente_id: input.cliente_id,
      registrado_por: input.registrado_por,
      cantidad: input.cantidad,
      motivo: input.motivo,
      ajusta_stock: input.ajusta_stock,
      ajusta_deuda: input.ajusta_deuda,
      monto_ajuste_usd: input.monto_ajuste_usd,
      fecha: ts,
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.devoluciones.push(devolucion);

    const idx = this.pedidos.findIndex((p) => p.id === input.pedido_id);
    if (idx !== -1) {
      const pedido = this.pedidos[idx];
      const totalUsd = input.ajusta_deuda
        ? redondear2(Math.max(0, pedido.monto_total_usd - input.monto_ajuste_usd))
        : pedido.monto_total_usd;
      const saldo = redondear2(Math.max(0, totalUsd - pedido.descuento_usd - pedido.monto_pagado_usd));
      const esTotal = input.cantidad >= pedido.cantidad;
      const estado: EstadoPedido = esTotal ? "cancelado" : pedido.estado;
      this.pedidos[idx] = {
        ...pedido,
        monto_total_usd: totalUsd,
        deuda_estado: saldo <= 0 ? "pagado" : pedido.deuda_estado,
        estado,
        version: pedido.version + 1,
        updated_at: ts,
      };
      if (estado !== pedido.estado) {
        this.registrarHistorial(
          pedido.id,
          pedido.estado,
          estado,
          esTotal ? "Devolución total" : "Devolución parcial",
          input.registrado_por,
        );
      }
    }

    if (input.ajusta_stock) {
      const pedido = this.pedidos.find((p) => p.id === input.pedido_id);
      this.pushStock({
        supervisor_id: pedido?.supervisor_id ?? SUPERVISOR_DEFAULT,
        tipo_movimiento: "devolucion",
        cantidad: input.cantidad,
        pedido_id: input.pedido_id,
        notas: "Devolución de mercadería",
      });
      dataCache.invalidate("stock");
    }

    dataCache.invalidate("pedidos");
    return devolucion;
  }

  async listVisitas() {
    return dataCache.fetchOr("visitas", async () => [...this.visitas]);
  }

  async createVisita(
    input: Omit<VisitaProgramada, "id" | "created_at" | "updated_at" | "version" | "deleted_at">,
  ): Promise<VisitaProgramada> {
    const ts = nowIso();
    const visita: VisitaProgramada = {
      ...input,
      id: newId(),
      version: 1,
      deleted_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.visitas.push(visita);
    dataCache.invalidate("visitas");
    return visita;
  }

  async listStock() {
    return dataCache.fetchOr("stock", async () => [...this.stock]);
  }

  async createStockMovimiento(input: StockMovimientoInput) {
    const res = this.pushStock(input);
    dataCache.invalidate("stock");
    return res;
  }

  async updateStockMovimiento(
    id: string,
    patch: Partial<Pick<StockVehiculo, "tipo_movimiento" | "cantidad" | "notas">>,
  ) {
    const idx = this.stock.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error(`Movimiento no encontrado: ${id}`);
    this.stock[idx] = {
      ...this.stock[idx],
      ...patch,
      version: this.stock[idx].version + 1,
      updated_at: nowIso(),
    };
    dataCache.invalidate("stock");
    return this.stock[idx];
  }

  async deleteStockMovimiento(id: string) {
    const idx = this.stock.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error(`Movimiento no encontrado: ${id}`);
    this.stock[idx] = {
      ...this.stock[idx],
      deleted_at: nowIso(),
      version: this.stock[idx].version + 1,
      updated_at: nowIso(),
    };
    dataCache.invalidate("stock");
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
    return dataCache.fetchOr(`tasa:actual:${divisa}`, async () => {
      const ordenadas = [...db.tasas_cambio]
        .filter((t) => (t.moneda_origen ?? "USD") === divisa)
        .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      return ordenadas[0] ?? null;
    });
  }

  async createTasa(input: {
    tasa: number;
    moneda_origen?: "USD" | "EUR";
    fuente?: "BCV" | "manual";
  }): Promise<TasaCambio> {
    const ahora = new Date().toISOString();
    const divisa = input.moneda_origen ?? "USD";
    const nueva: TasaCambio = {
      id: `tasa-${Date.now()}`,
      fecha: ahora.slice(0, 10),
      moneda_origen: divisa,
      moneda_destino: "VES",
      tasa: input.tasa,
      fuente: (input.fuente ?? "BCV") as "BCV" | "manual",
      created_at: ahora,
    };
    db.tasas_cambio.unshift(nueva);
    dataCache.clear();
    if (typeof window !== "undefined") {
      guardarTasaLocal(nueva.tasa, divisa);
      window.dispatchEvent(new CustomEvent("tasa:actualizada", { detail: nueva }));
    }
    return nueva;
  }

  async getConfig() {
    return dataCache.fetchOr("config", async () => [...db.configuracion]);
  }

  async updateConfigClave(
    clave: string,
    valor: number | string | boolean,
  ): Promise<Configuracion> {
    const ahora = new Date().toISOString();
    let row = db.configuracion.find((c) => c.clave === clave);
    if (row) {
      row.valor = valor;
      row.updated_at = ahora;
      row.updated_by = null;
    } else {
      const nueva: Configuracion = {
        id: `cfg-${Date.now()}`,
        clave,
        valor,
        descripcion: null,
        updated_by: null,
        created_at: ahora,
        updated_at: ahora,
      };
      db.configuracion.push(nueva);
      row = nueva;
    }
    dataCache.clear();
    return row;
  }

  async listCajasCuentas(): Promise<CashAccount[]> {
    return this.cajas.filter((c) => c.activo).map((c) => ({ ...c }));
  }

  async createCajaCuenta(input: CreateCashAccountInput): Promise<CashAccount> {
    const ts = nowIso();
    const rate = input.tasa_cambio && input.tasa_cambio > 0 ? input.tasa_cambio : 1;
    const initialAmount = input.saldo_inicial && input.saldo_inicial > 0 ? input.saldo_inicial : 0;
    const initialUsd = input.moneda === "USD" ? initialAmount : redondear2(initialAmount / rate);
    const initialVes = input.moneda === "VES" ? initialAmount : redondear2(initialAmount * rate);

    const nueva: CashAccount = {
      id: newId(),
      nombre: input.nombre.trim(),
      tipo: input.tipo,
      moneda: input.moneda,
      saldo_actual_usd: initialUsd,
      saldo_actual_ves: initialVes,
      activo: true,
      created_at: ts,
      updated_at: ts,
    };
    this.cajas.push(nueva);

    if (initialAmount > 0) {
      const aperturaMov: CashFlowMovement = {
        id: newId(),
        caja_cuenta_id: nueva.id,
        tipo: "ingreso",
        categoria: "saldo_inicial",
        monto: initialAmount,
        moneda: input.moneda,
        monto_usd: initialUsd,
        tasa_aplicada: rate,
        referencia: "APERTURA-CUENTA",
        estado: "aprobado",
        registrado_por: input.registrado_por,
        aprobado_por: input.registrado_por,
        fecha: ts,
        notas: `Saldo inicial apertura de cuenta ${nueva.nombre}`,
        created_at: ts,
        updated_at: ts,
      };
      this.flujoCaja.unshift(aperturaMov);
    }

    return { ...nueva };
  }

  async updateCajaCuenta(
    id: string,
    patch: UpdateCashAccountInput,
  ): Promise<CashAccount> {
    const idx = this.cajas.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error("Cuenta no encontrada");
    const target = this.cajas[idx];
    const ts = nowIso();
    const rate = patch.tasa_cambio && patch.tasa_cambio > 0 ? patch.tasa_cambio : 40;

    let newUsd = target.saldo_actual_usd;
    let newVes = target.saldo_actual_ves;

    if (patch.saldo_ajustado !== undefined) {
      const oldAmount = target.moneda === "USD" ? target.saldo_actual_usd : target.saldo_actual_ves;
      const newAmount = patch.saldo_ajustado;
      const diff = redondear2(newAmount - oldAmount);

      if (diff !== 0) {
        newUsd = target.moneda === "USD" ? newAmount : redondear2(newAmount / rate);
        newVes = target.moneda === "VES" ? newAmount : redondear2(newAmount * rate);

        const diffUsd = target.moneda === "USD" ? Math.abs(diff) : redondear2(Math.abs(diff) / rate);

        const ajusteMov: CashFlowMovement = {
          id: newId(),
          caja_cuenta_id: target.id,
          caja_destino_id: null,
          tipo: diff > 0 ? "ingreso" : "egreso",
          categoria: "ajuste_saldo",
          monto: Math.abs(diff),
          moneda: target.moneda,
          monto_usd: diffUsd,
          tasa_aplicada: rate,
          referencia: "REAJUSTE-SALDO",
          comprobante_url: null,
          estado: "aprobado",
          registrado_por: patch.registrado_por ?? "sistema",
          aprobado_por: patch.registrado_por ?? "sistema",
          fecha: ts,
          notas: patch.motivo_reajuste
            ? `Reajuste de saldo: ${patch.motivo_reajuste}`
            : `Reajuste manual de saldo en ${target.nombre}`,
          created_at: ts,
          updated_at: ts,
        };
        this.flujoCaja.unshift(ajusteMov);
      }
    }

    const updated: CashAccount = {
      ...target,
      ...(patch.nombre !== undefined ? { nombre: patch.nombre.trim() } : {}),
      ...(patch.activo !== undefined ? { activo: patch.activo } : {}),
      saldo_actual_usd: newUsd,
      saldo_actual_ves: newVes,
      updated_at: ts,
    };
    this.cajas[idx] = updated;
    return { ...updated };
  }

  async listCategoriasFlujo(): Promise<CashCategory[]> {
    return this.categoriasFlujo.map((c) => ({ ...c }));
  }

  async createCategoriaFlujo(input: CreateCategoryInput): Promise<CashCategory> {
    const ts = nowIso();
    const idSlug = input.nombre.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_");
    const id = this.categoriasFlujo.some((c) => c.id === idSlug) ? `${idSlug}_${newId().slice(0, 4)}` : idSlug;

    const nueva: CashCategory = {
      id,
      nombre: input.nombre.trim(),
      tipo: input.tipo,
      es_sistema: false,
      activo: true,
      icono: input.icono ?? "tag",
      created_at: ts,
    };
    this.categoriasFlujo.push(nueva);
    return { ...nueva };
  }

  async updateCategoriaFlujo(
    id: string,
    patch: Partial<Pick<CashCategory, "nombre" | "activo">>,
  ): Promise<CashCategory> {
    const idx = this.categoriasFlujo.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error("Categoría no encontrada");
    const updated: CashCategory = {
      ...this.categoriasFlujo[idx],
      ...patch,
    };
    this.categoriasFlujo[idx] = updated;
    return { ...updated };
  }

  async listProveedores(): Promise<Supplier[]> {
    return this.proveedores.map((p) => ({ ...p }));
  }

  async createProveedor(input: CreateSupplierInput): Promise<Supplier> {
    const ts = nowIso();
    const nuevo: Supplier = {
      id: newId(),
      nombre: input.nombre.trim(),
      rif: input.rif ? input.rif.trim().toUpperCase() : null,
      telefono: input.telefono ? input.telefono.trim() : null,
      contacto: input.contacto ? input.contacto.trim() : null,
      activo: true,
      created_at: ts,
      updated_at: ts,
    };
    this.proveedores.push(nuevo);
    return { ...nuevo };
  }

  async listCuentasPorPagar(): Promise<AccountPayable[]> {
    return this.cuentasPorPagar.map((cxp) => {
      const payments = this.pagosProveedores.filter((p) => p.cuenta_por_pagar_id === cxp.id);
      const totalPaidUsd = roundCurrency(payments.reduce((acc, p) => acc + p.monto_usd, 0));
      const pendingUsd = roundCurrency(Math.max(0, cxp.monto_total_usd - totalPaidUsd));
      let estado = cxp.estado;
      if (pendingUsd <= 0.01) {
        estado = "pagado";
      } else if (totalPaidUsd > 0) {
        estado = "pagando";
      } else {
        const today = nowIso().slice(0, 10);
        if (cxp.fecha_vencimiento && cxp.fecha_vencimiento < today) {
          estado = "vencido";
        }
      }
      return {
        ...cxp,
        monto_pagado_usd: totalPaidUsd,
        saldo_pendiente_usd: pendingUsd,
        estado,
      };
    });
  }

  async createCuentaPorPagar(input: CreatePayableInput): Promise<AccountPayable> {
    const ts = nowIso();
    const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
    const montoTotalUsd = input.moneda === "USD" ? input.monto_total : redondear2(input.monto_total / rate);
    const isContado = input.condicion_pago === "contado";
    const estado = isContado ? "pagado" : "pendiente";
    const montoPagadoUsd = isContado ? montoTotalUsd : 0;
    const saldoPendienteUsd = isContado ? 0 : montoTotalUsd;

    const nueva: AccountPayable = {
      id: newId(),
      proveedor_id: input.proveedor_id,
      numero_factura: input.numero_factura?.trim() ?? null,
      concepto: input.concepto.trim(),
      monto_total: input.monto_total,
      moneda: input.moneda,
      monto_total_usd: montoTotalUsd,
      monto_pagado_usd: montoPagadoUsd,
      saldo_pendiente_usd: saldoPendienteUsd,
      tasa_aplicada: input.tasa_aplicada,
      fecha_emision: input.fecha_emision ?? ts,
      fecha_vencimiento: input.fecha_vencimiento,
      estado,
      registrado_por: input.registrado_por,
      notas: input.notas?.trim() ?? null,
      created_at: ts,
      updated_at: ts,
    };
    this.cuentasPorPagar.push(nueva);

    if (isContado && input.caja_cuenta_id) {
      const movId = newId();
      const mov: CashFlowMovement = {
        id: movId,
        caja_cuenta_id: input.caja_cuenta_id,
        tipo: "egreso",
        categoria: "pago_proveedor",
        monto: input.monto_total,
        moneda: input.moneda,
        monto_usd: montoTotalUsd,
        tasa_aplicada: rate,
        referencia: input.numero_factura ? `FAC: ${input.numero_factura}` : "PAGO-CONTADO",
        estado: "aprobado",
        registrado_por: input.registrado_por,
        aprobado_por: input.registrado_por,
        proveedor_id: input.proveedor_id,
        cuenta_por_pagar_id: nueva.id,
        fecha: ts,
        notas: input.notas ?? `Pago al contado factura: ${input.concepto}`,
        created_at: ts,
        updated_at: ts,
      };
      this.flujoCaja.unshift(mov);

      const acc = this.cajas.find((c) => c.id === input.caja_cuenta_id);
      if (acc) {
        acc.saldo_actual_usd = redondear2(acc.saldo_actual_usd - montoTotalUsd);
        const montoVes = input.moneda === "VES" ? input.monto_total : redondear2(montoTotalUsd * rate);
        acc.saldo_actual_ves = redondear2(acc.saldo_actual_ves - montoVes);
      }

      const pago: SupplierPayment = {
        id: newId(),
        cuenta_por_pagar_id: nueva.id,
        caja_cuenta_id: input.caja_cuenta_id,
        movimiento_flujo_id: movId,
        monto: input.monto_total,
        moneda: input.moneda,
        monto_usd: montoTotalUsd,
        tasa_aplicada: rate,
        fecha: ts,
        referencia: input.numero_factura ?? "PAGO-CONTADO",
        registrado_por: input.registrado_por,
        notas: "Pago al contado al registrar factura",
        created_at: ts,
      };
      this.pagosProveedores.push(pago);
    }

    return { ...nueva };
  }

  async listPagosProveedores(cuentaPorPagarId?: string): Promise<SupplierPayment[]> {
    let list = this.pagosProveedores;
    if (cuentaPorPagarId) {
      list = list.filter((p) => p.cuenta_por_pagar_id === cuentaPorPagarId);
    }
    return list.map((p) => ({ ...p }));
  }

  async registrarAbonoProveedor(input: PaySupplierInput): Promise<SupplierPayment> {
    const cxpIdx = this.cuentasPorPagar.findIndex((c) => c.id === input.cuenta_por_pagar_id);
    if (cxpIdx === -1) throw new Error("Cuenta por pagar no encontrada");
    const cxp = this.cuentasPorPagar[cxpIdx];
    const ts = nowIso();
    const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
    const montoUsd = input.moneda === "USD" ? input.monto : redondear2(input.monto / rate);

    // 1. Create cash outflow movement
    const mov: CashFlowMovement = {
      id: newId(),
      caja_cuenta_id: input.caja_cuenta_id,
      tipo: "egreso",
      categoria: "pago_proveedor",
      monto: input.monto,
      moneda: input.moneda,
      monto_usd: montoUsd,
      tasa_aplicada: input.tasa_aplicada,
      referencia: input.referencia ?? cxp.numero_factura ?? "ABONO-PROV",
      estado: "aprobado",
      registrado_por: input.registrado_por,
      aprobado_por: input.registrado_por,
      proveedor_id: cxp.proveedor_id,
      cuenta_por_pagar_id: cxp.id,
      fecha: ts,
      notas: input.notas ?? `Abono a factura ${cxp.numero_factura ?? cxp.concepto}`,
      created_at: ts,
      updated_at: ts,
    };
    this.flujoCaja.unshift(mov);

    // 2. Create supplier payment record
    const pago: SupplierPayment = {
      id: newId(),
      cuenta_por_pagar_id: cxp.id,
      caja_cuenta_id: input.caja_cuenta_id,
      movimiento_flujo_id: mov.id,
      monto: input.monto,
      moneda: input.moneda,
      monto_usd: montoUsd,
      tasa_aplicada: input.tasa_aplicada,
      referencia: input.referencia ?? null,
      fecha: ts,
      registrado_por: input.registrado_por,
      notas: input.notas ?? null,
      created_at: ts,
    };
    this.pagosProveedores.push(pago);

    // 3. Recalculate payable
    const relatedPayments = this.pagosProveedores.filter((p) => p.cuenta_por_pagar_id === cxp.id);
    const totalPaidUsd = roundCurrency(relatedPayments.reduce((acc, p) => acc + p.monto_usd, 0));
    const pendingUsd = roundCurrency(Math.max(0, cxp.monto_total_usd - totalPaidUsd));
    this.cuentasPorPagar[cxpIdx] = {
      ...cxp,
      monto_pagado_usd: totalPaidUsd,
      saldo_pendiente_usd: pendingUsd,
      estado: pendingUsd <= 0.01 ? "pagado" : "pagando",
      updated_at: ts,
    };

    return { ...pago };
  }

  async registrarReembolsoCliente(input: RefundCustomerInput): Promise<CashFlowMovement> {
    const ts = nowIso();
    const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
    const montoUsd = input.moneda === "USD" ? input.monto : redondear2(input.monto / rate);

    const mov: CashFlowMovement = {
      id: newId(),
      caja_cuenta_id: input.caja_cuenta_id,
      tipo: "egreso",
      categoria: "reembolso_cliente",
      monto: input.monto,
      moneda: input.moneda,
      monto_usd: montoUsd,
      tasa_aplicada: input.tasa_aplicada,
      referencia: input.referencia ?? "REEMBOLSO-CLIENTE",
      estado: "aprobado",
      registrado_por: input.registrado_por,
      aprobado_por: input.registrado_por,
      pedido_id: input.pedido_id ?? null,
      fecha: ts,
      notas: input.motivo,
      created_at: ts,
      updated_at: ts,
    };
    this.flujoCaja.unshift(mov);
    return { ...mov };
  }


  async registrarReembolsoGasto(input: RefundExpenseInput): Promise<CashFlowMovement> {
    const ts = nowIso();
    const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
    const montoUsd = input.moneda === "USD" ? input.monto : redondear2(input.monto / rate);

    const mov: CashFlowMovement = {
      id: newId(),
      caja_cuenta_id: input.caja_cuenta_id,
      tipo: "ingreso",
      categoria: "reembolso_gasto",
      monto: input.monto,
      moneda: input.moneda,
      monto_usd: montoUsd,
      tasa_aplicada: input.tasa_aplicada,
      referencia: input.referencia ?? "REINTEGRO-GASTO",
      estado: "aprobado",
      registrado_por: input.registrado_por,
      aprobado_por: input.registrado_por,
      gasto_reembolsado_id: input.gasto_original_id ?? null,
      fecha: ts,
      notas: input.motivo,
      created_at: ts,
      updated_at: ts,
    };
    this.flujoCaja.unshift(mov);
    return { ...mov };
  }


  async listFlujoCajaMovimientos(cajaId?: string): Promise<CashFlowMovement[]> {
    let list = this.flujoCaja;
    if (cajaId) {
      list = list.filter((m) => m.caja_cuenta_id === cajaId || m.caja_destino_id === cajaId);
    }
    return list.map((m) => ({ ...m })).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  }

  async createFlujoCajaMovimiento(input: CashMovementInput): Promise<CashFlowMovement> {
    const ts = nowIso();
    const nuevo: CashFlowMovement = {
      id: newId(),
      caja_cuenta_id: input.caja_cuenta_id,
      caja_destino_id: input.caja_destino_id ?? null,
      tipo: input.tipo,
      categoria: input.categoria,
      monto: input.monto,
      moneda: input.moneda,
      monto_usd: input.monto_usd,
      tasa_aplicada: input.tasa_aplicada,
      referencia: input.referencia ?? null,
      comprobante_url: input.comprobante_url ?? null,
      estado: input.estado ?? "pendiente_aprobacion",
      registrado_por: input.registrado_por,
      aprobado_por: input.estado === "aprobado" ? input.registrado_por : null,
      fecha: input.fecha ?? ts,
      notas: input.notas ?? null,
      created_at: ts,
      updated_at: ts,
    };
    this.flujoCaja.unshift(nuevo);
    return { ...nuevo };
  }

  async updateFlujoCajaEstado(
    id: string,
    estado: CashFlowMovement["estado"],
    aprobadoPor: string,
  ): Promise<CashFlowMovement> {
    const idx = this.flujoCaja.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error("Movimiento no encontrado");
    const updated: CashFlowMovement = {
      ...this.flujoCaja[idx],
      estado,
      aprobado_por: aprobadoPor,
      updated_at: nowIso(),
    };
    this.flujoCaja[idx] = updated;
    return { ...updated };
  }

  async transferirEntreCajas(input: TransferCashInput): Promise<CashFlowMovement> {
    const ts = nowIso();
    const rate = input.tasa_aplicada > 0 ? input.tasa_aplicada : 1;
    const montoUsd = input.moneda === "USD" ? input.monto : redondear2(input.monto / rate);

    const mov: CashFlowMovement = {
      id: newId(),
      caja_cuenta_id: input.caja_origen_id,
      caja_destino_id: input.caja_destino_id,
      tipo: "transferencia",
      categoria: "ajuste",
      monto: input.monto,
      moneda: input.moneda,
      monto_usd: montoUsd,
      tasa_aplicada: input.tasa_aplicada,
      referencia: input.referencia ?? null,
      comprobante_url: null,
      estado: "aprobado",
      registrado_por: input.registrado_por,
      aprobado_por: input.registrado_por,
      fecha: ts,
      notas: input.notas ?? null,
      created_at: ts,
      updated_at: ts,
    };
    this.flujoCaja.unshift(mov);
    return { ...mov };
  }

  // ==========================================
  // Hybrid Payroll & Advances (ADR-43, UJ-08)
  // ==========================================

  async listPayrollPeriods(): Promise<PayrollPeriod[]> {
    return this.payrollPeriodos
      .map((p) => ({ ...p }))
      .sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
  }

  async getPayrollPeriod(id: string): Promise<PayrollPeriod | null> {
    const period = this.payrollPeriodos.find((p) => p.id === id);
    return period ? { ...period } : null;
  }

  async createPayrollPeriod(input: CreatePayrollPeriodInput): Promise<PayrollPeriod> {
    const periodId = generateUuid();
    const ts = new Date().toISOString();
    const codigo = generatePayrollPeriodCode(input.tipo_periodo, input.fecha_fin);

    const tasaObj = await this.getTasaActual();
    const exchangeRate = tasaObj?.tasa || 40.0;

    const newDetails: PayrollDetail[] = [];

    // Evaluate active staff across roles
    for (const prof of this.profiles) {
      const config = prof.compensation;
      if (!config) continue;

      const salesComm = calculateSalesCommission(
        this.pedidos,
        prof.id,
        config,
        input.fecha_inicio,
        input.fecha_fin
      );

      const collComm = calculateCollectionsCommission(this.cobros, prof.id, config, {
        startDate: input.fecha_inicio,
        endDate: input.fecha_fin,
      });

      const approvedAdvances = this.payrollAdelantos.filter(
        (a) => a.colaborador_id === prof.id && a.estado === "aprobado"
      );
      const totalAdvanceDebt = approvedAdvances.reduce(
        (sum, a) => sum + (a.saldo_restante_usd ?? a.monto_usd),
        0
      );

      const settlement = calculateStaffSettlement({
        profile: prof,
        config,
        salesCommissionUsd: salesComm,
        collectionsCommissionUsd: collComm,
        pendingAdvancesUsd: totalAdvanceDebt,
        exchangeRate,
        targetCurrency: "USD",
      });

      const detail: PayrollDetail = {
        id: generateUuid(),
        nomina_periodo_id: periodId,
        colaborador_id: prof.id,
        rol: prof.role,
        salario_base_usd: settlement.baseSalaryUsd,
        comisiones_ventas_usd: settlement.salesCommissionUsd,
        comisiones_cobranza_usd: settlement.collectionsCommissionUsd,
        bonos_usd: settlement.bonosUsd,
        adelantos_usd: settlement.appliedAdvancesUsd,
        deducciones_usd: settlement.deduccionesUsd,
        neto_pagar_usd: settlement.netPayUsd,
        moneda_pago: "USD",
        tasa_pago: exchangeRate,
        estado: "pendiente",
        caja_origen_id: null,
        flujo_caja_movimiento_id: null,
        created_at: ts,
        updated_at: ts,
      };

      newDetails.push(detail);
    }

    const totals = calculatePayrollPeriodTotals(newDetails);

    const newPeriod: PayrollPeriod = {
      id: periodId,
      codigo,
      fecha_inicio: input.fecha_inicio,
      fecha_fin: input.fecha_fin,
      tipo_periodo: input.tipo_periodo,
      estado: "borrador",
      total_base_usd: totals.total_base_usd,
      total_comisiones_usd: totals.total_comisiones_usd,
      total_adelantos_usd: totals.total_adelantos_usd,
      total_pagar_usd: totals.total_pagar_usd,
      creada_por: input.creada_por,
      aprobada_por: null,
      pagada_en: null,
      notas: input.notas ?? null,
      created_at: ts,
      updated_at: ts,
      version: 1,
    };

    this.payrollPeriodos.unshift(newPeriod);
    this.payrollDetalles.push(...newDetails);

    return { ...newPeriod };
  }

  async updatePayrollPeriod(id: string, patch: Partial<PayrollPeriod>): Promise<PayrollPeriod> {
    const idx = this.payrollPeriodos.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Período de nómina ${id} no encontrado`);

    const ts = new Date().toISOString();
    const updated = {
      ...this.payrollPeriodos[idx],
      ...patch,
      updated_at: ts,
      version: this.payrollPeriodos[idx].version + 1,
    };
    this.payrollPeriodos[idx] = updated;
    return { ...updated };
  }

  async listPayrollDetails(periodId?: string): Promise<PayrollDetail[]> {
    let list = this.payrollDetalles;
    if (periodId) {
      list = list.filter((d) => d.nomina_periodo_id === periodId);
    }
    return list.map((d) => ({ ...d }));
  }

  async updatePayrollDetail(id: string, patch: Partial<PayrollDetail>): Promise<PayrollDetail> {
    const idx = this.payrollDetalles.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error(`Detalle de nómina ${id} no encontrado`);

    const current = this.payrollDetalles[idx];
    const ts = new Date().toISOString();

    const merged = { ...current, ...patch, updated_at: ts };

    // Recalculate net pay
    const gross =
      merged.salario_base_usd +
      merged.comisiones_ventas_usd +
      merged.comisiones_cobranza_usd +
      merged.bonos_usd;
    const deductions = merged.adelantos_usd + merged.deducciones_usd;
    merged.neto_pagar_usd = Math.max(0, roundCurrency(gross - deductions));

    if (merged.moneda_pago === "VES" && merged.tasa_pago > 0) {
      merged.neto_pagar_ves = roundCurrency(merged.neto_pagar_usd * merged.tasa_pago);
    }

    this.payrollDetalles[idx] = merged;

    // Recalculate period totals
    const periodDetails = this.payrollDetalles.filter(
      (d) => d.nomina_periodo_id === merged.nomina_periodo_id
    );
    const totals = calculatePayrollPeriodTotals(periodDetails);

    const pIdx = this.payrollPeriodos.findIndex((p) => p.id === merged.nomina_periodo_id);
    if (pIdx !== -1) {
      this.payrollPeriodos[pIdx] = {
        ...this.payrollPeriodos[pIdx],
        ...totals,
        updated_at: ts,
      };
    }

    return { ...merged };
  }

  async listPayrollAdvances(collaboratorId?: string): Promise<PayrollAdvance[]> {
    let list = this.payrollAdelantos;
    if (collaboratorId) {
      list = list.filter((a) => a.colaborador_id === collaboratorId);
    }
    return list.map((a) => ({ ...a })).sort((a, b) => b.fecha_solicitud.localeCompare(a.fecha_solicitud));
  }

  async createPayrollAdvance(input: CreatePayrollAdvanceInput): Promise<PayrollAdvance> {
    const ts = new Date().toISOString();
    const newAdvance: PayrollAdvance = {
      id: generateUuid(),
      colaborador_id: input.colaborador_id,
      monto_usd: roundCurrency(input.monto_usd),
      fecha_solicitud: input.fecha_solicitud || toDateOnly(ts),
      motivo: input.motivo,
      estado: input.aprobado_por ? "aprobado" : "pendiente",
      aprobado_por: input.aprobado_por || null,
      caja_origen_id: input.caja_origen_id || null,
      nomina_periodo_id: null,
      saldo_restante_usd: 0,
      created_at: ts,
      updated_at: ts,
    };

    this.payrollAdelantos.unshift(newAdvance);
    return { ...newAdvance };
  }

  async updatePayrollAdvance(id: string, patch: Partial<PayrollAdvance>): Promise<PayrollAdvance> {
    const idx = this.payrollAdelantos.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error(`Adelanto ${id} no encontrado`);

    const ts = new Date().toISOString();
    const updated = { ...this.payrollAdelantos[idx], ...patch, updated_at: ts };
    this.payrollAdelantos[idx] = updated;
    return { ...updated };
  }

  async disbursePayroll(input: DisbursePayrollInput): Promise<{
    period: PayrollPeriod;
    movements: CashFlowMovement[];
  }> {
    const pIdx = this.payrollPeriodos.findIndex((p) => p.id === input.periodId);
    if (pIdx === -1) throw new Error(`Período ${input.periodId} no encontrado`);

    const caja = this.cajas.find((c) => c.id === input.cajaOrigenId);
    if (!caja) throw new Error(`Caja pagadora ${input.cajaOrigenId} no encontrada`);

    const ts = new Date().toISOString();
    const period = this.payrollPeriodos[pIdx];
    const details = this.payrollDetalles.filter((d) => d.nomina_periodo_id === input.periodId);

    const generatedMovements: CashFlowMovement[] = [];

    let totalDisbursedUsd = 0;
    let totalDisbursedVes = 0;

    for (const d of details) {
      if (d.neto_pagar_usd <= 0) {
        d.estado = "pagado";
        d.updated_at = ts;
        continue;
      }

      const prof = this.profiles.find((p) => p.id === d.colaborador_id);
      const name = prof ? prof.name : "Personal";

      const montoMoneda =
        input.moneda === "VES" ? roundCurrency(d.neto_pagar_usd * input.tasa) : d.neto_pagar_usd;

      const movId = generateUuid();
      const mov: CashFlowMovement = {
        id: movId,
        caja_cuenta_id: input.cajaOrigenId,
        caja_destino_id: null,
        tipo: "egreso",
        categoria: "nomina",
        monto: montoMoneda,
        moneda: input.moneda,
        monto_usd: d.neto_pagar_usd,
        tasa_aplicada: input.tasa,
        referencia: `NOM-${period.codigo}-${name.replace(/\s+/g, "")}`,
        comprobante_url: null,
        estado: "aprobado",
        registrado_por: input.operadorId,
        aprobado_por: input.operadorId,
        fecha: ts,
        notas: `Pago de nómina período ${period.codigo} para ${name}`,
        created_at: ts,
        updated_at: ts,
      };

      this.flujoCaja.unshift(mov);
      generatedMovements.push(mov);

      d.estado = "pagado";
      d.caja_origen_id = input.cajaOrigenId;
      d.moneda_pago = input.moneda;
      d.tasa_pago = input.tasa;
      d.flujo_caja_movimiento_id = movId;
      if (input.moneda === "VES") {
        d.neto_pagar_ves = montoMoneda;
      }
      d.updated_at = ts;

      totalDisbursedUsd = roundCurrency(totalDisbursedUsd + d.neto_pagar_usd);
      if (input.moneda === "VES") {
        totalDisbursedVes = roundCurrency(totalDisbursedVes + montoMoneda);
      }
    }

    // Deduct balance from cash account
    if (input.moneda === "VES") {
      caja.saldo_actual_ves = roundCurrency(caja.saldo_actual_ves - totalDisbursedVes);
      if (caja.moneda === "USD" || caja.tipo === "efectivo_usd") {
        caja.saldo_actual_usd = roundCurrency(caja.saldo_actual_usd - totalDisbursedUsd);
      }
    } else {
      caja.saldo_actual_usd = roundCurrency(caja.saldo_actual_usd - totalDisbursedUsd);
    }
    caja.updated_at = ts;

    // Mark advances as discounted
    for (const d of details) {
      if (d.adelantos_usd > 0) {
        const advs = this.payrollAdelantos.filter(
          (a) => a.colaborador_id === d.colaborador_id && a.estado === "aprobado"
        );
        let remainingToDiscount = d.adelantos_usd;
        for (const adv of advs) {
          const debt = adv.saldo_restante_usd ?? adv.monto_usd;
          if (remainingToDiscount >= debt) {
            adv.estado = "descontado";
            adv.nomina_periodo_id = period.id;
            adv.saldo_restante_usd = 0;
            adv.updated_at = ts;
            remainingToDiscount = roundCurrency(remainingToDiscount - debt);
          } else {
            adv.saldo_restante_usd = roundCurrency(debt - remainingToDiscount);
            adv.updated_at = ts;
            remainingToDiscount = 0;
          }
          if (remainingToDiscount <= 0) break;
        }
      }
    }

    // Update period status
    period.estado = "pagada";
    period.pagada_en = ts;
    period.updated_at = ts;
    period.version += 1;

    return { period: { ...period }, movements: generatedMovements };
  }

  async updateProfileCompensation(
    profileId: string,
    config: ProfileCompensationConfig
  ): Promise<Profile> {
    const prof = this.profiles.find((p) => p.id === profileId);
    if (!prof) throw new Error(`Perfil ${profileId} no encontrado`);

    prof.compensation = { ...config };
    prof.updated_at = new Date().toISOString();
    return { ...prof };
  }

  async sincronizar(): Promise<SyncResult> {
    dataCache.clear();
    return { sincronizados: 0, conflictos: 0 };
  }
}
