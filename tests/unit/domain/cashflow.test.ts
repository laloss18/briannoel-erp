import { describe, it, expect } from "vitest";
import {
  calculateAccountBalances,
  calculateInstallmentProgress,
  calculatePayableBalance,
  filterCashMovements,
  formatCashCategoryLabel,
  groupMovementsByDate,
  parseVenezuelanNumber,
  summarizePendingCommitments,
  validateCashMovement,
  validateSupplierPayment,
} from "@/lib/domain/cashflow";
import { createCuentaPorPagarInState } from "@/lib/data/mock/cashflow";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  SupplierPayment,
} from "@/types";

describe("Cash Flow Domain Engine (ADR-42, UJ-07)", () => {
  const mockAccounts: CashAccount[] = [
    {
      id: "acc-usd-vault",
      nombre: "Caja Fuerte USD",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 1000,
      saldo_actual_ves: 40000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "acc-ves-route",
      nombre: "Caja Efectivo Bs (Ruta)",
      tipo: "efectivo_ves",
      moneda: "VES",
      saldo_actual_usd: 100,
      saldo_actual_ves: 4000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "acc-bank-ves",
      nombre: "Banesco Pago Móvil",
      tipo: "banco_ves",
      moneda: "VES",
      saldo_actual_usd: 500,
      saldo_actual_ves: 20000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  const mockMovements: CashFlowMovement[] = [
    {
      id: "mov-1",
      caja_cuenta_id: "acc-usd-vault",
      tipo: "ingreso",
      categoria: "cobro_pedido",
      monto: 200,
      moneda: "USD",
      monto_usd: 200,
      tasa_aplicada: 40,
      estado: "aprobado",
      registrado_por: "sup-1",
      fecha: "2026-11-01T10:00:00Z",
      created_at: "2026-11-01T10:00:00Z",
      updated_at: "2026-11-01T10:00:00Z",
    },
    {
      id: "mov-2",
      caja_cuenta_id: "acc-usd-vault",
      tipo: "egreso",
      categoria: "combustible",
      monto: 50,
      moneda: "USD",
      monto_usd: 50,
      tasa_aplicada: 40,
      estado: "aprobado",
      registrado_por: "sup-1",
      fecha: "2026-11-01T11:00:00Z",
      created_at: "2026-11-01T11:00:00Z",
      updated_at: "2026-11-01T11:00:00Z",
    },
    {
      id: "mov-3",
      caja_cuenta_id: "acc-ves-route",
      caja_destino_id: "acc-bank-ves",
      tipo: "transferencia",
      categoria: "ajuste",
      monto: 1000,
      moneda: "VES",
      monto_usd: 25,
      tasa_aplicada: 40,
      estado: "aprobado",
      registrado_por: "admin-1",
      fecha: "2026-11-01T14:00:00Z",
      created_at: "2026-11-01T14:00:00Z",
      updated_at: "2026-11-01T14:00:00Z",
    },
    {
      id: "mov-pending",
      caja_cuenta_id: "acc-usd-vault",
      tipo: "egreso",
      categoria: "viaticos",
      monto: 40,
      moneda: "USD",
      monto_usd: 40,
      tasa_aplicada: 40,
      estado: "pendiente_aprobacion",
      registrado_por: "sup-1",
      fecha: "2026-11-01T16:00:00Z",
      created_at: "2026-11-01T16:00:00Z",
      updated_at: "2026-11-01T16:00:00Z",
    },
    {
      id: "mov-rejected",
      caja_cuenta_id: "acc-usd-vault",
      tipo: "egreso",
      categoria: "mantenimiento",
      monto: 150,
      moneda: "USD",
      monto_usd: 150,
      tasa_aplicada: 40,
      estado: "rechazado",
      registrado_por: "sup-1",
      fecha: "2026-11-01T17:00:00Z",
      created_at: "2026-11-01T17:00:00Z",
      updated_at: "2026-11-01T17:00:00Z",
    },
  ];

  it("calculates live account balances from approved movements and ignores pending/rejected", () => {
    // Initial balances at start: Vault USD has 1000, VES Route has 4000 Bs (100 USD), Bank has 20000 Bs (500 USD).
    // Movements:
    // Vault: +200 USD (mov-1), -50 USD (mov-2) => net +150 USD. New total = 1150 USD.
    // VES Route: -1000 VES (mov-3) => 3000 VES (75 USD).
    // Bank: +1000 VES (mov-3) => 21000 VES (525 USD).
    // mov-pending (40 USD) and mov-rejected (150 USD) must NOT affect confirmed liquid balances.
    const result = calculateAccountBalances(mockAccounts, mockMovements, 40);

    const vault = result.accounts.find((a) => a.id === "acc-usd-vault");
    expect(vault?.saldo_actual_usd).toBe(1150);
    expect(vault?.saldo_actual_ves).toBe(46000);

    const routeBs = result.accounts.find((a) => a.id === "acc-ves-route");
    expect(routeBs?.saldo_actual_ves).toBe(3000);
    expect(routeBs?.saldo_actual_usd).toBe(75);

    const bank = result.accounts.find((a) => a.id === "acc-bank-ves");
    expect(bank?.saldo_actual_ves).toBe(21000);
    expect(bank?.saldo_actual_usd).toBe(525);

    // Consolidated metrics
    expect(result.consolidatedTotalUsd).toBe(1150 + 75 + 525);
    expect(result.pendingExpensesCount).toBe(1);
    expect(result.pendingExpensesTotalUsd).toBe(40);
  });

  it("filters movements by account, type, category, and approval status", () => {
    const expensesOnly = filterCashMovements(mockMovements, { tipo: "egreso" });
    expect(expensesOnly).toHaveLength(3); // mov-2, mov-pending, mov-rejected

    const pendingOnly = filterCashMovements(mockMovements, { estado: "pendiente_aprobacion" });
    expect(pendingOnly).toHaveLength(1);
    expect(pendingOnly[0].id).toBe("mov-pending");

    const vaultOnly = filterCashMovements(mockMovements, { accountId: "acc-usd-vault" });
    expect(vaultOnly).toHaveLength(4);

    const combustibleOnly = filterCashMovements(mockMovements, { categoria: "combustible" });
    expect(combustibleOnly).toHaveLength(1);
  });

  it("translates movement categories to user-friendly Spanish labels", () => {
    expect(formatCashCategoryLabel("combustible")).toBe("Combustible");
    expect(formatCashCategoryLabel("viaticos")).toBe("Viáticos / Alimentación");
    expect(formatCashCategoryLabel("cobro_pedido")).toBe("Cobro de Pedido");
    expect(formatCashCategoryLabel("mantenimiento")).toBe("Mantenimiento Vehicular");
    expect(formatCashCategoryLabel("nomina")).toBe("Pago de Nómina");
    expect(formatCashCategoryLabel("reembolso")).toBe("Reembolsos");
    expect(formatCashCategoryLabel("otro")).toBe("Otro Egreso");
  });

  it("validates cash movement inputs correctly", () => {
    const invalidZero = validateCashMovement({
      caja_cuenta_id: "acc-usd-vault",
      tipo: "egreso",
      categoria: "combustible",
      monto: 0,
      moneda: "USD",
    });
    expect(invalidZero.isValid).toBe(false);
    expect(invalidZero.error).toMatch(/mayor a cero/i);

    const invalidSameAccount = validateCashMovement({
      caja_cuenta_id: "acc-usd-vault",
      caja_destino_id: "acc-usd-vault",
      tipo: "transferencia",
      categoria: "ajuste",
      monto: 50,
      moneda: "USD",
    });
    expect(invalidSameAccount.isValid).toBe(false);
    expect(invalidSameAccount.error).toMatch(/diferente/i);

    const valid = validateCashMovement({
      caja_cuenta_id: "acc-usd-vault",
      tipo: "egreso",
      categoria: "combustible",
      monto: 45.5,
      moneda: "USD",
    });
    expect(valid.isValid).toBe(true);
    expect(valid.error).toBeNull();
  });

  it("calculates accounts payable balances and transitions status properly", () => {
    const futureDue = new Date(Date.now() + 14 * 86_400_000).toISOString();
    const pastIssue = new Date(Date.now() - 5 * 86_400_000).toISOString();
    const mockPayable: AccountPayable = {
      id: "cxp-100",
      proveedor_id: "prv-1",
      concepto: "Harina de Trigo",
      monto_total: 1000,
      moneda: "USD",
      monto_total_usd: 1000,
      monto_pagado_usd: 0,
      saldo_pendiente_usd: 1000,
      tasa_aplicada: 40,
      fecha_emision: pastIssue,
      fecha_vencimiento: futureDue,
      estado: "pendiente",
      registrado_por: "admin-1",
      created_at: pastIssue,
      updated_at: pastIssue,
    };

    // 1. No payments -> pendiente
    const resInitial = calculatePayableBalance(mockPayable, []);
    expect(resInitial.monto_pagado_usd).toBe(0);
    expect(resInitial.saldo_pendiente_usd).toBe(1000);
    expect(resInitial.estado).toBe("pendiente");

    // 2. Partial payment -> pagando
    const payment1: SupplierPayment = {
      id: "pay-1",
      cuenta_por_pagar_id: "cxp-100",
      caja_cuenta_id: "acc-usd-vault",
      movimiento_flujo_id: "mov-p1",
      monto: 400,
      moneda: "USD",
      monto_usd: 400,
      tasa_aplicada: 40,
      fecha: "2026-11-02T10:00:00Z",
      registrado_por: "admin-1",
      created_at: "2026-11-02T10:00:00Z",
    };
    const resPartial = calculatePayableBalance(mockPayable, [payment1]);
    expect(resPartial.monto_pagado_usd).toBe(400);
    expect(resPartial.saldo_pendiente_usd).toBe(600);
    expect(resPartial.estado).toBe("pagando");

    // 3. Full payment -> pagado
    const payment2: SupplierPayment = {
      id: "pay-2",
      cuenta_por_pagar_id: "cxp-100",
      caja_cuenta_id: "acc-usd-vault",
      movimiento_flujo_id: "mov-p2",
      monto: 600,
      moneda: "USD",
      monto_usd: 600,
      tasa_aplicada: 40,
      fecha: "2026-11-05T10:00:00Z",
      registrado_por: "admin-1",
      created_at: "2026-11-05T10:00:00Z",
    };
    const resFull = calculatePayableBalance(mockPayable, [payment1, payment2]);
    expect(resFull.monto_pagado_usd).toBe(1000);
    expect(resFull.saldo_pendiente_usd).toBe(0);
    expect(resFull.estado).toBe("pagado");
  });

  it("validates supplier payment amount against outstanding balance", () => {
    const mockPayable: AccountPayable = {
      id: "cxp-100",
      proveedor_id: "prv-1",
      concepto: "Harina",
      monto_total: 500,
      moneda: "USD",
      monto_total_usd: 500,
      monto_pagado_usd: 200,
      saldo_pendiente_usd: 300,
      tasa_aplicada: 40,
      fecha_emision: "2026-11-01T00:00:00Z",
      fecha_vencimiento: "2026-11-20T00:00:00Z",
      estado: "pagando",
      registrado_por: "admin-1",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    };

    expect(validateSupplierPayment(mockPayable, 0).isValid).toBe(false);
    expect(validateSupplierPayment(mockPayable, 350).isValid).toBe(false);
    expect(validateSupplierPayment(mockPayable, 350).error).toMatch(/supera el saldo pendiente/i);
    expect(validateSupplierPayment(mockPayable, 150).isValid).toBe(true);
    expect(validateSupplierPayment(mockPayable, 300).isValid).toBe(true);
  });

  it("formats custom dynamic categories properly", () => {
    const customCats: CashCategory[] = [
      {
        id: "cat-peajes",
        nombre: "Peajes y Estacionamiento",
        tipo: "egreso",
        es_sistema: false,
        activo: true,
        created_at: "2026-01-01T00:00:00Z",
      },
    ];

    expect(formatCashCategoryLabel("combustible")).toBe("Combustible");
    expect(formatCashCategoryLabel("reembolso_cliente")).toBe("Reembolso a Cliente");
    expect(formatCashCategoryLabel("cat-peajes", customCats)).toBe("Peajes y Estacionamiento");
    expect(formatCashCategoryLabel("desconocida")).toBe("desconocida");
  });

  it("safely parses Venezuelan and international numeric formats", () => {
    expect(parseVenezuelanNumber("987456,10")).toBe(987456.1);
    expect(parseVenezuelanNumber("987.456,10")).toBe(987456.1);
    expect(parseVenezuelanNumber("1,200.50")).toBe(1200.5);
    expect(parseVenezuelanNumber("1200.50")).toBe(1200.5);
    expect(parseVenezuelanNumber("0,00")).toBe(0);
    expect(parseVenezuelanNumber("")).toBe(0);
    expect(parseVenezuelanNumber(null)).toBe(0);
  });

  it("does not double-count opening balance or manual adjustments in calculateAccountBalances", () => {
    const testAccounts: CashAccount[] = [
      {
        id: "acc-new",
        nombre: "Nueva Cuenta Bs",
        tipo: "banco_ves",
        moneda: "VES",
        saldo_actual_usd: 100,
        saldo_actual_ves: 4000,
        activo: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];

    const testMovements: CashFlowMovement[] = [
      {
        id: "mov-init",
        caja_cuenta_id: "acc-new",
        tipo: "ingreso",
        categoria: "saldo_inicial",
        monto: 4000,
        moneda: "VES",
        monto_usd: 100,
        tasa_aplicada: 40,
        referencia: "APERTURA",
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-01-01T00:00:00Z",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "mov-ajuste",
        caja_cuenta_id: "acc-new",
        tipo: "ingreso",
        categoria: "ajuste_saldo",
        monto: 500,
        moneda: "VES",
        monto_usd: 12.5,
        tasa_aplicada: 40,
        referencia: "REAJUSTE",
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-01-01T01:00:00Z",
        created_at: "2026-01-01T01:00:00Z",
        updated_at: "2026-01-01T01:00:00Z",
      },
    ];

    const res = calculateAccountBalances(testAccounts, testMovements, 40);
    const calculatedAcc = res.accounts.find((a) => a.id === "acc-new");

    // Must remain 4000 Bs (not 4000 + 4000 + 500)
    expect(calculatedAcc?.saldo_actual_ves).toBe(4000);
    expect(calculatedAcc?.saldo_actual_usd).toBe(100);
  });

  it("groups movements by date with Hoy, Ayer, and formatted older dates newest-first", () => {
    const refDate = new Date(2026, 10, 16, 12, 0, 0); // 2026-11-16
    const sample: CashFlowMovement[] = [
      {
        id: "m-old",
        caja_cuenta_id: "acc-1",
        tipo: "egreso",
        categoria: "combustible",
        monto: 10,
        moneda: "USD",
        monto_usd: 10,
        tasa_aplicada: 40,
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-11-10T09:00:00Z",
        created_at: "2026-11-10T09:00:00Z",
        updated_at: "2026-11-10T09:00:00Z",
      },
      {
        id: "m-today",
        caja_cuenta_id: "acc-1",
        tipo: "ingreso",
        categoria: "reembolso",
        monto: 25,
        moneda: "USD",
        monto_usd: 25,
        tasa_aplicada: 40,
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-11-16T10:00:00Z",
        created_at: "2026-11-16T10:00:00Z",
        updated_at: "2026-11-16T10:00:00Z",
      },
      {
        id: "m-yesterday",
        caja_cuenta_id: "acc-1",
        tipo: "egreso",
        categoria: "viaticos",
        monto: 15,
        moneda: "USD",
        monto_usd: 15,
        tasa_aplicada: 40,
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-11-15T14:00:00Z",
        created_at: "2026-11-15T14:00:00Z",
        updated_at: "2026-11-15T14:00:00Z",
      },
    ];

    const groups = groupMovementsByDate(sample, refDate, "acc-1");
    expect(groups).toHaveLength(3);
    expect(groups[0].label).toBe("Hoy");
    expect(groups[0].movements[0].id).toBe("m-today");
    expect(groups[0].totalIngresosUsd).toBe(25);
    expect(groups[0].totalIngresosCuenta).toBe(25);
    expect(groups[1].label).toBe("Ayer");
    expect(groups[1].movements[0].id).toBe("m-yesterday");
    expect(groups[1].totalEgresosUsd).toBe(15);
    expect(groups[1].totalEgresosCuenta).toBe(15);
    expect(groups[2].label).toBe("10 Nov 2026");
    expect(groups[2].movements[0].id).toBe("m-old");
    expect(groups[2].totalEgresosUsd).toBe(10);
  });

  it("calculates installment progress from paymentsCount and monto_pagado_usd", () => {
    const payable: AccountPayable = {
      id: "cxp-cuotas",
      proveedor_id: "",
      tipo: "egreso",
      contraparte_tipo: "tercero",
      contraparte_nombre: "Almacén Central",
      concepto: "Compra de empaques",
      monto_total: 300,
      moneda: "USD",
      monto_total_usd: 300,
      monto_pagado_usd: 100,
      saldo_pendiente_usd: 200,
      tasa_aplicada: 40,
      numero_cuotas: 3,
      frecuencia_cuotas: "quincenal",
      fecha_emision: "2026-11-01T00:00:00Z",
      fecha_vencimiento: "2026-12-15T00:00:00Z",
      estado: "pagando",
      registrado_por: "admin-1",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    };

    const progress = calculateInstallmentProgress(payable, 1);
    expect(progress.totalCuotas).toBe(3);
    expect(progress.cuotasPagadas).toBe(1);
    expect(progress.proximaCuotaNumero).toBe(2);
    expect(progress.montoPorCuotaUsd).toBe(100);
    expect(progress.progresoPct).toBe(33);
  });

  it("summarizes pending commitments separating payables vs receivables and sorting overdue first", () => {
    const items: AccountPayable[] = [
      {
        id: "cxp-paid",
        proveedor_id: "prv-1",
        tipo: "egreso",
        concepto: "Liquidada",
        monto_total: 200,
        moneda: "USD",
        monto_total_usd: 200,
        monto_pagado_usd: 200,
        saldo_pendiente_usd: 0,
        tasa_aplicada: 40,
        fecha_emision: "2026-10-01T00:00:00Z",
        fecha_vencimiento: "2026-10-15T00:00:00Z",
        estado: "pagado",
        registrado_por: "admin-1",
        created_at: "2026-10-01T00:00:00Z",
        updated_at: "2026-10-15T00:00:00Z",
      },
      {
        id: "cxp-receivable",
        proveedor_id: "",
        tipo: "ingreso",
        contraparte_nombre: "Carlos Chofer",
        concepto: "Préstamo de ruta",
        monto_total: 120,
        moneda: "USD",
        monto_total_usd: 120,
        monto_pagado_usd: 20,
        saldo_pendiente_usd: 100,
        tasa_aplicada: 40,
        numero_cuotas: 3,
        fecha_emision: "2026-11-01T00:00:00Z",
        fecha_vencimiento: "2026-11-25T00:00:00Z",
        estado: "pagando",
        registrado_por: "admin-1",
        created_at: "2026-11-01T00:00:00Z",
        updated_at: "2026-11-01T00:00:00Z",
      },
      {
        id: "cxp-overdue",
        proveedor_id: "prv-1",
        tipo: "egreso",
        concepto: "Factura vencida",
        monto_total: 400,
        moneda: "USD",
        monto_total_usd: 400,
        monto_pagado_usd: 150,
        saldo_pendiente_usd: 250,
        tasa_aplicada: 40,
        numero_cuotas: 2,
        fecha_emision: "2026-10-10T00:00:00Z",
        fecha_vencimiento: "2026-11-01T00:00:00Z",
        estado: "vencido",
        registrado_por: "admin-1",
        created_at: "2026-10-10T00:00:00Z",
        updated_at: "2026-10-10T00:00:00Z",
      },
    ];

    const summary = summarizePendingCommitments(items);
    expect(summary.items.map((i) => i.id)).toEqual(["cxp-overdue", "cxp-receivable"]);
    expect(summary.totalPorPagarUsd).toBe(250);
    expect(summary.totalPorCobrarUsd).toBe(100);
    expect(summary.overdueCount).toBe(1);
  });

  it("creates initial CashFlowMovement and SupplierPayment when credit payable includes inicial_usd > 0", async () => {
    const ctx = {
      cuentasPorPagar: [],
      flujoCaja: [],
      pagosProveedores: [],
    } as unknown as Parameters<typeof createCuentaPorPagarInState>[0];

    const created = await createCuentaPorPagarInState(ctx, {
      contraparte_tipo: "tercero",
      contraparte_nombre: "Distribuidora Norte",
      tipo: "egreso",
      categoria: "compra_mercancia",
      numero_cuotas: 3,
      frecuencia_cuotas: "quincenal",
      numero_factura: "FAC-501",
      concepto: "Insumos de empaque",
      monto_total: 300,
      moneda: "USD",
      tasa_aplicada: 40,
      fecha_vencimiento: "2026-12-15",
      registrado_por: "admin-1",
      condicion_pago: "credito",
      inicial_usd: 100,
      caja_cuenta_id: "acc-usd-vault",
    });

    expect(created.estado).toBe("pagando");
    expect(created.monto_pagado_usd).toBe(100);
    expect(created.saldo_pendiente_usd).toBe(200);
    expect(ctx.flujoCaja).toHaveLength(1);
    expect(ctx.flujoCaja[0]).toMatchObject({
      caja_cuenta_id: "acc-usd-vault",
      tipo: "egreso",
      monto_usd: 100,
      referencia: "FAC-501",
      cuenta_por_pagar_id: created.id,
    });
    expect(ctx.pagosProveedores).toHaveLength(1);
    expect(ctx.pagosProveedores[0]).toMatchObject({
      cuenta_por_pagar_id: created.id,
      monto_usd: 100,
      movimiento_flujo_id: ctx.flujoCaja[0].id,
    });
  });

  it("debits equivalent VES on a VES account when movement is registered in USD", () => {
    const vesAccount: CashAccount = {
      id: "acc-ves-1",
      nombre: "Banesco",
      tipo: "banco_ves",
      moneda: "VES",
      saldo_actual_usd: 25,
      saldo_actual_ves: 1000,
      activo: true,
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    };

    const usdExpenseOnVesAccount: CashFlowMovement = {
      id: "mov-cross-1",
      caja_cuenta_id: "acc-ves-1",
      tipo: "egreso",
      categoria: "combustible",
      monto: 10,
      moneda: "USD",
      monto_usd: 10,
      tasa_aplicada: 40,
      estado: "aprobado",
      registrado_por: "admin-1",
      fecha: "2026-11-10T10:00:00Z",
      created_at: "2026-11-10T10:00:00Z",
      updated_at: "2026-11-10T10:00:00Z",
    };

    const summary = calculateAccountBalances([vesAccount], [usdExpenseOnVesAccount], 40);
    expect(summary.accounts[0].saldo_actual_ves).toBe(600);
    expect(summary.accounts[0].saldo_actual_usd).toBe(15);
  });
});
