import { describe, expect, it } from "vitest";
import {
  ENTITY_TABLE_MAP,
  TABLE_ENTITY_MAP,
  fromPostgresRow,
  toPostgresRow,
} from "@/lib/sync/mappers";
import type { MutationEntity } from "@/lib/data/offline/types";

const ALL_ENTITIES: MutationEntity[] = [
  "cliente",
  "pedido",
  "pedido_detalle",
  "pedido_historial",
  "cobro",
  "zona",
  "producto",
  "stock",
  "perfil",
  "tasa",
  "configuracion",
  "visita",
  "devolucion",
  "estado",
  "municipio",
  "caja_cuenta",
  "flujo_caja",
  "categoria_flujo",
  "proveedor",
  "cuenta_por_pagar",
  "pago_proveedor",
  "nomina_periodo",
  "nomina_detalle",
  "nomina_adelanto",
  "premio",
  "premio_stock",
  "canje_premio",
  "arqueo_almacen",
];

describe("Sync mappers (lib/sync/mappers.ts)", () => {
  it("maps every MutationEntity to a distinct PostgreSQL table and back", () => {
    expect(Object.keys(ENTITY_TABLE_MAP).sort()).toEqual([...ALL_ENTITIES].sort());
    for (const entity of ALL_ENTITIES) {
      const table = ENTITY_TABLE_MAP[entity];
      expect(typeof table).toBe("string");
      expect(table.length).toBeGreaterThan(0);
      expect(TABLE_ENTITY_MAP[table]).toBe(entity);
    }
  });

  it("strips _server_version and non-DB client fields from records", () => {
    const pgCustomer = toPostgresRow("cliente", {
      id: "cli-1",
      user_id: "usr-1",
      nombre: "Bodega Central",
      telefono: "04121234567",
      cedula_tipo: "V",
      cedula_numero: "12345678",
      direccion: "Av. Principal",
      limite_credito: 100,
      consentimiento: true,
      activo: true,
      version: 2,
      _server_version: 5,
      extra_client_only_field: "should-be-stripped",
    });

    expect(pgCustomer._server_version).toBeUndefined();
    expect(pgCustomer.extra_client_only_field).toBeUndefined();
    expect(pgCustomer.latitud).toBe(0);
    expect(pgCustomer.longitud).toBe(0);
    expect(pgCustomer.ubicacion_fuente).toBe("manual");
    expect(pgCustomer.saldo_a_favor_usd).toBe(0);
    expect(pgCustomer.version).toBe(2);
  });

  it("strips Order.items, incluye_devolucion, and provisional numero_pedido on pedido and maps pedido_detalle cleanly", () => {
    const pgOrder = toPostgresRow("pedido", {
      id: "ped-1",
      numero_pedido: 1,
      cliente_id: "cli-1",
      producto: "Galletas Trigo de Oro 90g",
      cantidad: 5,
      tipo_venta: "credito",
      precio_unitario_usd: 2,
      subtotal_usd: 10,
      descuento_usd: 0,
      iva_pct: 16,
      iva_usd: 1.6,
      recargo_mora_usd: 0,
      monto_total_usd: 10,
      monto_pagado_usd: 0,
      estado: "captado",
      deuda_estado: "pendiente",
      promotor_id: "usr-1",
      tasa_bcv: 42.5,
      dias_credito: 15,
      fecha_vencimiento: "2026-12-20",
      fecha_pedido: "2026-12-05T10:00:00Z",
      incluye_devolucion: false,
      _server_version: 3,
      items: [
        {
          id: "det-1",
          pedido_id: "ped-1",
          producto_id: "prod-1",
          producto_nombre: "Galletas Trigo de Oro 90g",
          cantidad: 5,
          precio_unitario_usd: 2,
          subtotal_usd: 10,
        },
      ],
    });

    expect("items" in pgOrder).toBe(false);
    expect("incluye_devolucion" in pgOrder).toBe(false);
    expect("numero_pedido" in pgOrder).toBe(false);
    expect("_server_version" in pgOrder).toBe(false);
    expect(pgOrder.id).toBe("ped-1");

    const mappedOrder = fromPostgresRow<{ id: string; numero_pedido: number | null }>("pedido", {
      ...pgOrder,
      numero_pedido: 42,
    });
    expect(mappedOrder.numero_pedido).toBe(42);

    const pgDetail = toPostgresRow("pedido_detalle", {
      id: "det-1",
      pedido_id: "ped-1",
      producto_id: "prod-1",
      producto_nombre: "Galletas Trigo de Oro 90g",
      cantidad: 5,
      precio_unitario_usd: 2,
      subtotal_usd: 10,
      _server_version: 1,
    });
    expect(pgDetail).toEqual({
      id: "det-1",
      pedido_id: "ped-1",
      producto_id: "prod-1",
      producto_nombre: "Galletas Trigo de Oro 90g",
      cantidad: 5,
      precio_unitario_usd: 2,
      subtotal_usd: 10,
    });

    const domainDetail = fromPostgresRow("pedido_detalle", {
      id: "det-1",
      pedido_id: "ped-1",
      producto_id: "prod-1",
      producto_nombre: "Galletas Trigo de Oro 90g",
      cantidad: "5",
      precio_unitario_usd: "2.00",
      subtotal_usd: "10.00",
    });
    expect(domainDetail).toEqual({
      id: "det-1",
      pedido_id: "ped-1",
      producto_id: "prod-1",
      producto_nombre: "Galletas Trigo de Oro 90g",
      cantidad: 5,
      precio_unitario_usd: 2,
      subtotal_usd: 10,
    });
  });

  it("maps SupplierPayment (pago_proveedor) and AccountPayable (cuenta_por_pagar) bidirectionally", () => {
    const pgSupplierPayment = toPostgresRow("pago_proveedor", {
      id: "pp-1",
      cuenta_por_pagar_id: "cxp-1",
      proveedor_id: "prov-1",
      caja_cuenta_id: "caja-1",
      movimiento_flujo_id: "mov-1",
      monto: 425,
      moneda: "VES",
      tasa_aplicada: 42.5,
      monto_usd: 10,
      referencia: "REF-001",
      fecha: "2026-12-03",
      registrado_por: "usr-1",
      _server_version: 2,
    });

    expect(pgSupplierPayment).toEqual({
      id: "pp-1",
      cuenta_por_pagar_id: "cxp-1",
      proveedor_id: "prov-1",
      caja_origen_id: "caja-1",
      flujo_caja_movimiento_id: "mov-1",
      monto_original: 425,
      moneda_pago: "VES",
      tasa_aplicada: 42.5,
      monto_usd: 10,
      referencia: "REF-001",
      fecha_pago: "2026-12-03",
      registrado_por: "usr-1",
    });

    const domainPayment = fromPostgresRow("pago_proveedor", pgSupplierPayment);
    expect(domainPayment).toMatchObject({
      id: "pp-1",
      cuenta_por_pagar_id: "cxp-1",
      caja_cuenta_id: "caja-1",
      movimiento_flujo_id: "mov-1",
      monto: 425,
      moneda: "VES",
      monto_usd: 10,
      tasa_aplicada: 42.5,
      fecha: "2026-12-03",
      proveedor_id: "prov-1",
    });

    const pgPayable = toPostgresRow("cuenta_por_pagar", {
      id: "cxp-1",
      proveedor_id: "prov-1",
      concepto: "Compra harina",
      monto_total: 850,
      moneda: "VES",
      tasa_aplicada: 42.5,
      monto_total_usd: 20,
      monto_pagado_usd: 10,
      saldo_pendiente_usd: 10,
      estado: "pagando",
      fecha_emision: "2026-12-01T10:00:00.000Z",
      fecha_vencimiento: "2026-12-15T10:00:00.000Z",
      registrado_por: "usr-1",
    });

    expect(pgPayable).toMatchObject({
      id: "cxp-1",
      monto_original: 850,
      moneda_origen: "VES",
      tasa_emision: 42.5,
      estado: "parcial",
      categoria: "pago_proveedor",
      fecha_emision: "2026-12-01",
      fecha_vencimiento: "2026-12-15",
    });
    expect("monto_total" in pgPayable).toBe(false);
    expect("moneda" in pgPayable).toBe(false);

    const domainPayable = fromPostgresRow("cuenta_por_pagar", {
      ...pgPayable,
      created_at: "2026-12-01T10:00:00Z",
      updated_at: "2026-12-01T10:00:00Z",
    });
    expect(domainPayable).toMatchObject({
      id: "cxp-1",
      monto_total: 850,
      moneda: "VES",
      tasa_aplicada: 42.5,
      estado: "pagando",
    });
  });

  it("derives CashCategory.codigo slug when missing and preserves explicit codigo", () => {
    const derived = toPostgresRow("categoria_flujo", {
      id: "abcd-1234",
      nombre: "Flete y Transporte Rápido",
      tipo: "egreso",
      es_sistema: false,
      activo: true,
    });
    expect(derived.codigo).toBe("flete_y_transporte_rapido_abcd");

    const explicit = toPostgresRow("categoria_flujo", {
      id: "abcd-1234",
      codigo: "custom_code",
      nombre: "Otro Nombre",
      tipo: "ingreso",
      es_sistema: true,
      activo: true,
    });
    expect(explicit.codigo).toBe("custom_code");
  });
});
