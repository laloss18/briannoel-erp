import { describe, it, expect, beforeEach } from "vitest";
import { MockDataProvider } from "@/lib/data/mock-provider";

describe("MockDataProvider - verificarCobrosLote", () => {
  let provider: MockDataProvider;

  beforeEach(() => {
    provider = new MockDataProvider();
  });

  it("updates multiple payments in batch and returns modified count", async () => {
    const initialPayments = await provider.listCobros();
    expect(initialPayments.length).toBeGreaterThan(1);

    const idsToVerify = [initialPayments[0].id, initialPayments[1].id];
    const updatedCount = await provider.verificarCobrosLote(idsToVerify, true, "user-admin-1");

    expect(updatedCount).toBe(2);

    const updatedPayments = await provider.listCobros();
    const c1 = updatedPayments.find((c) => c.id === idsToVerify[0]);
    const c2 = updatedPayments.find((c) => c.id === idsToVerify[1]);

    expect(c1?.verificado).toBe(true);
    expect(c1?.verificado_por).toBe("user-admin-1");
    expect(c1?.verificado_at).not.toBeNull();

    expect(c2?.verificado).toBe(true);
    expect(c2?.verificado_por).toBe("user-admin-1");
    expect(c2?.verificado_at).not.toBeNull();
  });

  it("returns 0 when id list is empty", async () => {
    const updatedCount = await provider.verificarCobrosLote([], true, "user-admin-1");
    expect(updatedCount).toBe(0);
  });
});

describe("MockDataProvider - cerrarPedidoManual (ADR-38)", () => {
  let provider: MockDataProvider;

  beforeEach(() => {
    provider = new MockDataProvider();
  });

  it("allows admin/owner to manually close an order with residual balance within threshold", async () => {
    const profiles = await provider.listProfiles();
    const admin = profiles.find((p) => p.role === "admin")!;

    const customers = await provider.listClientes();
    const order = await provider.createPedido({
      cliente_id: customers[0].id,
      cantidad: 5,
      tipo_venta: "contado",
      precio_unitario_usd: 2,
    });
    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: admin.id,
    });
    await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customers[0].id,
      monto: 9.5,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      tasa_bcv: 1,
      registrado_por: admin.id,
      numero_transaccion: null,
      banco_emisor: null,
    });

    const closed = await provider.cerrarPedidoManual({
      pedido_id: order.id,
      usuario_id: admin.id,
      motivo: "Ajuste de centavos comercial",
    });

    expect(closed.estado).toBe("cerrado");
    expect(closed.deuda_estado).toBe("pagado");
    expect(closed.saldo_condonado_usd).toBe(0.5);
    expect(closed.cerrado_por).toBe(admin.id);
    expect(closed.motivo_cierre).toBe("Ajuste de centavos comercial");
  });

  it("rejects manual close when remaining balance exceeds configured threshold", async () => {
    const profiles = await provider.listProfiles();
    const admin = profiles.find((p) => p.role === "admin")!;
    const customers = await provider.listClientes();

    const order = await provider.createPedido({
      cliente_id: customers[0].id,
      cantidad: 5,
      tipo_venta: "contado",
      precio_unitario_usd: 2,
    });
    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: admin.id,
    });

    await expect(
      provider.cerrarPedidoManual({
        pedido_id: order.id,
        usuario_id: admin.id,
      }),
    ).rejects.toThrow(/supera el umbral/);
  });
});

describe("MockDataProvider - Customer Wallet (ADR-39)", () => {
  let provider: MockDataProvider;

  beforeEach(() => {
    provider = new MockDataProvider();
  });

  it("automatically credits payment overpayment to customer wallet", async () => {
    const profiles = await provider.listProfiles();
    const supervisor = profiles.find((p) => p.role === "supervisor")!;
    const customers = await provider.listClientes();
    const customer = customers[0];
    const initialWalletBalance = customer.saldo_a_favor_usd ?? 0;

    const order = await provider.createPedido({
      cliente_id: customer.id,
      cantidad: 5,
      tipo_venta: "contado",
      precio_unitario_usd: 2,
    });
    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: supervisor.id,
    });

    await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 13,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      tasa_bcv: 1,
      registrado_por: supervisor.id,
      numero_transaccion: null,
      banco_emisor: null,
    });

    const updatedOrders = await provider.listPedidos();
    const p = updatedOrders.find((item) => item.id === order.id);
    expect(p?.estado).toBe("cerrado");
    expect(p?.deuda_estado).toBe("pagado");

    const updatedCustomers = await provider.listClientes();
    const c = updatedCustomers.find((item) => item.id === customer.id);
    expect(c?.saldo_a_favor_usd).toBe(initialWalletBalance + 3);
  });

  it("filters cobros strictly by pedidoId in listCobros", async () => {
    const allCobros = await provider.listCobros();
    expect(allCobros.length).toBeGreaterThan(1);

    const firstOrderCobro = allCobros[0];
    const targetPedidoId = firstOrderCobro.pedido_id;

    const filtered = await provider.listCobros(targetPedidoId);
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((c) => c.pedido_id === targetPedidoId)).toBe(true);
  });

  it("recalculates pending balance, reopens order to entregado and restores wallet when payment is deleted", async () => {
    const profiles = await provider.listProfiles();
    const admin = profiles.find((p) => p.role === "admin")!;
    const customers = await provider.listClientes();
    const customer = customers[0];

    // Seed wallet
    const initialWallet = 5;
    customer.saldo_a_favor_usd = initialWallet;

    const order = await provider.createPedido({
      cliente_id: customer.id,
      cantidad: 5,
      tipo_venta: "credito",
      precio_unitario_usd: 2,
    });
    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: admin.id,
    });

    // Pay full order ($10) using $5 from wallet + $5 in cash USD
    const walletPayment = await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 5,
      moneda: "USD",
      metodo_pago: "saldo_a_favor",
      tasa_bcv: 1,
      registrado_por: admin.id,
      numero_transaccion: null,
      banco_emisor: null,
    });

    const cashPayment = await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 5,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      tasa_bcv: 1,
      registrado_por: admin.id,
      numero_transaccion: null,
      banco_emisor: null,
    });

    let orders = await provider.listPedidos();
    let p = orders.find((o) => o.id === order.id);
    expect(p?.monto_pagado_usd).toBe(10);
    expect(p?.estado).toBe("cerrado");
    expect(p?.deuda_estado).toBe("pagado");

    // Delete the cash payment of $5
    await provider.deleteCobro(cashPayment.id);

    orders = await provider.listPedidos();
    p = orders.find((o) => o.id === order.id);
    expect(p?.monto_pagado_usd).toBe(5);
    expect(p?.estado).toBe("entregado"); // Reopened!
    expect(p?.deuda_estado).toBe("pagando");

    // Delete the wallet payment of $5 -> should restore $5 back to customer's wallet
    await provider.deleteCobro(walletPayment.id);

    orders = await provider.listPedidos();
    p = orders.find((o) => o.id === order.id);
    expect(p?.monto_pagado_usd).toBe(0);
    expect(p?.estado).toBe("entregado");
    expect(p?.deuda_estado).toBe("pendiente");

    const refreshedCust = (await provider.listClientes()).find((c) => c.id === customer.id);
    expect(refreshedCust?.saldo_a_favor_usd).toBe(initialWallet);
  });
});

describe("MockDataProvider - Cash Flow Management (ADR-42, UJ-07)", () => {
  let provider: MockDataProvider;

  beforeEach(() => {
    provider = new MockDataProvider();
  });

  it("lists active cash accounts and initial movements", async () => {
    const accounts = await provider.listCajasCuentas();
    expect(accounts.length).toBeGreaterThanOrEqual(4);

    const movements = await provider.listFlujoCajaMovimientos();
    expect(movements.length).toBeGreaterThanOrEqual(4);
  });

  it("creates a new pending route expense, approves it, and transfers between accounts", async () => {
    const accounts = await provider.listCajasCuentas();
    const vaultUsd = accounts.find((a) => a.tipo === "efectivo_usd")!;
    const bankVes = accounts.find((a) => a.tipo === "banco_ves")!;

    // 1. Create a route expense
    const expense = await provider.createFlujoCajaMovimiento({
      caja_cuenta_id: vaultUsd.id,
      tipo: "egreso",
      categoria: "combustible",
      monto: 30,
      moneda: "USD",
      monto_usd: 30,
      tasa_aplicada: 40,
      referencia: "TEST-EXP-01",
      estado: "pendiente_aprobacion",
      registrado_por: "sup-1",
      notas: "Gasolina de prueba",
    });

    expect(expense.id).toBeDefined();
    expect(expense.estado).toBe("pendiente_aprobacion");

    // 2. Approve expense
    const approved = await provider.updateFlujoCajaEstado(expense.id, "aprobado", "owner-1");
    expect(approved.estado).toBe("aprobado");
    expect(approved.aprobado_por).toBe("owner-1");

    // 3. Transfer between accounts
    const transfer = await provider.transferirEntreCajas({
      caja_origen_id: vaultUsd.id,
      caja_destino_id: bankVes.id,
      monto: 50,
      moneda: "USD",
      tasa_aplicada: 40,
      referencia: "TRANS-TEST",
      registrado_por: "admin-1",
      notas: "Traspaso de prueba",
    });

    expect(transfer.tipo).toBe("transferencia");
    expect(transfer.caja_cuenta_id).toBe(vaultUsd.id);
    expect(transfer.caja_destino_id).toBe(bankVes.id);
    expect(transfer.monto_usd).toBe(50);
  });
});
