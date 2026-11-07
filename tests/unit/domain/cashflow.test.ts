import { describe, it, expect } from "vitest";
import {
  calculateAccountBalances,
  calculatePayableBalance,
  filterCashMovements,
  formatCashCategoryLabel,
  parseVenezuelanNumber,
  validateCashMovement,
  validateSupplierPayment,
} from "@/lib/domain/cashflow";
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
    expect(formatCashCategoryLabel("otro")).toBe("Otro Gasto");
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
      fecha_emision: "2026-11-01T00:00:00Z",
      fecha_vencimiento: "2026-11-20T00:00:00Z",
      estado: "pendiente",
      registrado_por: "admin-1",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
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
});
