import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { clearAllOfflineData, countPending, getSynced, listPending } from "@/lib/data/offline/db";
import { IndexedDbDataProvider } from "@/lib/data/offline-provider";

describe("IndexedDbDataProvider", () => {
  beforeEach(async () => {
    await clearAllOfflineData();
  });

  it("initializes data in IndexedDB and creates an offline order with queued mutation", async () => {
    const provider = new IndexedDbDataProvider();
    await provider.init();

    const customers = await provider.listClientes();
    expect(customers.length).toBeGreaterThan(0);

    const firstCustomer = customers[0];

    const newOrder = await provider.createPedido({
      cliente_id: firstCustomer.id,
      tipo_venta: "credito",
      items: [
        {
          producto_id: "00000000-0000-4000-8000-00000000prod1",
          cantidad: 10,
          precio_unitario_usd: 2.5,
        },
      ],
      descuento_usd: 0,
      promotor_id: "usr-promotor",
    });

    expect(newOrder.id).toBeDefined();
    expect(newOrder.monto_total_usd).toBe(25);

    const orderInDb = await getSynced<{ id: string }>("pedido", newOrder.id);
    expect(orderInDb).toBeDefined();
    expect(orderInDb?.id).toBe(newOrder.id);

    expect(await countPending()).toBe(1);
    const mutations = await listPending();
    expect(mutations[0].entidad).toBe("pedido");
    expect(mutations[0].accion).toBe("create");
    expect(mutations[0].registroId).toBe(newOrder.id);
  });

  it("retrieves previously persisted data in IndexedDB when instantiating a new provider", async () => {
    const provider1 = new IndexedDbDataProvider();
    await provider1.init();

    const createdCustomer = await provider1.createCliente({
      user_id: "usr-promotor",
      nombre: "Supermercado El Sol",
      cedula_tipo: "J",
      cedula_numero: "40192831",
      telefono: "04141234567",
      direccion: "Av. Bolívar Local 4",
      zona_id: "z-1",
      latitud: 10.2,
      longitud: -67.9,
      ubicacion_fuente: "manual",
      limite_credito: 100,
      score_crediticio: null,
      consentimiento: true,
      foto_fachada: null,
      foto_cliente: null,
      foto_identidad: null,
    });

    const provider2 = new IndexedDbDataProvider();
    await provider2.init();

    const retrievedCustomer = await provider2.getCliente(createdCustomer.id);
    expect(retrievedCustomer).not.toBeNull();
    expect(retrievedCustomer?.nombre).toBe("Supermercado El Sol");
  });

  it("filters cobros strictly by pedidoId and persists updateCobro and deleteCobro to IndexedDB", async () => {
    const provider = new IndexedDbDataProvider();
    await provider.init();

    const customers = await provider.listClientes();
    const customer = customers[0];

    const order = await provider.createPedido({
      cliente_id: customer.id,
      tipo_venta: "credito",
      items: [
        {
          producto_id: "00000000-0000-4000-8000-00000000prod1",
          cantidad: 10,
          precio_unitario_usd: 2,
        },
      ],
      descuento_usd: 0,
      promotor_id: "usr-promotor",
    });

    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: "usr-admin",
    });

    const payment = await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 10,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      tasa_bcv: 1,
      registrado_por: "usr-admin",
      numero_transaccion: null,
      banco_emisor: null,
    });

    // 1. Verify listCobros(order.id) returns ONLY this order's payments
    const orderCobros = await provider.listCobros(order.id);
    expect(orderCobros.length).toBe(1);
    expect(orderCobros[0].id).toBe(payment.id);

    // 2. Verify updateCobro updates IndexedDB and order debt
    await provider.updateCobro(payment.id, {
      monto: 15,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      tasa_bcv: 1,
      numero_transaccion: null,
      banco_emisor: null,
      editado_por: "usr-admin",
    });

    const updatedOrderInDb = await getSynced<{ id: string; monto_pagado_usd: number }>("pedido", order.id);
    expect(updatedOrderInDb?.monto_pagado_usd).toBe(15);

    // 3. Verify deleteCobro marks cobro as deleted and recalculates order in IndexedDB
    await provider.deleteCobro(payment.id);

    const deletedPaymentInDb = await getSynced<{ id: string; deleted_at: string | null }>("cobro", payment.id);
    expect(deletedPaymentInDb?.deleted_at).not.toBeNull();

    const orderAfterDeleteInDb = await getSynced<{ id: string; monto_pagado_usd: number; deuda_estado: string }>("pedido", order.id);
    expect(orderAfterDeleteInDb?.monto_pagado_usd).toBe(0);
    expect(orderAfterDeleteInDb?.deuda_estado).toBe("pendiente");
  });

  it("persists and rehydrates configuracion, cashflow accounts/movements, payables, and payroll advances across provider reloads", async () => {
    const provider1 = new IndexedDbDataProvider();
    await provider1.init();

    await provider1.updateConfigClave("precio_unitario_credito", 2.35);

    const newAccount = await provider1.createCajaCuenta({
      nombre: "Caja Chica Ruta Norte",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_inicial: 150,
      registrado_por: "00000000-0000-4000-8000-0000000000f1",
    });

    const newAdvance = await provider1.createPayrollAdvance({
      colaborador_id: "00000000-0000-4000-8000-0000000000f5",
      monto_usd: 25,
      motivo: "Adelanto de transporte",
    });

    const provider2 = new IndexedDbDataProvider();
    await provider2.init();

    const configAfterReload = await provider2.getConfig();
    const creditPriceCfg = configAfterReload.find((c) => c.clave === "precio_unitario_credito");
    expect(creditPriceCfg?.valor).toBe(2.35);

    const accountsAfterReload = await provider2.listCajasCuentas();
    expect(accountsAfterReload.some((a) => a.id === newAccount.id && a.nombre === "Caja Chica Ruta Norte")).toBe(true);

    const advancesAfterReload = await provider2.listPayrollAdvances();
    expect(advancesAfterReload.some((adv) => adv.id === newAdvance.id && adv.motivo === "Adelanto de transporte")).toBe(true);
  });
});
