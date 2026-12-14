import { describe, expect, it } from "vitest";
import { MockDataProvider } from "@/lib/data/mock-provider";

describe("MockDataProvider — Prizes & Concessions flow (ADR-44)", () => {
  it("runs full lifecycle: create prize -> order with prize -> deliver -> pay -> redeem -> annul", async () => {
    const provider = new MockDataProvider();
    const owner = (await provider.listProfiles("owner"))[0];
    const supervisor = (await provider.listProfiles("supervisor"))[0];
    const customer = (await provider.listClientes())[0];
    const product = (await provider.listProductos())[0];

    const prize = await provider.createPremio({
      nombre: "Tostadora Test",
      sku: "PRZ-TST-99",
      categoria: "Cocina",
      costo_referencial_usd: 19,
      stock_inicial: 3,
      registrado_por: owner.id,
    });
    expect(prize.stock_actual).toBe(3);

    const order = await provider.createPedido({
      cliente_id: customer.id,
      tipo_venta: "credito",
      con_premio: true,
      items: [{ producto_id: product.id, cantidad: 42 }],
      promotor_id: owner.id,
      supervisor_id: supervisor.id,
    });
    expect(order.con_premio).toBe(true);
    expect(order.precio_unitario_usd).toBe(2.0);
    expect(order.monto_total_usd).toBe(84.0);

    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 84,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      numero_transaccion: null,
      banco_emisor: null,
      tasa_bcv: 42.5,
      registrado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    const redemption = await provider.canjearPremioPedido({
      pedido_id: order.id,
      premio_id: prize.id,
      cantidad: 1,
      registrado_por: supervisor.id,
    });
    expect(redemption.cantidad).toBe(1);
    expect(redemption.es_concesion).toBe(false);

    const prizesAfterRedeem = await provider.listPremios();
    expect(prizesAfterRedeem.find((p) => p.id === prize.id)?.stock_actual).toBe(2);

    // Order cannot be cancelled while redemption is active
    await expect(
      provider.cambiarEstadoPedido({
        pedido_id: order.id,
        estado: "cancelado",
        cambiado_por: owner.id,
        motivo: "Intento de cancelación",
      }),
    ).rejects.toThrow(/canjes de premio activos/i);

    // Annul redemption -> stock restored to 3
    const annulled = await provider.anularCanjePremio(
      redemption.id,
      owner.id,
      "Cambio solicitado por cliente",
    );
    expect(annulled.anulado_at).not.toBeNull();
    const prizesAfterAnnul = await provider.listPremios();
    expect(prizesAfterAnnul.find((p) => p.id === prize.id)?.stock_actual).toBe(3);
  });

  it("reverts con_premio to normal credit ($1.4285 -> $60.00) and credits overpayment to wallet", async () => {
    const provider = new MockDataProvider();
    const owner = (await provider.listProfiles("owner"))[0];
    const supervisor = (await provider.listProfiles("supervisor"))[0];
    const customer = (await provider.listClientes())[0];
    const product = (await provider.listProductos())[0];
    const initialWallet = customer.saldo_a_favor_usd ?? 0;

    const order = await provider.createPedido({
      cliente_id: customer.id,
      tipo_venta: "credito",
      con_premio: true,
      items: [{ producto_id: product.id, cantidad: 42 }],
      promotor_id: owner.id,
      supervisor_id: supervisor.id,
    });
    expect(order.monto_total_usd).toBe(84);

    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    // Customer pays $70 (partial against $84, but $10 over $60 normal price)
    await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 70,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      numero_transaccion: null,
      banco_emisor: null,
      tasa_bcv: 42.5,
      registrado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    const reverted = await provider.cambiarModalidadPremioPedido(
      order.id,
      false,
      owner.id,
      "Cliente desistió del premio",
    );
    expect(reverted.con_premio).toBe(false);
    expect(reverted.precio_unitario_usd).toBe(1.4285);
    expect(reverted.monto_total_usd).toBe(60);
    expect(reverted.monto_pagado_usd).toBe(60);
    expect(reverted.deuda_estado).toBe("pagado");

    const updatedCustomer = await provider.getCliente(customer.id);
    expect(updatedCustomer?.saldo_a_favor_usd).toBe(initialWallet + 10);
  });

  it("requires full recorded payment before marking prize delivered, and supports custom delivery date", async () => {
    const provider = new MockDataProvider();
    const owner = (await provider.listProfiles("owner"))[0];
    const supervisor = (await provider.listProfiles("supervisor"))[0];
    const customer = (await provider.listClientes())[0];
    const product = (await provider.listProductos())[0];

    const prize = await provider.createPremio({
      nombre: "Juego de Ollas Test",
      sku: "PRZ-OLL-01",
      categoria: "Hogar",
      costo_referencial_usd: 22,
      stock_inicial: 2,
      registrado_por: owner.id,
    });

    const order = await provider.createPedido({
      cliente_id: customer.id,
      tipo_venta: "credito",
      con_premio: true,
      premio_solicitado_id: prize.id,
      items: [{ producto_id: product.id, cantidad: 42 }],
      promotor_id: owner.id,
      supervisor_id: supervisor.id,
    });

    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    // Must reject while unpaid
    await expect(
      provider.canjearPremioPedido({
        pedido_id: order.id,
        premio_id: prize.id,
        cantidad: 1,
        registrado_por: supervisor.id,
        fecha_canje: "2026-12-10",
      }),
    ).rejects.toThrow(/pago total pendiente/i);

    // Register 100% payment
    await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 84,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      numero_transaccion: null,
      banco_emisor: null,
      tasa_bcv: 42.5,
      registrado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    // Now prize delivery succeeds with custom date
    const redemption = await provider.canjearPremioPedido({
      pedido_id: order.id,
      premio_id: prize.id,
      cantidad: 1,
      registrado_por: supervisor.id,
      fecha_canje: "2026-12-10",
    });

    expect(redemption.pedido_id).toBe(order.id);
    expect(redemption.fecha_canje).toBe("2026-12-10T12:00:00-04:00");
  });

  it("preserves debt-adjusting returns and payments when activating con_premio to full price", async () => {
    const provider = new MockDataProvider();
    const owner = (await provider.listProfiles("owner"))[0];
    const supervisor = (await provider.listProfiles("supervisor"))[0];
    const customer = (await provider.listClientes())[0];
    const product = (await provider.listProductos())[0];

    const order = await provider.createPedido({
      cliente_id: customer.id,
      tipo_venta: "credito",
      con_premio: false,
      descuento_usd: 5,
      items: [{ producto_id: product.id, cantidad: 42 }],
      promotor_id: owner.id,
      supervisor_id: supervisor.id,
    });
    expect(order.monto_total_usd).toBe(55); // $60 - $5 discount

    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    await provider.createDevolucion({
      pedido_id: order.id,
      cliente_id: customer.id,
      registrado_por: supervisor.id,
      cantidad: 2,
      motivo: "dano",
      tipo_resolucion: "dinero",
      destino_dinero: "ajuste_deuda",
      ajusta_stock: true,
      ajusta_deuda: true,
      monto_ajuste_usd: 4,
    });

    await provider.createCobro({
      pedido_id: order.id,
      cliente_id: customer.id,
      monto: 20,
      moneda: "USD",
      metodo_pago: "efectivo_usd",
      numero_transaccion: null,
      banco_emisor: null,
      tasa_bcv: 42.5,
      registrado_por: supervisor.id,
      supervisor_id: supervisor.id,
    });

    const activated = await provider.cambiarModalidadPremioPedido(
      order.id,
      true,
      owner.id,
      "Cliente optó por premio",
    );

    expect(activated.con_premio).toBe(true);
    expect(activated.precio_unitario_usd).toBe(2.0);
    expect(activated.subtotal_usd).toBe(84);
    expect(activated.descuento_usd).toBe(0);
    // $84 subtotal - $4 debt-adjusting return = $80 total, $20 already paid
    expect(activated.monto_total_usd).toBe(80);
    expect(activated.monto_pagado_usd).toBe(20);
    expect(activated.items?.[0]?.precio_unitario_usd).toBe(2.0);
    expect(activated.items?.[0]?.subtotal_usd).toBe(84);
  });
});
