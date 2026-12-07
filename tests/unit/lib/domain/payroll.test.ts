import { describe, expect, it } from "vitest";
import { calculateAccountBalances } from "@/lib/domain/cashflow";
import {
  buildPayrollIncentiveBreakdown,
  calculateCollectionsCommission,
  calculatePayrollPeriodTotals,
  calculateSalesCommission,
  calculateStaffSettlement,
  countClosedOrdersInRange,
  countNewClientsInRange,
  countReactivatedClientsInRange,
  generateDigitalPayStubText,
  generatePayrollPeriodCode,
  countWorkedDaysInRange,
  calculatePeriodBppRate,
} from "@/lib/domain/payroll";
import type {
  Order,
  Payment,
  Profile,
  ProfileCompensationConfig,
  PayrollDetail,
  PayrollPeriod,
} from "@/types";

describe("Domain: Hybrid Payroll Logic (ADR-43, UJ-08)", () => {
  const dummyProfile: Profile = {
    id: "prom-1",
    role: "promotor",
    name: "Carlos Vendedor",
    phone: "04141234567",
    email: "carlos@briannoel.com",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };

  it("calculates sales commission with fixed rate per delivered package", () => {
    const config: ProfileCompensationConfig = {
      baseSalaryUsd: 50,
      salesCommissionType: "fixed_per_package",
      salesCommissionValue: 0.04,
      collectionsCommissionType: "none",
      collectionsCommissionValue: 0,
    };

    const orders: Order[] = [
      {
        id: "ord-1",
        cliente_id: "cli-1",
        promotor_id: "prom-1",
        supervisor_id: null,
        cobrador_asignado_id: null,
        producto: "Galletas Trigo de Oro 90g",
        cantidad: 200,
        estado: "entregado",
        deuda_estado: "pagado",
        tipo_venta: "contado",
        dias_credito: 0,
        fecha_pedido: "2026-11-01",
        fecha_entrega: "2026-11-01",
        fecha_vencimiento: "2026-11-01",
        tasa_bcv: 40,
        precio_unitario_usd: 0.5,
        subtotal_usd: 100,
        descuento_usd: 0,
        iva_pct: 0,
        iva_usd: 0,
        recargo_mora_usd: 0,
        monto_total_usd: 100,
        monto_pagado_usd: 100,
        motivo_rechazo: null,
        deleted_at: null,
        items: [
          {
            id: "it-1",
            pedido_id: "ord-1",
            producto_id: "prod-1",
            producto_nombre: "Galletas Trigo de Oro 90g",
            cantidad: 200,
            precio_unitario_usd: 0.5,
            subtotal_usd: 100,
          },
        ],
        created_at: "2026-11-01T10:00:00Z",
        updated_at: "2026-11-01T10:00:00Z",
        version: 1,
      },
      {
        id: "ord-2", // Non-delivered order should be ignored
        cliente_id: "cli-2",
        promotor_id: "prom-1",
        supervisor_id: null,
        cobrador_asignado_id: null,
        producto: "Galletas Trigo de Oro 90g",
        cantidad: 100,
        estado: "captado",
        deuda_estado: "pendiente",
        tipo_venta: "credito",
        dias_credito: 15,
        fecha_pedido: "2026-11-02",
        fecha_entrega: null,
        fecha_vencimiento: "2026-11-17",
        tasa_bcv: 40,
        precio_unitario_usd: 0.5,
        subtotal_usd: 50,
        descuento_usd: 0,
        iva_pct: 0,
        iva_usd: 0,
        recargo_mora_usd: 0,
        monto_total_usd: 50,
        monto_pagado_usd: 0,
        motivo_rechazo: null,
        deleted_at: null,
        items: [
          {
            id: "it-2",
            pedido_id: "ord-2",
            producto_id: "prod-1",
            producto_nombre: "Galletas Trigo de Oro 90g",
            cantidad: 100,
            precio_unitario_usd: 0.5,
            subtotal_usd: 50,
          },
        ],
        created_at: "2026-11-02T10:00:00Z",
        updated_at: "2026-11-02T10:00:00Z",
        version: 1,
      },
    ];

    const commission = calculateSalesCommission(orders, "prom-1", config);
    // 200 packages * $0.04 = $8.00
    expect(commission).toBe(8);
  });

  it("calculates sales commission with percentage on delivered subtotal", () => {
    const config: ProfileCompensationConfig = {
      baseSalaryUsd: 40,
      salesCommissionType: "percentage",
      salesCommissionValue: 3.5, // 3.5%
      collectionsCommissionType: "none",
      collectionsCommissionValue: 0,
    };

    const orders: Order[] = [
      {
        id: "ord-1",
        cliente_id: "cli-1",
        promotor_id: "prom-1",
        supervisor_id: null,
        cobrador_asignado_id: null,
        producto: "Galletas Trigo de Oro 90g",
        cantidad: 600,
        estado: "entregado",
        deuda_estado: "pagado",
        tipo_venta: "contado",
        dias_credito: 0,
        fecha_pedido: "2026-11-01",
        fecha_entrega: "2026-11-01",
        fecha_vencimiento: "2026-11-01",
        tasa_bcv: 40,
        precio_unitario_usd: 0.5,
        subtotal_usd: 300,
        descuento_usd: 0,
        iva_pct: 0,
        iva_usd: 0,
        recargo_mora_usd: 0,
        monto_total_usd: 300,
        monto_pagado_usd: 300,
        motivo_rechazo: null,
        deleted_at: null,
        items: [],
        created_at: "2026-11-01T10:00:00Z",
        updated_at: "2026-11-01T10:00:00Z",
        version: 1,
      },
    ];

    const commission = calculateSalesCommission(orders, "prom-1", config);
    // 300 * 3.5% = 10.5
    expect(commission).toBe(10.5);
  });

  it("calculates collection commission with percentage model + BPP bonus", () => {
    const collectorConfig: ProfileCompensationConfig = {
      baseSalaryUsd: 60,
      salesCommissionType: "none",
      salesCommissionValue: 0,
      collectionsCommissionType: "percentage",
      collectionsCommissionValue: 5, // 5% of verified collections
      bppBonusThreshold: 85,
      bppBonusUsd: 25, // $25 bonus if BPP >= 85%
    };

    const payments: Payment[] = [
      {
        id: "pay-1",
        pedido_id: "ord-1",
        cliente_id: "cli-1",
        monto: 200,
        monto_usd: 200,
        moneda: "USD",
        tasa_aplicada: 40,
        metodo_pago: "efectivo_usd",
        verificado: true,
        registrado_por: "cob-1",
        cobrador_id: "cob-1",
        supervisor_id: null,
        numero_transaccion: null,
        numero_recibo: null,
        banco_emisor: null,
        fecha_cobro: "2026-11-02",
        verificado_por: null,
        verificado_at: null,
        editado_por: null,
        editado_en: null,
        deleted_at: null,
        created_at: "2026-11-02T10:00:00Z",
        updated_at: "2026-11-02T10:00:00Z",
      },
      {
        id: "pay-2", // Unverified payment must be excluded
        pedido_id: "ord-2",
        cliente_id: "cli-2",
        monto: 100,
        monto_usd: 100,
        moneda: "USD",
        tasa_aplicada: 40,
        metodo_pago: "efectivo_usd",
        verificado: false,
        registrado_por: "cob-1",
        cobrador_id: "cob-1",
        supervisor_id: null,
        numero_transaccion: null,
        numero_recibo: null,
        banco_emisor: null,
        fecha_cobro: "2026-11-03",
        verificado_por: null,
        verificado_at: null,
        editado_por: null,
        editado_en: null,
        deleted_at: null,
        created_at: "2026-11-03T10:00:00Z",
        updated_at: "2026-11-03T10:00:00Z",
      },
    ];

    // 5% of $200 = $10
    // BPP 90% >= 85% = $25 bonus
    // Total = $10 + $25 = $35
    const commission = calculateCollectionsCommission(payments, "cob-1", collectorConfig, {
      periodBpp: 90,
      workedDays: 3,
    });

    expect(commission).toBe(35);
  });

  describe("CB-08.1: Advance cap and rollover rule", () => {
    it("deducts normal advances when earnings exceed debt", () => {
      const config: ProfileCompensationConfig = {
        baseSalaryUsd: 100,
        salesCommissionType: "fixed_per_package",
        salesCommissionValue: 0.05,
        collectionsCommissionType: "none",
        collectionsCommissionValue: 0,
      };

      const result = calculateStaffSettlement({
        profile: dummyProfile,
        config,
        salesCommissionUsd: 50,
        collectionsCommissionUsd: 0,
        bonosUsd: 10,
        deduccionesUsd: 5,
        pendingAdvancesUsd: 40,
        exchangeRate: 40,
      });

      // Gross: 100 + 50 + 0 + 10 = 160
      // Available after deductions: 160 - 5 = 155
      // Applied advance: 40
      // Net pay: 155 - 40 = 115
      expect(result.netPayUsd).toBe(115);
      expect(result.appliedAdvancesUsd).toBe(40);
      expect(result.rolledOverAdvanceUsd).toBe(0);
    });

    it("caps net pay at $0.00 and rolls over excess debt when advance exceeds earnings", () => {
      const config: ProfileCompensationConfig = {
        baseSalaryUsd: 80,
        salesCommissionType: "none",
        salesCommissionValue: 0,
        collectionsCommissionType: "none",
        collectionsCommissionValue: 0,
      };

      // Staff earned $80 base + $20 commission = $100
      // Staff has $140 in pending advances
      const result = calculateStaffSettlement({
        profile: dummyProfile,
        config,
        salesCommissionUsd: 20,
        collectionsCommissionUsd: 0,
        pendingAdvancesUsd: 140,
        exchangeRate: 40,
      });

      // Total earned: 100
      // Net pay must be capped at 0.00
      expect(result.netPayUsd).toBe(0);
      expect(result.appliedAdvancesUsd).toBe(100);
      // Remainder $40 rolled over to next period
      expect(result.rolledOverAdvanceUsd).toBe(40);
    });
  });

  it("calculates VES payout when target currency is VES (CB-08.2)", () => {
    const config: ProfileCompensationConfig = {
      baseSalaryUsd: 50,
      salesCommissionType: "none",
      salesCommissionValue: 0,
      collectionsCommissionType: "none",
      collectionsCommissionValue: 0,
    };

    const result = calculateStaffSettlement({
      profile: dummyProfile,
      config,
      salesCommissionUsd: 0,
      collectionsCommissionUsd: 0,
      exchangeRate: 42.5,
      targetCurrency: "VES",
    });

    expect(result.netPayUsd).toBe(50);
    // 50 * 42.5 = 2125
    expect(result.netPayVes).toBe(2125);
  });

  it("calculates period totals accurately", () => {
    const details: PayrollDetail[] = [
      {
        id: "det-1",
        nomina_periodo_id: "per-1",
        colaborador_id: "col-1",
        rol: "promotor",
        salario_base_usd: 50,
        comisiones_ventas_usd: 20,
        comisiones_cobranza_usd: 0,
        bonos_usd: 5,
        adelantos_usd: 15,
        deducciones_usd: 0,
        neto_pagar_usd: 60,
        moneda_pago: "USD",
        tasa_pago: 40,
        estado: "pendiente",
        created_at: "",
        updated_at: "",
      },
      {
        id: "det-2",
        nomina_periodo_id: "per-1",
        colaborador_id: "col-2",
        rol: "cobrador",
        salario_base_usd: 60,
        comisiones_ventas_usd: 0,
        comisiones_cobranza_usd: 30,
        bonos_usd: 0,
        adelantos_usd: 10,
        deducciones_usd: 0,
        neto_pagar_usd: 80,
        moneda_pago: "USD",
        tasa_pago: 40,
        estado: "pendiente",
        created_at: "",
        updated_at: "",
      },
    ];

    const totals = calculatePayrollPeriodTotals(details);
    expect(totals.total_base_usd).toBe(110);
    expect(totals.total_comisiones_usd).toBe(50);
    expect(totals.total_adelantos_usd).toBe(25);
    expect(totals.total_pagar_usd).toBe(140);
  });

  it("generates semantic period codes", () => {
    const weeklyCode = generatePayrollPeriodCode("semanal", "2026-11-08");
    expect(weeklyCode).toMatch(/^NOM-2026-W\d{2}$/);

    const fortCode = generatePayrollPeriodCode("quincenal", "2026-11-15");
    expect(fortCode).toMatch(/^NOM-2026-Q\d{2}$/);
  });

  it("generates WhatsApp shareable digital pay stub text", () => {
    const period: PayrollPeriod = {
      id: "per-1",
      codigo: "NOM-2026-W45",
      fecha_inicio: "2026-11-01",
      fecha_fin: "2026-11-07",
      tipo_periodo: "semanal",
      estado: "pagada",
      total_base_usd: 50,
      total_comisiones_usd: 20,
      total_adelantos_usd: 10,
      total_pagar_usd: 60,
      creada_por: "usr-1",
      created_at: "",
      updated_at: "",
      version: 1,
    };

    const detail: PayrollDetail = {
      id: "det-1",
      nomina_periodo_id: "per-1",
      colaborador_id: "prom-1",
      rol: "promotor",
      salario_base_usd: 50,
      comisiones_ventas_usd: 20,
      comisiones_cobranza_usd: 0,
      bonos_usd: 5,
      adelantos_usd: 15,
      deducciones_usd: 0,
      neto_pagar_usd: 60,
      moneda_pago: "VES",
      tasa_pago: 40,
      neto_pagar_ves: 2400,
      estado: "pagado",
      created_at: "",
      updated_at: "",
    };

    const text = generateDigitalPayStubText(period, detail, "Carlos Vendedor");
    expect(text).toContain("Carlos Vendedor");
    expect(text).toContain("NOM-2026-W45");
    expect(text).toContain("$50.00");
    expect(text).toContain("$20.00");
    expect(text).toContain("$60.00 USD");
    expect(text).toContain("Bs 2.400,00");
    expect(text).toContain("PAGADO ✅");
  });

  it("includes cerrado orders in sales commission, counts worked days, computes BPP, and uses UTC dates for codes", () => {
    const config: ProfileCompensationConfig = {
      baseSalaryUsd: 50,
      salesCommissionType: "percentage",
      salesCommissionValue: 5,
      collectionsCommissionType: "none",
      collectionsCommissionValue: 0,
    };

    const orders: Order[] = [
      {
        id: "ord-c1",
        cliente_id: "cli-1",
        promotor_id: "prom-1",
        supervisor_id: "sup-1",
        cobrador_asignado_id: null,
        tipo_venta: "contado",
        estado: "cerrado",
        deuda_estado: "pagado",
        producto: "Galletas Trigo de Oro 90g",
        cantidad: 20,
        precio_unitario_usd: 10,
        iva_pct: 0,
        dias_credito: 0,
        fecha_pedido: "2026-11-01",
        fecha_entrega: "2026-11-01",
        fecha_vencimiento: "2026-11-04",
        tasa_bcv: 40,
        subtotal_usd: 200,
        descuento_usd: 0,
        iva_usd: 0,
        recargo_mora_usd: 0,
        monto_total_usd: 200,
        monto_pagado_usd: 200,
        motivo_rechazo: null,
        deleted_at: null,
        items: [],
        created_at: "2026-11-01T10:00:00Z",
        updated_at: "2026-11-01T10:00:00Z",
        version: 1,
      },
    ];

    expect(calculateSalesCommission(orders, "prom-1", config, "2026-11-01", "2026-11-07")).toBe(10);
    expect(countWorkedDaysInRange(orders, [], "prom-1", "2026-11-01", "2026-11-07")).toBe(1);
    expect(calculatePeriodBppRate(orders, [], "2026-11-01", "2026-11-07")).toBe(0);
    expect(generatePayrollPeriodCode("mensual", "2026-11-01")).toBe("NOM-2026-M11");
    expect(generatePayrollPeriodCode("quincenal", "2026-11-01")).toBe("NOM-2026-Q21");
  });

  it("debits cash account on direct advance approval and enforces approved state on disbursement", async () => {
    const { MockDataProvider } = await import("@/lib/data/mock-provider");
    const dp = new MockDataProvider();

    const accountsBefore = await dp.listCajasCuentas();
    const flowsBefore = await dp.listFlujoCajaMovimientos();
    const usdAccBefore = calculateAccountBalances(accountsBefore, flowsBefore, 40).accounts.find(
      (c) => c.activo && c.moneda === "USD",
    )!;
    const usdAcc = accountsBefore.find((c) => c.id === usdAccBefore.id)!;
    const initialBalance = usdAccBefore.saldo_actual_usd;
    const flowsBeforeCount = dp.flujoCaja.length;
    const profiles = await dp.listProfiles();

    const directAdv = await dp.createPayrollAdvance({
      colaborador_id: profiles[0].id,
      monto_usd: 25,
      motivo: "Combustible / ruta",
      aprobado_por: "usr-owner",
      caja_origen_id: usdAcc.id,
    });

    const accountsAfter = await dp.listCajasCuentas();
    const flowsAfter = await dp.listFlujoCajaMovimientos();
    const updatedAcc = calculateAccountBalances(accountsAfter, flowsAfter, 40).accounts.find(
      (c) => c.id === usdAcc.id,
    )!;

    expect(directAdv.estado).toBe("aprobado");
    expect(directAdv.caja_origen_id).toBe(usdAcc.id);
    expect(updatedAcc.saldo_actual_usd).toBe(initialBalance - 25);
    expect(dp.flujoCaja.length).toBe(flowsBeforeCount + 1);
    expect(dp.flujoCaja[0].categoria).toBe("nomina");

    // Disbursement must reject a draft period
    const periods = await dp.listPayrollPeriods();
    const draftPeriod = periods.find((p) => p.estado === "borrador");
    if (draftPeriod) {
      await expect(
        dp.disbursePayroll({
          periodId: draftPeriod.id,
          cajaOrigenId: usdAcc.id,
          moneda: "USD",
          tasa: 40,
          operadorId: "usr-owner",
        }),
      ).rejects.toThrow(/aprobada/i);
    }
  });

  it("computes role-based incentives (new clients, reactivated clients, single-owner closed orders, volume bonus) and itemized breakdown", () => {
    const supervisorProfile: Profile = {
      ...dummyProfile,
      id: "sup-1",
      role: "supervisor",
      name: "Luis Supervisor",
    };
    const collectorProfile: Profile = {
      ...dummyProfile,
      id: "cob-1",
      role: "cobrador",
      name: "Ana Cobradora",
    };

    const baseOrder = {
      producto: "Galletas Trigo de Oro 90g",
      cantidad: 10,
      tipo_venta: "credito" as const,
      dias_credito: 15,
      tasa_bcv: 40,
      precio_unitario_usd: 10,
      subtotal_usd: 100,
      descuento_usd: 0,
      iva_pct: 0,
      iva_usd: 0,
      recargo_mora_usd: 0,
      monto_total_usd: 100,
      monto_pagado_usd: 100,
      motivo_rechazo: null,
      deleted_at: null,
      items: [],
      version: 1,
    };

    const orders: Order[] = [
      // Prior order for cli-react before period start
      {
        ...baseOrder,
        id: "ord-prior",
        cliente_id: "cli-react",
        promotor_id: "prom-old",
        supervisor_id: "sup-other",
        cobrador_asignado_id: null,
        estado: "cerrado",
        deuda_estado: "pagado",
        fecha_pedido: "2026-10-10",
        fecha_entrega: "2026-10-10",
        fecha_vencimiento: "2026-10-25",
        cerrado_at: "2026-10-20T10:00:00Z",
        created_at: "2026-10-10T10:00:00Z",
        updated_at: "2026-10-20T10:00:00Z",
      },
      // Reactivated order in period for sup-1, closed WITHOUT collector -> attributed to sup-1
      {
        ...baseOrder,
        id: "ord-react-1",
        cliente_id: "cli-react",
        promotor_id: "prom-1",
        supervisor_id: "sup-1",
        cobrador_asignado_id: null,
        estado: "cerrado",
        deuda_estado: "pagado",
        fecha_pedido: "2026-11-02",
        fecha_entrega: "2026-11-02",
        fecha_vencimiento: "2026-11-17",
        cerrado_at: "2026-11-05T10:00:00Z",
        created_at: "2026-11-02T10:00:00Z",
        updated_at: "2026-11-05T10:00:00Z",
      },
      // New client order in period for prom-1, assigned & closed by cob-1 -> closed bonus goes ONLY to cob-1
      {
        ...baseOrder,
        id: "ord-new-1",
        cliente_id: "cli-brand-new",
        promotor_id: "prom-1",
        supervisor_id: "sup-1",
        cobrador_asignado_id: "cob-1",
        estado: "cerrado",
        deuda_estado: "pagado",
        fecha_pedido: "2026-11-03",
        fecha_entrega: "2026-11-03",
        fecha_vencimiento: "2026-11-18",
        cerrado_at: "2026-11-06T10:00:00Z",
        created_at: "2026-11-03T10:00:00Z",
        updated_at: "2026-11-06T10:00:00Z",
      },
    ];

    const payments: Payment[] = [
      {
        id: "pay-cob-1",
        pedido_id: "ord-new-1",
        cliente_id: "cli-brand-new",
        monto: 1600,
        monto_usd: 1600,
        moneda: "USD",
        tasa_aplicada: 40,
        metodo_pago: "efectivo_usd",
        verificado: true,
        registrado_por: "usr-admin",
        cobrador_id: "cob-1",
        supervisor_id: "sup-1", // ADR-32: cobrador_id wins exclusively, no double count for sup-1
        numero_transaccion: null,
        numero_recibo: null,
        banco_emisor: null,
        fecha_cobro: "2026-11-06",
        verificado_por: "usr-owner",
        verificado_at: "2026-11-06T12:00:00Z",
        editado_por: null,
        editado_en: null,
        deleted_at: null,
        created_at: "2026-11-06T11:00:00Z",
        updated_at: "2026-11-06T11:00:00Z",
      },
    ];

    expect(countNewClientsInRange(orders, "prom-1", "2026-11-01", "2026-11-07")).toBe(1);
    expect(countReactivatedClientsInRange(orders, "sup-1", "2026-11-01", "2026-11-07")).toBe(1);
    // Single-owner attribution: ord-react-1 -> sup-1 (1), ord-new-1 -> cob-1 (1)
    expect(
      countClosedOrdersInRange(orders, payments, "sup-1", "supervisor", "2026-11-01", "2026-11-07"),
    ).toBe(1);
    expect(
      countClosedOrdersInRange(orders, payments, "cob-1", "cobrador", "2026-11-01", "2026-11-07"),
    ).toBe(1);

    // Supervisor breakdown works even with collectionsCommissionType === "none"
    const supBreakdown = buildPayrollIncentiveBreakdown({
      allOrders: orders,
      allPayments: payments,
      profile: supervisorProfile,
      config: {
        baseSalaryUsd: 80,
        salesCommissionType: "none",
        salesCommissionValue: 0,
        collectionsCommissionType: "none",
        collectionsCommissionValue: 0,
        reactivatedClientBonusUsd: 5,
        closedOrderBonusUsd: 3,
      },
      periodBpp: 90,
      workedDays: 4,
      startDate: "2026-11-01",
      endDate: "2026-11-07",
    });

    expect(supBreakdown.salesCommissionUsd).toBe(5); // 1 reactivated * $5
    expect(supBreakdown.collectionsCommissionUsd).toBe(3); // 1 closed order * $3
    expect(supBreakdown.lines.map((l) => l.key)).toEqual([
      "reactivated_clients",
      "closed_orders",
    ]);

    // Collector breakdown: 5% of $1600 ($80) + 1 closed account ($2) + volume bonus ($25) = $107
    const cobBreakdown = buildPayrollIncentiveBreakdown({
      allOrders: orders,
      allPayments: payments,
      profile: collectorProfile,
      config: {
        baseSalaryUsd: 50,
        salesCommissionType: "none",
        salesCommissionValue: 0,
        collectionsCommissionType: "percentage",
        collectionsCommissionValue: 5,
        closedOrderBonusUsd: 2,
        collectionVolumeThresholdUsd: 1500,
        collectionVolumeBonusUsd: 25,
      },
      periodBpp: 80,
      workedDays: 2,
      startDate: "2026-11-01",
      endDate: "2026-11-07",
    });

    expect(cobBreakdown.collectionsCommissionUsd).toBe(107);
    expect(cobBreakdown.lines.map((l) => l.key)).toEqual([
      "collections_pct",
      "closed_orders",
      "collection_volume",
    ]);
  });

  it("deletes draft and paid payroll periods, reverting cash outflow and restoring advances on paid periods", async () => {
    const { MockDataProvider } = await import("@/lib/data/mock-provider");
    const dp = new MockDataProvider();

    const accountsBefore = await dp.listCajasCuentas();
    const flowsBefore = await dp.listFlujoCajaMovimientos();
    const usdAccBefore = calculateAccountBalances(accountsBefore, flowsBefore, 40).accounts.find(
      (c) => c.activo && c.moneda === "USD",
    )!;
    const usdAcc = accountsBefore.find((c) => c.id === usdAccBefore.id)!;
    const balanceBefore = usdAccBefore.saldo_actual_usd;
    const flowsCountBefore = dp.flujoCaja.length;

    const created = await dp.createPayrollPeriod({
      tipo_periodo: "semanal",
      fecha_inicio: "2026-11-10",
      fecha_fin: "2026-11-17",
      creada_por: "usr-owner",
    });

    await dp.updatePayrollPeriod(created.id, { estado: "aprobada", aprobada_por: "usr-owner" });
    await dp.disbursePayroll({
      periodId: created.id,
      cajaOrigenId: usdAcc.id,
      moneda: "USD",
      tasa: 40,
      operadorId: "usr-owner",
    });

    const accountsAfterPay = await dp.listCajasCuentas();
    const flowsAfterPay = await dp.listFlujoCajaMovimientos();
    const accAfterPay = calculateAccountBalances(accountsAfterPay, flowsAfterPay, 40).accounts.find(
      (c) => c.id === usdAcc.id,
    )!;
    expect(accAfterPay.saldo_actual_usd).toBeLessThan(balanceBefore);

    // Delete the paid period -> must revert cash balance, remove movement, and remove details
    await dp.deletePayrollPeriod(created.id);

    const accountsAfterDelete = await dp.listCajasCuentas();
    const flowsAfterDelete = await dp.listFlujoCajaMovimientos();
    const accAfterDelete = calculateAccountBalances(
      accountsAfterDelete,
      flowsAfterDelete,
      40,
    ).accounts.find((c) => c.id === usdAcc.id)!;
    expect(accAfterDelete.saldo_actual_usd).toBe(balanceBefore);
    expect(dp.flujoCaja.length).toBe(flowsCountBefore);
    expect(await dp.getPayrollPeriod(created.id)).toBeNull();
    expect(await dp.listPayrollDetails(created.id)).toHaveLength(0);
  });

  it("supports collaborator subsets and partial multi-account payouts (USD + VES) with mutation guards", async () => {
    const { MockDataProvider } = await import("@/lib/data/mock-provider");
    const dp = new MockDataProvider();

    const profiles = (await dp.listProfiles()).filter((p) => Boolean(p.compensation));
    const subsetIds = profiles.slice(0, 2).map((p) => p.id);
    const accounts = await dp.listCajasCuentas();
    const liveBefore = calculateAccountBalances(
      accounts,
      await dp.listFlujoCajaMovimientos(),
      40,
    ).accounts;
    const usdAcc = liveBefore.find((c) => c.activo && c.moneda === "USD")!;
    const vesAcc = liveBefore.find((c) => c.activo && c.moneda === "VES")!;
    const usdInitial = usdAcc.saldo_actual_usd;
    const vesInitial = vesAcc.saldo_actual_ves;

    const subsetPeriod = await dp.createPayrollPeriod({
      tipo_periodo: "semanal",
      fecha_inicio: "2026-11-18",
      fecha_fin: "2026-11-24",
      colaborador_ids: subsetIds,
      creada_por: "usr-owner",
    });

    expect(subsetPeriod.colaborador_ids).toEqual(subsetIds);
    const subsetDetails = await dp.listPayrollDetails(subsetPeriod.id);
    expect(subsetDetails).toHaveLength(subsetIds.length);

    // Recalculate preserves subset
    const recalc = await dp.recalculatePayrollPeriod(subsetPeriod.id);
    expect(recalc.details).toHaveLength(subsetIds.length);

    await dp.updatePayrollPeriod(subsetPeriod.id, { estado: "aprobada", aprobada_por: "usr-owner" });

    const total = subsetPeriod.total_pagar_usd;
    const firstPart = Math.round((total / 2) * 100) / 100;
    const secondPart = Math.round((total - firstPart) * 100) / 100;

    // 1st partial payout in USD -> period stays "aprobada"
    const p1 = await dp.disbursePayroll({
      periodId: subsetPeriod.id,
      cajaOrigenId: usdAcc.id,
      moneda: "USD",
      tasa: 40,
      operadorId: "usr-owner",
      montoUsd: firstPart,
    });
    expect(p1.period.estado).toBe("aprobada");
    expect(p1.period.monto_pagado_usd).toBe(firstPart);
    expect(p1.period.pagos_parciales).toHaveLength(1);

    // Guard: cannot revert to borrador or recalculate once partial payment exists
    await expect(
      dp.updatePayrollPeriod(subsetPeriod.id, { estado: "borrador" }),
    ).rejects.toThrow(/abonos/i);

    // 2nd partial payout in VES -> completes 100% and marks "pagada"
    const p2 = await dp.disbursePayroll({
      periodId: subsetPeriod.id,
      cajaOrigenId: vesAcc.id,
      moneda: "VES",
      tasa: 40,
      operadorId: "usr-owner",
      montoUsd: secondPart,
    });
    expect(p2.period.estado).toBe("pagada");
    expect(p2.period.monto_pagado_usd).toBe(total);
    expect(p2.period.pagos_parciales).toHaveLength(2);

    // Deleting reverts both USD and VES accounts
    await dp.deletePayrollPeriod(subsetPeriod.id);
    const afterDelAccounts = calculateAccountBalances(
      await dp.listCajasCuentas(),
      await dp.listFlujoCajaMovimientos(),
      40,
    ).accounts;
    expect(afterDelAccounts.find((c) => c.id === usdAcc.id)!.saldo_actual_usd).toBe(usdInitial);
    expect(afterDelAccounts.find((c) => c.id === vesAcc.id)!.saldo_actual_ves).toBe(vesInitial);
  });

  it("edits approved advances with cash balance adjustment and supports partial advance discounts across multiple payrolls", async () => {
    const { MockDataProvider } = await import("@/lib/data/mock-provider");
    const dp = new MockDataProvider();

    const profiles = (await dp.listProfiles()).filter((p) => Boolean(p.compensation));
    const targetProf = profiles[0];
    const accounts = await dp.listCajasCuentas();
    const liveBefore = calculateAccountBalances(
      accounts,
      await dp.listFlujoCajaMovimientos(),
      40,
    ).accounts;
    const usdAcc = liveBefore.find((c) => c.activo && c.moneda === "USD")!;
    const usdInitial = usdAcc.saldo_actual_usd;

    // 1. Create an approved advance of $60 (flexible discounting per payroll cut)
    const adv = await dp.createPayrollAdvance({
      colaborador_id: targetProf.id,
      monto_usd: 60,
      motivo: "Emergencia",
      aprobado_por: "usr-owner",
      caja_origen_id: usdAcc.id,
    });
    expect(adv.estado).toBe("aprobado");
    expect(adv.saldo_restante_usd).toBe(60);
    const liveAfterCreate = calculateAccountBalances(
      await dp.listCajasCuentas(),
      await dp.listFlujoCajaMovimientos(),
      40,
    ).accounts;
    expect(liveAfterCreate.find((c) => c.id === usdAcc.id)!.saldo_actual_usd).toBe(
      usdInitial - 60,
    );

    // 2. Edit approved advance amount from $60 -> $50 -> cash account must refund $10
    const edited = await dp.updatePayrollAdvance(adv.id, {
      monto_usd: 50,
      motivo: "Emergencia ajustada",
    });
    expect(edited.monto_usd).toBe(50);
    expect(edited.saldo_restante_usd).toBe(50);
    const liveAfterEdit = calculateAccountBalances(
      await dp.listCajasCuentas(),
      await dp.listFlujoCajaMovimientos(),
      40,
    ).accounts;
    expect(liveAfterEdit.find((c) => c.id === usdAcc.id)!.saldo_actual_usd).toBe(
      usdInitial - 50,
    );

    // 3. First payroll period defaults to full remaining balance ($50), then admin flexibly adjusts to $20
    const period1 = await dp.createPayrollPeriod({
      tipo_periodo: "semanal",
      fecha_inicio: "2026-11-18",
      fecha_fin: "2026-11-24",
      colaborador_ids: [targetProf.id],
      creada_por: "usr-owner",
    });
    const dets1 = await dp.listPayrollDetails(period1.id);
    expect(dets1[0].adelantos_usd).toBe(50);

    // Clamp guard: attempting to discount more than owed ($90) clamps to $50
    const clamped = await dp.updatePayrollDetail(dets1[0].id, {
      adelantos_usd: 90,
      adelantos_override_usd: 90,
    });
    expect(clamped.adelantos_usd).toBe(50);

    // Flexible partial discount: admin chooses $20 for this cut
    const partial = await dp.updatePayrollDetail(dets1[0].id, {
      adelantos_usd: 20,
      adelantos_override_usd: 20,
    });
    expect(partial.adelantos_usd).toBe(20);

    await dp.updatePayrollPeriod(period1.id, { estado: "aprobada", aprobada_por: "usr-owner" });
    await dp.disbursePayroll({
      periodId: period1.id,
      cajaOrigenId: usdAcc.id,
      moneda: "USD",
      tasa: 40,
      operadorId: "usr-owner",
    });

    const advAfterP1 = (await dp.listPayrollAdvances(targetProf.id)).find((a) => a.id === adv.id)!;
    expect(advAfterP1.estado).toBe("aprobado");
    expect(advAfterP1.saldo_restante_usd).toBe(30);
    expect(advAfterP1.descuentos).toHaveLength(1);

    // Cannot edit amount below already discounted ($20)
    await expect(dp.updatePayrollAdvance(adv.id, { monto_usd: 15 })).rejects.toThrow(/ya descontado/i);
    // Cannot delete approved advance
    await expect(dp.deletePayrollAdvance(adv.id)).rejects.toThrow(/pendientes o rechazados/i);

    // 4. Deleting period1 restores the $20 partial discount back to $50
    await dp.deletePayrollPeriod(period1.id);
    const advAfterDelete = (await dp.listPayrollAdvances(targetProf.id)).find((a) => a.id === adv.id)!;
    expect(advAfterDelete.saldo_restante_usd).toBe(50);
    expect(advAfterDelete.estado).toBe("aprobado");

    // 5. Deleting unapproved (pendiente / rechazado) advances succeeds cleanly
    const pendingAdv = await dp.createPayrollAdvance({
      colaborador_id: targetProf.id,
      monto_usd: 25,
      motivo: "Solicitud temporal",
    });
    expect(pendingAdv.estado).toBe("pendiente");
    await dp.deletePayrollAdvance(pendingAdv.id);
    expect((await dp.listPayrollAdvances(targetProf.id)).some((a) => a.id === pendingAdv.id)).toBe(
      false,
    );

    const rejectedAdv = await dp.createPayrollAdvance({
      colaborador_id: targetProf.id,
      monto_usd: 15,
      motivo: "Rechazado",
    });
    await dp.updatePayrollAdvance(rejectedAdv.id, { estado: "rechazado" });
    await expect(
      dp.updatePayrollAdvance(rejectedAdv.id, { monto_usd: 20 }),
    ).rejects.toThrow(/rechazado/i);
    await dp.deletePayrollAdvance(rejectedAdv.id);
    expect((await dp.listPayrollAdvances(targetProf.id)).some((a) => a.id === rejectedAdv.id)).toBe(
      false,
    );
  });

  it("builds plain-language role-ordered compensation breakdown rows and category subtitles", async () => {
    const { buildCompensationBreakdownRows, getCompensationSummarySubtitle } = await import(
      "@/lib/domain/payroll"
    );

    // Collector percentage + bonuses ordered before sales
    const collectorRows = buildCompensationBreakdownRows("cobrador", {
      baseSalaryUsd: 50,
      salesCommissionType: "none",
      salesCommissionValue: 0,
      collectionsCommissionType: "percentage",
      collectionsCommissionValue: 5,
      closedOrderBonusUsd: 3,
      collectionVolumeThresholdUsd: 500,
      collectionVolumeBonusUsd: 25,
      bppBonusThreshold: 85,
      bppBonusUsd: 20,
    });
    expect(collectorRows.map((r) => `${r.label}: ${r.value}`)).toEqual([
      "Comisión de cobranza: 5%",
      "Pedido cobrado: +$3.00 / pedido",
      "Meta de cobro ($500 o más): +$25.00",
      "Cobro puntual (85% o más): +$20.00",
    ]);
    expect(collectorRows.map((r) => r.tableText)).toEqual([
      "5%",
      "+$3.00 por pedido cobrado",
      "+$25.00 por meta de cobro ($500 o más)",
      "+$20.00 por cobro puntual (85% o más)",
    ]);
    expect(
      getCompensationSummarySubtitle(
        {
          baseSalaryUsd: 50,
          salesCommissionType: "none",
          salesCommissionValue: 0,
          collectionsCommissionType: "percentage",
          collectionsCommissionValue: 5,
          bppBonusThreshold: 85,
          bppBonusUsd: 20,
        },
        collectorRows,
        true,
      ),
    ).toBe("Base + comisiones y bonos");

    // Promoter preserves sub-cent package precision ($0.025) and orders sales first
    const promoterRows = buildCompensationBreakdownRows("promotor", {
      baseSalaryUsd: 0,
      salesCommissionType: "fixed_per_package",
      salesCommissionValue: 0.025,
      collectionsCommissionType: "none",
      collectionsCommissionValue: 0,
      newClientBonusUsd: 5,
    });
    expect(promoterRows.map((r) => `${r.label}: ${r.value}`)).toEqual([
      "Comisión de ventas: $0.025 / unidad",
      "Cliente nuevo: +$5.00 / cliente",
    ]);
    expect(
      getCompensationSummarySubtitle(
        {
          baseSalaryUsd: 0,
          salesCommissionType: "fixed_per_package",
          salesCommissionValue: 0.025,
          collectionsCommissionType: "none",
          collectionsCommissionValue: 0,
          newClientBonusUsd: 5,
        },
        promoterRows,
        true,
      ),
    ).toBe("Solo comisiones y bonos");

    // Supervisor uses "Pedido cerrado" and prioritizes reactivated/closed bonuses
    const supervisorRows = buildCompensationBreakdownRows("supervisor", {
      baseSalaryUsd: 80,
      salesCommissionType: "none",
      salesCommissionValue: 0,
      collectionsCommissionType: "percentage",
      collectionsCommissionValue: 3,
      reactivatedClientBonusUsd: 5,
      closedOrderBonusUsd: 2,
    });
    expect(supervisorRows.map((r) => `${r.label}: ${r.value}`)).toEqual([
      "Comisión de cobranza: 3%",
      "Cliente reactivado: +$5.00 / cliente",
      "Pedido cerrado: +$2.00 / pedido",
    ]);

    // Fixed salary & unconfigured subtitles
    expect(
      getCompensationSummarySubtitle(
        {
          baseSalaryUsd: 200,
          salesCommissionType: "none",
          salesCommissionValue: 0,
          collectionsCommissionType: "none",
          collectionsCommissionValue: 0,
        },
        [],
        true,
      ),
    ).toBe("Solo sueldo fijo · sin comisiones ni bonos");
    expect(getCompensationSummarySubtitle(undefined, [], true)).toBe(
      "Sin configurar · toca para definir",
    );
    expect(getCompensationSummarySubtitle(undefined, [], false)).toBe("Sin configurar");
  });
});
