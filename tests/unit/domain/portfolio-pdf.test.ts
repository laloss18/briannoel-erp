import { describe, it, expect } from "vitest";
import {
  buildPortfolioPdfData,
  generateRouteSheetHtml,
  generateRouteSheetHtmlAsync,
} from "@/lib/domain/portfolio-pdf";
import type { Customer, Order, Payment, Profile, Zone } from "@/types";

describe("buildPortfolioPdfData (ADR-41)", () => {
  const mockZones: Zone[] = [
    {
      id: "zone-1",
      nombre: "Zona Norte - Valencia",
      municipio_id: "m-1",
      descripcion: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "zone-2",
      nombre: "Zona Sur - Valencia",
      municipio_id: "m-1",
      descripcion: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  const mockCustomers: Customer[] = [
    {
      id: "cust-1",
      user_id: "prom-1",
      nombre: "Bodega La Bendición",
      telefono: "04121234567",
      cedula_tipo: "V",
      cedula_numero: "12345678",
      direccion: "Av. Bolívar, Local 12",
      latitud: 10.1,
      longitud: -67.9,
      ubicacion_fuente: "gps",
      zona_id: "zone-1",
      limite_credito: 1000,
      score_crediticio: null,
      consentimiento: true,
      activo: true,
      foto_fachada: null,
      foto_cliente: null,
      foto_identidad: null,
      version: 1,
      deleted_at: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "cust-2",
      user_id: "prom-1",
      nombre: "Supermercado San José",
      telefono: "04149876543",
      cedula_tipo: "J",
      cedula_numero: "301234567",
      direccion: "Calle 100 con Av. Lara",
      latitud: 10.2,
      longitud: -68.0,
      ubicacion_fuente: "gps",
      zona_id: "zone-2",
      limite_credito: 2000,
      score_crediticio: null,
      consentimiento: true,
      activo: true,
      foto_fachada: null,
      foto_cliente: null,
      foto_identidad: null,
      version: 1,
      deleted_at: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  const mockProfiles: Profile[] = [
    {
      id: "cobr-1",
      name: "Carlos Cobrador",
      role: "cobrador",
      email: "carlos@briannoel.com",
      phone: "04120001122",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  const mockOrders: Order[] = [
    {
      id: "order-1",
      cliente_id: "cust-1",
      producto: "Galletas Trigo de Oro 90g",
      cantidad: 20,
      tipo_venta: "credito",
      precio_unitario_usd: 5,
      subtotal_usd: 100,
      descuento_usd: 0,
      iva_pct: 16,
      iva_usd: 13.79,
      recargo_mora_usd: 16,
      monto_total_usd: 116,
      monto_pagado_usd: 16,
      estado: "entregado",
      deuda_estado: "vencido",
      dias_credito: 15,
      fecha_pedido: "2026-10-01T08:00:00Z",
      fecha_entrega: "2026-10-02T10:00:00Z",
      fecha_vencimiento: "2026-10-17T10:00:00Z",
      promotor_id: "prom-1",
      supervisor_id: "sup-1",
      cobrador_asignado_id: "cobr-1",
      tasa_bcv: 40,
      motivo_rechazo: null,
      version: 1,
      deleted_at: null,
      created_at: "2026-10-01T08:00:00Z",
      updated_at: "2026-10-17T10:00:00Z",
    },
    {
      id: "order-2",
      cliente_id: "cust-1",
      producto: "Galletas Trigo de Oro 90g",
      cantidad: 10,
      tipo_venta: "credito",
      precio_unitario_usd: 5,
      subtotal_usd: 50,
      descuento_usd: 0,
      iva_pct: 16,
      iva_usd: 6.9,
      recargo_mora_usd: 0,
      monto_total_usd: 50,
      monto_pagado_usd: 0,
      estado: "entregado",
      deuda_estado: "pendiente",
      dias_credito: 15,
      fecha_pedido: "2026-11-01T08:00:00Z",
      fecha_entrega: "2026-11-01T10:00:00Z",
      fecha_vencimiento: "2027-11-16T10:00:00Z",
      promotor_id: "prom-1",
      supervisor_id: "sup-1",
      cobrador_asignado_id: "cobr-1",
      tasa_bcv: 40,
      motivo_rechazo: null,
      version: 1,
      deleted_at: null,
      created_at: "2026-11-01T08:00:00Z",
      updated_at: "2026-11-01T10:00:00Z",
    },
    {
      id: "order-3",
      cliente_id: "cust-2",
      producto: "Galletas Trigo de Oro 90g",
      cantidad: 50,
      tipo_venta: "contado",
      precio_unitario_usd: 4,
      subtotal_usd: 200,
      descuento_usd: 0,
      iva_pct: 16,
      iva_usd: 27.58,
      recargo_mora_usd: 0,
      monto_total_usd: 200,
      monto_pagado_usd: 200,
      estado: "entregado",
      deuda_estado: "pagado", // Ya pagado, no debe incluirse
      dias_credito: 3,
      fecha_pedido: "2026-10-20T08:00:00Z",
      fecha_entrega: "2026-10-20T10:00:00Z",
      fecha_vencimiento: "2026-10-23T10:00:00Z",
      promotor_id: "prom-1",
      supervisor_id: "sup-1",
      cobrador_asignado_id: null,
      tasa_bcv: 40,
      motivo_rechazo: null,
      version: 1,
      deleted_at: null,
      created_at: "2026-10-20T08:00:00Z",
      updated_at: "2026-10-21T10:00:00Z",
    },
  ];

  it("filters out fully paid orders and groups active debts by customer", () => {
    const exchangeRate = 45;
    const result = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      profiles: mockProfiles,
      exchangeRate,
    });

    // Only cust-1 has unpaid orders (order-1: $100 balance, order-2: $50 balance)
    expect(result.items).toHaveLength(1);
    const customerItem = result.items[0];
    expect(customerItem.clienteNombre).toBe("Bodega La Bendición");
    expect(customerItem.zonaNombre).toBe("Zona Norte - Valencia");
    expect(customerItem.pedidos).toHaveLength(2);

    // Total debt for cust-1: $100 + $50 = $150 USD
    expect(customerItem.totalDeudaUsd).toBe(150);
    expect(customerItem.totalDeudaVes).toBe(150 * 45);

    // Summary checks
    expect(result.summary.totalClientes).toBe(1);
    expect(result.summary.totalPedidos).toBe(2);
    expect(result.summary.deudaTotalUsd).toBe(150);
    expect(result.summary.deudaTotalVes).toBe(150 * 45);
    expect(result.summary.deudaVencidaUsd).toBe(100);
    expect(result.summary.deudaPorVencerUsd).toBe(50);
  });

  it("filters correctly by collectorId", () => {
    const result = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      profiles: mockProfiles,
      exchangeRate: 40,
      collectorId: "cobr-1",
    });

    expect(result.summary.cobradorNombre).toBe("Carlos Cobrador");
    expect(result.items).toHaveLength(1);

    const emptyResult = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      profiles: mockProfiles,
      exchangeRate: 40,
      collectorId: "non-existent",
    });

    expect(emptyResult.items).toHaveLength(0);
    expect(emptyResult.summary.deudaTotalUsd).toBe(0);
  });

  it("filters correctly by zoneId", () => {
    const resultZone1 = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      zoneId: "zone-1",
    });
    expect(resultZone1.items).toHaveLength(1);
    expect(resultZone1.summary.zonaNombre).toBe("Zona Norte - Valencia");

    const resultZone2 = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      zoneId: "zone-2",
    });
    // cust-2 is in zone-2, but has no unpaid orders
    expect(resultZone2.items).toHaveLength(0);
  });

  it("calculates days overdue accurately", () => {
    const result = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
    });

    const overdueOrder = result.items[0].pedidos.find((p) => p.pedidoId === "order-1");
    expect(overdueOrder).toBeDefined();
    expect(overdueOrder?.esVencido).toBe(true);
    expect(overdueOrder?.diasMora).toBeGreaterThan(0);
  });

  it("attaches order payments and generates standalone print HTML", () => {
    const mockPayments: Payment[] = [
      {
        id: "pay-1",
        pedido_id: "order-1",
        cliente_id: "cust-1",
        registrado_por: "cobr-1",
        cobrador_id: "cobr-1",
        supervisor_id: null,
        monto: 16,
        moneda: "USD",
        monto_usd: 16,
        tasa_aplicada: 40,
        metodo_pago: "efectivo_usd",
        numero_transaccion: "TR-12345",
        numero_recibo: "REC-100",
        banco_emisor: null,
        fecha_cobro: "2026-10-10T12:00:00Z",
        verificado: true,
        verificado_por: "admin-1",
        verificado_at: "2026-10-10T12:30:00Z",
        editado_por: null,
        editado_en: null,
        deleted_at: null,
        created_at: "2026-10-10T12:00:00Z",
        updated_at: "2026-10-10T12:00:00Z",
      },
    ];

    const result = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      payments: mockPayments,
      exchangeRate: 40,
    });

    const orderWithPayments = result.items[0].pedidos.find((p) => p.pedidoId === "order-1");
    expect(orderWithPayments).toBeDefined();
    expect(orderWithPayments?.cobros).toHaveLength(1);
    expect(orderWithPayments?.cobros[0].numeroTransaccion).toBe("TR-12345");
    expect(orderWithPayments?.cobros[0].verificado).toBe(true);

    const html = generateRouteSheetHtml(result);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Hoja de Ruta — Cartera de Cobro");
    expect(html).toContain("Bodega La Bendición");
    expect(html).toContain("TR-12345");
    expect(html).toContain("REC-100");
    expect(html).toContain("abonos-table");
    expect(html).not.toContain("##");
    expect(html).not.toContain("Abonos (");
    expect(html).toContain("page-break-inside: avoid");

    // When includePaymentHistory is false, the aligned sub-table row is omitted
    const htmlNoPayments = generateRouteSheetHtml(result, { includePaymentHistory: false });
    expect(htmlNoPayments).not.toContain('class="abonos-subrow"');
    expect(htmlNoPayments).not.toContain("TR-12345");
  });

  it("filters by due-date period (today, next_7_days, this_week, custom) with optional prior overdue", () => {
    // Reference date: Wednesday 2026-12-02 (local)
    const refDate = new Date(2026, 11, 2, 14, 0, 0);
    const datedOrders: Order[] = [
      {
        ...mockOrders[0],
        id: "ord-overdue",
        cliente_id: "cust-1",
        fecha_vencimiento: "2026-11-28",
        deuda_estado: "vencido",
        monto_total_usd: 50,
        monto_pagado_usd: 0,
      },
      {
        ...mockOrders[0],
        id: "ord-today",
        cliente_id: "cust-2",
        fecha_vencimiento: "2026-12-02",
        deuda_estado: "pendiente",
        monto_total_usd: 80,
        monto_pagado_usd: 0,
      },
      {
        ...mockOrders[0],
        id: "ord-sunday",
        cliente_id: "cust-2",
        fecha_vencimiento: "2026-12-06",
        deuda_estado: "pendiente",
        monto_total_usd: 40,
        monto_pagado_usd: 0,
      },
      {
        ...mockOrders[0],
        id: "ord-next-month",
        cliente_id: "cust-1",
        fecha_vencimiento: "2026-12-20",
        deuda_estado: "pendiente",
        monto_total_usd: 120,
        monto_pagado_usd: 0,
      },
    ];

    // Strict "today": only ord-today (not flagged as overdue)
    const todayOnly = buildPortfolioPdfData({
      orders: datedOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      duePeriod: "today",
      referenceDate: refDate,
    });
    expect(todayOnly.summary.totalPedidos).toBe(1);
    expect(todayOnly.items[0].pedidos[0].pedidoId).toBe("ord-today");
    expect(todayOnly.items[0].pedidos[0].esVencido).toBe(false);
    expect(todayOnly.summary.periodoLabel).toBe("Vence hoy (02/12/2026)");

    // "today" + includePriorOverdue: ord-overdue + ord-today
    const todayPlusOverdue = buildPortfolioPdfData({
      orders: datedOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      duePeriod: "today",
      includePriorOverdue: true,
      referenceDate: refDate,
    });
    expect(todayPlusOverdue.summary.totalPedidos).toBe(2);
    expect(todayPlusOverdue.summary.periodoLabel).toContain("+ vencidos anteriores");

    // "this_week" (Mon 30/11 – Sun 06/12): ord-today + ord-sunday
    const thisWeek = buildPortfolioPdfData({
      orders: datedOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      duePeriod: "this_week",
      referenceDate: refDate,
    });
    expect(thisWeek.summary.totalPedidos).toBe(2);
    expect(thisWeek.items[0].pedidos.map((p) => p.pedidoId)).toEqual(["ord-today", "ord-sunday"]);

    // "custom" range (inverted bounds auto-normalized)
    const customRange = buildPortfolioPdfData({
      orders: datedOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      duePeriod: "custom",
      dueFrom: "2026-12-20",
      dueTo: "2026-12-06",
      referenceDate: refDate,
    });
    expect(customRange.summary.totalPedidos).toBe(2);
    expect(customRange.summary.periodoLabel).toBe("Vencimiento: 06/12/2026 – 20/12/2026");

    const html = generateRouteSheetHtml(todayOnly);
    expect(html).toContain("Vence hoy (02/12/2026)");
  });

  it("sorts customers by due_date, zone_customer, customer, and debt_desc", () => {
    const sortOrders: Order[] = [
      {
        ...mockOrders[0],
        id: "ord-a",
        cliente_id: "cust-1", // Bodega La Bendición, Zona Norte, due 2026-12-10, debt $30
        fecha_vencimiento: "2026-12-10",
        deuda_estado: "pendiente",
        monto_total_usd: 30,
        monto_pagado_usd: 0,
      },
      {
        ...mockOrders[0],
        id: "ord-b",
        cliente_id: "cust-2", // Supermercado San José, Zona Sur, due 2026-12-01, debt $200
        fecha_vencimiento: "2026-12-01",
        deuda_estado: "vencido",
        monto_total_usd: 200,
        monto_pagado_usd: 0,
      },
    ];

    const byDueDate = buildPortfolioPdfData({
      orders: sortOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      sortBy: "due_date",
    });
    expect(byDueDate.items.map((i) => i.clienteId)).toEqual(["cust-2", "cust-1"]);

    const byCustomer = buildPortfolioPdfData({
      orders: sortOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      sortBy: "customer",
    });
    expect(byCustomer.items.map((i) => i.clienteId)).toEqual(["cust-1", "cust-2"]);

    const byZoneCustomer = buildPortfolioPdfData({
      orders: sortOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      sortBy: "zone_customer",
    });
    expect(byZoneCustomer.items.map((i) => i.clienteId)).toEqual(["cust-1", "cust-2"]);

    const byDebtDesc = buildPortfolioPdfData({
      orders: sortOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
      sortBy: "debt_desc",
    });
    expect(byDebtDesc.items.map((i) => i.clienteId)).toEqual(["cust-2", "cust-1"]);
  });

  it("excludes non-collectible orders (cancelado, evaluado, cerrado, captado) even with unpaid balance", () => {
    const nonCollectibleOrders: Order[] = [
      { ...mockOrders[0], id: "ord-cancel", estado: "cancelado", monto_pagado_usd: 0 },
      { ...mockOrders[0], id: "ord-eval", estado: "evaluado", monto_pagado_usd: 0 },
      { ...mockOrders[0], id: "ord-closed", estado: "cerrado", monto_pagado_usd: 0 },
      { ...mockOrders[0], id: "ord-capt", estado: "captado", monto_pagado_usd: 0 },
      { ...mockOrders[0], id: "ord-deliv", estado: "entregado", monto_pagado_usd: 16 },
    ];

    const result = buildPortfolioPdfData({
      orders: nonCollectibleOrders,
      customers: mockCustomers,
      zones: mockZones,
      exchangeRate: 40,
    });

    expect(result.summary.totalPedidos).toBe(1);
    expect(result.items[0].pedidos.map((p) => p.pedidoId)).toEqual(["ord-deliv"]);
  });

  it("preserves aligned previous-payment sub-tables in generateRouteSheetHtmlAsync for large portfolios (>= 60 clients)", async () => {
    const baseData = buildPortfolioPdfData({
      orders: mockOrders,
      customers: mockCustomers,
      zones: mockZones,
      payments: [
        {
          id: "pay-async-1",
          pedido_id: "order-1",
          cliente_id: "cust-1",
          registrado_por: "cobr-1",
          cobrador_id: "cobr-1",
          supervisor_id: null,
          monto: 16,
          moneda: "USD",
          monto_usd: 16,
          tasa_aplicada: 40,
          metodo_pago: "pago_movil",
          numero_transaccion: "PM-998877",
          numero_recibo: "REC-998",
          banco_emisor: "Banesco",
          fecha_cobro: "2026-10-12T12:00:00Z",
          verificado: true,
          verificado_por: "admin-1",
          verificado_at: "2026-10-12T13:00:00Z",
          editado_por: null,
          editado_en: null,
          deleted_at: null,
          created_at: "2026-10-12T12:00:00Z",
          updated_at: "2026-10-12T12:00:00Z",
        },
      ],
      exchangeRate: 40,
    });

    const largeItems = Array.from({ length: 65 }, (_, i) => ({
      ...baseData.items[0],
      clienteId: `cust-bulk-${i}`,
      clienteNombre: `Cliente ${i + 1}`,
    }));

    const html = await generateRouteSheetHtmlAsync(
      {
        summary: { ...baseData.summary, totalClientes: 65 },
        items: largeItems,
      },
      { includePaymentHistory: true, maxPaymentsPerOrder: 3 },
    );

    expect(html).toContain('class="abonos-subrow"');
    expect(html).toContain("abonos-table");
    expect(html).toContain("PM-998877");
    expect(html).toContain("REC-998");
    expect(html).toContain(".ledger-table > thead > tr > th");
    expect(html).not.toContain("<!--CLIENT_ROWS-->");
  });
});
