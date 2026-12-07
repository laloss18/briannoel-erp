import { beforeEach, describe, expect, it } from "vitest";
import { MockDataProvider } from "@/lib/data/mock-provider";
import type { DevolucionInput } from "@/lib/data/provider";

describe("Returns Domain and Provider Logic", () => {
  let provider: MockDataProvider;

  beforeEach(() => {
    provider = new MockDataProvider();
  });

  it("registers return in merchandise (cambio) without modifying order debt", async () => {
    const clients = await provider.listClientes();
    const client = clients[0];

    const order = await provider.createPedido({
      cliente_id: client.id,
      tipo_venta: "credito",
      cantidad: 10,
      dias_credito: 15,
      precio_unitario_usd: 2,
      promotor_id: client.user_id,
      supervisor_id: client.user_id,
    });

    // Mark as delivered
    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: client.user_id,
    });

    const initialTotal = order.monto_total_usd; // $20

    const returnInput: DevolucionInput = {
      pedido_id: order.id,
      cliente_id: client.id,
      registrado_por: client.user_id,
      cantidad: 2,
      motivo: "dano",
      tipo_resolucion: "mercancia",
      ajusta_stock: true,
      ajusta_deuda: false,
      monto_ajuste_usd: 0,
    };

    const dev = await provider.createDevolucion(returnInput);

    expect(dev.tipo_resolucion).toBe("mercancia");
    expect(dev.ajusta_deuda).toBe(false);

    // Verify order total was NOT altered
    const orders = await provider.listPedidos();
    const updatedOrder = orders.find((o) => o.id === order.id);
    expect(updatedOrder?.monto_total_usd).toBe(initialTotal);
    expect(updatedOrder?.incluye_devolucion).toBe(true);

    // Verify stock movement
    const stock = await provider.listStock();
    const stockMov = stock.find((s) => s.pedido_id === order.id && s.tipo_movimiento === "devolucion");
    expect(stockMov).toBeDefined();
    expect(stockMov?.cantidad).toBe(2);
  });

  it("registers return in money with debt discount and reduces order total", async () => {
    const clients = await provider.listClientes();
    const client = clients[0];

    const order = await provider.createPedido({
      cliente_id: client.id,
      tipo_venta: "credito",
      cantidad: 10,
      dias_credito: 15,
      precio_unitario_usd: 2,
      promotor_id: client.user_id,
      supervisor_id: client.user_id,
    });

    await provider.cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: client.user_id,
    });

    const returnInput: DevolucionInput = {
      pedido_id: order.id,
      cliente_id: client.id,
      registrado_por: client.user_id,
      cantidad: 3,
      motivo: "rechazo",
      tipo_resolucion: "dinero",
      destino_dinero: "ajuste_deuda",
      ajusta_stock: true,
      ajusta_deuda: true,
      monto_ajuste_usd: 6, // 3 * $2
    };

    await provider.createDevolucion(returnInput);

    const orders = await provider.listPedidos();
    const updatedOrder = orders.find((o) => o.id === order.id);
    // 20 - 6 = 14
    expect(updatedOrder?.monto_total_usd).toBe(14);
    expect(updatedOrder?.incluye_devolucion).toBe(true);
  });

  it("registers return in money credited to customer wallet", async () => {
    const clients = await provider.listClientes();
    const client = clients[0];
    const initialWallet = client.saldo_a_favor_usd;

    const order = await provider.createPedido({
      cliente_id: client.id,
      tipo_venta: "credito",
      cantidad: 5,
      dias_credito: 15,
      precio_unitario_usd: 2,
      promotor_id: client.user_id,
      supervisor_id: client.user_id,
    });

    const returnInput: DevolucionInput = {
      pedido_id: order.id,
      cliente_id: client.id,
      registrado_por: client.user_id,
      cantidad: 2,
      motivo: "dano",
      tipo_resolucion: "dinero",
      destino_dinero: "billetera",
      ajusta_stock: true,
      ajusta_deuda: false,
      monto_ajuste_usd: 4,
    };

    await provider.createDevolucion(returnInput);

    const updatedClient = await provider.getCliente(client.id);
    expect(updatedClient?.saldo_a_favor_usd).toBe((initialWallet ?? 0) + 4);
  });
});
