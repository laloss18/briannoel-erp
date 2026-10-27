import * as db from "@/data/mocks";
import type { AppConfig } from "@/lib/config";
import { construirConfig } from "@/lib/config";
import { soloFecha, sumarDias } from "@/lib/kpis";
import { dataCache } from "./cache";
import type {
  Cliente,
  Cobro,
  Devolucion,
  Estado,
  EstadoPedido,
  Configuracion,
  TasaCambio,
  CedulaTipo,
  Municipio,
  Pedido,
  PedidoHistorial,
  Profile,
  Role,
  StockVehiculo,
  TipoVenta,
  VisitaProgramada,
  Zona,
} from "@/types";
import { PRODUCTO, calcularTotalesPedido, cobroEnUsd, redondear2, saldoPendienteUsd } from "@/types";
import type {
  ClienteInput,
  CambioEstadoPedidoInput,
  CobroEditInput,
  CobroInput,
  CreateUsuarioInput,
  DataProvider,
  DevolucionInput,
  PedidoInput,
  StockMovimientoInput,
  SyncResult,
} from "./provider";

const nowIso = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

const DIAS_CREDITO_DEFAULT = 15;
const PRODUCTOR_DEFAULT = db.profiles[4].id;
const SUPERVISOR_DEFAULT = db.profiles[2].id;

export class MockDataProvider implements DataProvider {
  private clientes: Cliente[] = [...db.clientes];
  private pedidos: Pedido[] = [...db.pedidos];
  private cobros: Cobro[] = [...db.cobros];
  private visitas: VisitaProgramada[] = [...db.visitas_programadas];
  private devoluciones: Devolucion[] = [...db.devoluciones];
  private historial: PedidoHistorial[] = [...db.pedidos_historial];
  private stock: StockVehiculo[] = [...db.stock_vehiculo];
  private profiles: Profile[] = [...db.profiles];
  private zonas: Zona[] = [...db.zonas];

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

  private montoPagado(pedidoId: string, hasta?: string): number {
    return redondear2(
      this.cobros
        .filter(
          (c) =>
            c.pedido_id === pedidoId &&
            c.deleted_at === null &&
            (!hasta || soloFecha(c.fecha_cobro) <= hasta),
        )
        .reduce((sum, c) => sum + c.monto_usd, 0),
    );
  }

  private convertirContadoVencido(pedido: Pedido, ts: string): void {
    const original = pedido.tipo_venta_original ?? pedido.tipo_venta;
    if (original !== "contado" || pedido.convertido_a_credito_at) return;
    if (!pedido.fecha_entrega) return;
    const cfg = this.config();
    const ventana = sumarDias(pedido.fecha_entrega, cfg.ventanaContadoDias);
    if (soloFecha(ts) <= ventana) return;
    const base = redondear2(
      Math.max(0, pedido.monto_total_usd - (pedido.recargo_mora_usd ?? 0)),
    );
    if (this.montoPagado(pedido.id, ventana) + 0.005 >= base) return;

    const idx = this.pedidos.findIndex((p) => p.id === pedido.id);
    if (idx === -1) return;
    const actual = this.pedidos[idx];
    const vencimiento = sumarDias(pedido.fecha_entrega, cfg.plazoCreditoDefault);
    const nuevoPrecio = this.precioUsd("credito");
    const nuevosTotales = calcularTotalesPedido({
      precioUnitario: nuevoPrecio,
      cantidad: actual.cantidad,
      descuento: actual.descuento_usd,
      ivaPct: actual.iva_pct,
      recargoMora: actual.recargo_mora_usd,
    });

    this.pedidos[idx] = {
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
  private aplicarRecargoMora(pedido: Pedido, ts: string): void {
    if (!pedido.fecha_entrega) return;
    if (pedido.recargo_mora_usd > 0) return;
    const cfg = this.config();
    const moraDesde = sumarDias(pedido.fecha_vencimiento, cfg.diasMora);
    if (soloFecha(ts) <= moraDesde) return;
    const base = redondear2(Math.max(0, pedido.monto_total_usd));
    if (base <= 0) return;
    if (this.montoPagado(pedido.id, moraDesde) + 0.005 >= base) return;

    const idx = this.pedidos.findIndex((p) => p.id === pedido.id);
    if (idx === -1) return;
    const actual = this.pedidos[idx];
    const recargo = redondear2((base * cfg.recargoMoraPct) / 100);
    this.pedidos[idx] = {
      ...actual,
      recargo_mora_usd: recargo,
      monto_total_usd: redondear2(base + recargo),
      version: actual.version + 1,
      updated_at: ts,
    };
  }

  private actualizarPedidos(): void {
    const ts = nowIso();
    for (const pedido of [...this.pedidos]) {
      if (pedido.deleted_at !== null) continue;
      if (
        pedido.estado !== "entregado" &&
        pedido.estado !== "pagado_parcial" &&
        pedido.estado !== "pagado_total"
      ) {
        continue;
      }
      this.convertirContadoVencido(pedido, ts);
    }
    for (const pedido of [...this.pedidos]) {
      if (pedido.deleted_at !== null) continue;
      if (
        pedido.estado !== "entregado" &&
        pedido.estado !== "pagado_parcial" &&
        pedido.estado !== "pagado_total"
      ) {
        continue;
      }
      this.aplicarRecargoMora(pedido, ts);
      this.recalcularDeudaPedido(pedido.id, ts, pedido.promotor_id);
    }
  }

  private tasaActual(): number {
    const ordenadas = [...db.tasas_cambio].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    return ordenadas[0]?.tasa ?? 1;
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
      producto: PRODUCTO,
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

    const precioUnitario = input.precio_unitario_usd ?? this.precioUsd(input.tipo_venta);
    const ivaPct = input.iva_pct ?? cfg.ivaPct;
    const descuento = input.descuento_usd ?? 0;
    const recargoMora = input.recargo_mora_usd ?? 0;
    const totales = calcularTotalesPedido({
      precioUnitario,
      cantidad: input.cantidad,
      descuento,
      ivaPct,
      recargoMora,
    });

    const pedido: Pedido = {
      id: newId(),
      cliente_id: input.cliente_id,
      producto: PRODUCTO,
      cantidad: input.cantidad,
      tipo_venta: input.tipo_venta,
      tipo_venta_original: input.tipo_venta,
      convertido_a_credito_at: null,
      precio_unitario_usd: redondear2(precioUnitario),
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
    if (input.estado === "rechazado") patch.motivo_rechazo = input.motivo ?? null;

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
      this.pushStock({
        supervisor_id: actualizado.supervisor_id ?? SUPERVISOR_DEFAULT,
        tipo_movimiento: "entrega",
        cantidad: -actualizado.cantidad,
        pedido_id: actualizado.id,
        notas: `Entrega del pedido ${actualizado.id.slice(-4).toUpperCase()}`,
      });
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
    const tasa = input.tasa_bcv > 0 ? input.tasa_bcv : this.tasaActual();
    const quien = this.profiles.find((p) => p.id === input.registrado_por);
    const cobradorId =
      input.cobrador_id ?? (quien?.role === "cobrador" ? input.registrado_por : null);
    const supervisorId =
      input.supervisor_id ??
      (cobradorId || quien?.role !== "supervisor" ? null : input.registrado_por);
    const numeroRecibo =
      input.numero_recibo || `REC-${String(this.cobros.length + 1).padStart(5, "0")}`;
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
      monto_usd: cobroEnUsd(input.monto, input.moneda, tasa),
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
  private recalcularDeudaPedido(pedidoId: string, ts: string, por: string): void {
    const idx = this.pedidos.findIndex((p) => p.id === pedidoId);
    if (idx === -1) return;
    const pedido = this.pedidos[idx];
    const pagado = redondear2(
      this.cobros
        .filter((c) => c.pedido_id === pedido.id && c.deleted_at === null)
        .reduce((sum, c) => sum + c.monto_usd, 0),
    );
    const saldo = redondear2(Math.max(0, pedido.monto_total_usd - pagado));
    const vencido = new Date(pedido.fecha_vencimiento).getTime() < Date.now();
    let estado: EstadoPedido = pedido.estado;
    if (
      pedido.estado === "entregado" ||
      pedido.estado === "pagado_parcial" ||
      pedido.estado === "pagado_total"
    ) {
      estado = saldo <= 0 ? "pagado_total" : pagado > 0 ? "pagado_parcial" : "entregado";
    }
    const deuda =
      saldo <= 0 ? "pagado" : pagado > 0 ? (vencido ? "vencido" : "pagando") : "pendiente";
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
      const estado: EstadoPedido = esTotal ? "devuelto" : pedido.estado;
      this.pedidos[idx] = {
        ...pedido,
        monto_total_usd: totalUsd,
        deuda_estado: saldo <= 0 ? "pagado" : pedido.deuda_estado,
        estado,
        version: pedido.version + 1,
        updated_at: ts,
      };
      if (estado !== pedido.estado) {
        this.registrarHistorial(pedido.id, pedido.estado, estado, "Devolución", input.registrado_por);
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

  async getTasaActual() {
    return dataCache.fetchOr("tasa:actual", async () => {
      const ordenadas = [...db.tasas_cambio].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      return ordenadas[0] ?? null;
    });
  }

  async createTasa(input: { tasa: number; fuente?: "BCV" | "manual" }): Promise<TasaCambio> {
    const ahora = new Date().toISOString();
    const nueva: TasaCambio = {
      id: `tasa-${Date.now()}`,
      fecha: ahora.slice(0, 10),
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: input.tasa,
      fuente: (input.fuente ?? "BCV") as "BCV",
      created_at: ahora,
    };
    db.tasas_cambio.unshift(nueva);
    dataCache.clear();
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

  async sincronizar(): Promise<SyncResult> {
    dataCache.clear();
    return { sincronizados: 0, conflictos: 0 };
  }
}

export function saldoDe(pedido: Pedido): number {
  return saldoPendienteUsd(pedido);
}
