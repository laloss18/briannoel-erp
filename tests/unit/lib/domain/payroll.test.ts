import { describe, expect, it } from "vitest";
import {
  calculateCollectionsCommission,
  calculatePayrollPeriodTotals,
  calculateSalesCommission,
  calculateStaffSettlement,
  generateDigitalPayStubText,
  generatePayrollPeriodCode,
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

  it("calculates collection commission with hybrid model + BPP bonus", () => {
    const collectorConfig: ProfileCompensationConfig = {
      baseSalaryUsd: 60,
      salesCommissionType: "none",
      salesCommissionValue: 0,
      collectionsCommissionType: "hybrid",
      collectionsCommissionValue: 5, // 5% of verified collections
      collectionsDailyRateUsd: 10, // $10/day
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
    // 3 worked days * $10 = $30
    // BPP 90% >= 85% = $25 bonus
    // Total = $10 + $30 + $25 = $65
    const commission = calculateCollectionsCommission(payments, "cob-1", collectorConfig, {
      periodBpp: 90,
      workedDays: 3,
    });

    expect(commission).toBe(65);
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
});
