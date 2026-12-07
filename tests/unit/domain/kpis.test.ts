import { describe, expect, it } from "vitest";
import {
  computeAging,
  computePreventiveAlerts,
  computeBpp,
  computePromoterDelinquency,
  computeNewAndReactivatedCustomers,
  compute7DayExpirationForecast,
  computeActiveDays,
  toDateOnly,
  type BppConfig,
} from "@/lib/domain/kpis";
import type { Customer, Payment, Order } from "@/types";

const CONFIG: BppConfig = {
  recargoMoraPct: 16,
  ventanaContadoDias: 3,
  plazoCreditoDias: 15,
  diasMora: 6,
};

function makeOrder(overrides?: Partial<Order>): Order {
  return {
    id: "p1",
    monto_total_usd: 10,
    tipo_venta: "contado",
    tipo_venta_original: "contado",
    estado: "entregado",
    deleted_at: null,
    fecha_entrega: "2025-01-15",
    fecha_vencimiento: "2025-02-15",
    cobrador_asignado_id: "c1",
    supervisor_id: "s1",
    ...overrides,
  } as Order;
}

function makePayment(overrides?: Partial<Payment>): Payment {
  return {
    id: "c1",
    pedido_id: "p1",
    fecha_cobro: "2025-01-20",
    monto: 5,
    moneda: "USD",
    verificado: true,
    ...overrides,
  } as Payment;
}

describe("computeBpp", () => {
  it("computes collection index percentage", () => {
    const orders = [makeOrder()];
    const payments = [makePayment()];
    const res = computeBpp({
      pedidos: orders,
      cobros: payments,
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-31",
      hoy: "2025-01-31",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(res.porcentajeCobrado).toBeGreaterThanOrEqual(0);
    expect(res.porcentajeCobradoTotal).toBeGreaterThanOrEqual(0);
    expect(res.ticketPromedioBase).toBeGreaterThan(0);
    expect(res.ticketPromedioTotal).toBeGreaterThan(0);
    expect(res.tasaCobroAlVencer).toBeGreaterThanOrEqual(0);
  });
});

describe("computeAging", () => {
  it("returns buckets and total at cutoff date", () => {
    const orders = [makeOrder({ fecha_vencimiento: "2025-01-20" })];
    const payments = [makePayment()];
    const res = computeAging({
      pedidos: orders,
      cobros: payments,
      corte: "2025-01-31",
      hoy: "2025-01-31",
      config: CONFIG,
    });
    expect(res.pedidos).toBeGreaterThanOrEqual(0);
    expect(res.total).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(res.buckets)).toBe(true);
  });
});

describe("computeNewAndReactivatedCustomers", () => {
  it("classifies new, reactivated (>15 days without purchase) and recurring customers", () => {
    const orders = [
      makeOrder({ fecha_pedido: "2024-12-01", cliente_id: "c1" }),
      makeOrder({ fecha_pedido: "2025-01-10", cliente_id: "c1" }),
      makeOrder({ fecha_pedido: "2025-01-20", cliente_id: "c2" }),
      makeOrder({ fecha_pedido: "2024-12-28", cliente_id: "c3" }),
      makeOrder({ fecha_pedido: "2025-01-05", cliente_id: "c3" }),
      makeOrder({ fecha_pedido: "2024-11-15", cliente_id: "c4" }),
    ];
    const customers = [
      { id: "c1", nombre: "Pedro", activo: true } as unknown as Customer,
      { id: "c2", nombre: "Maria", activo: true } as unknown as Customer,
      { id: "c3", nombre: "Juan", activo: true } as unknown as Customer,
      { id: "c4", nombre: "Ana", activo: true } as unknown as Customer,
    ];
    const res = computeNewAndReactivatedCustomers({
      clientes: customers,
      pedidos: orders,
      inicio: "2025-01-01",
      fin: "2025-01-31",
    });
    expect(res.nuevos).toBe(1);
    expect(res.reactivados).toBe(1);
  });
});

describe("computeActiveDays", () => {
  it("returns active days set for cobrador role", () => {
    const orders = [makeOrder({ fecha_entrega: "2025-01-15" })];
    const payments = [makePayment({ fecha_cobro: "2025-01-20" })];
    const days = computeActiveDays({
      pedidos: orders,
      cobros: payments,
      userId: "c1",
      rol: "cobrador",
      inicio: "2025-01-01",
      fin: "2025-01-31",
    });
    expect(days.size).toBeGreaterThanOrEqual(0);
  });
});

describe("toDateOnly", () => {
  it("extracts YYYY-MM-DD date string", () => {
    expect(toDateOnly("2025-01-15T10:30:00Z")).toBe("2025-01-15");
    expect(toDateOnly(null)).toBe("");
    expect(toDateOnly(undefined)).toBe("");
  });
});

describe("Debt and delinquency lifecycle", () => {
  it("classifies 1-15 day order as en_curso, 16-21 days as vencido, and +21 days as moroso with surcharge", () => {
    const order = makeOrder({
      id: "p-ciclo",
      tipo_venta: "credito",
      tipo_venta_original: "credito",
      fecha_entrega: "2025-01-01",
      fecha_vencimiento: "2025-01-16",
      monto_total_usd: 100,
    });

    const bppActive = computeBpp({
      pedidos: [order],
      cobros: [],
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-16",
      hoy: "2025-01-16",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(bppActive.pedidosDetalle[0].estado).toBe("en_curso");
    expect(bppActive.pedidosDetalle[0].recargoGenerado).toBe(0);

    const bppOverdue = computeBpp({
      pedidos: [order],
      cobros: [],
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-20",
      hoy: "2025-01-20",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(bppOverdue.pedidosDetalle[0].estado).toBe("vencido");
    expect(bppOverdue.pedidosDetalle[0].recargoGenerado).toBe(0);

    const bppDelinquent = computeBpp({
      pedidos: [order],
      cobros: [],
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-24",
      hoy: "2025-01-24",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(bppDelinquent.pedidosDetalle[0].estado).toBe("moroso");
    expect(bppDelinquent.pedidosDetalle[0].recargoGenerado).toBe(16);
  });
});

describe("computePromoterDelinquency", () => {
  it("groups by promoter and calculates delinquency and compliance rates", () => {
    const orders = [
      makeOrder({
        id: "p1",
        promotor_id: "prom-1",
        fecha_entrega: "2025-01-01",
        fecha_vencimiento: "2025-01-16",
        monto_total_usd: 100,
      }),
      makeOrder({
        id: "p2",
        promotor_id: "prom-1",
        fecha_entrega: "2025-01-10",
        fecha_vencimiento: "2025-01-25",
        monto_total_usd: 50,
      }),
    ];

    const res = computePromoterDelinquency({
      pedidos: orders,
      cobros: [],
      hoy: "2025-01-25",
      diasMora: 6,
    });

    expect(res).toHaveLength(1);
    expect(res[0].promotorId).toBe("prom-1");
    expect(res[0].totalPedidos).toBe(2);
    expect(res[0].pedidosMorosos).toBe(1);
    expect(res[0].pedidosAlDia).toBe(1);
    expect(res[0].tasaMoraPct).toBe(50);
    expect(res[0].tasaCumplimientoPct).toBe(50);
    expect(res[0].nivelRiesgo).toBe("alto");
  });
});

describe("compute7DayExpirationForecast", () => {
  it("projects amounts and orders in the 7-day window", () => {
    const orders = [
      makeOrder({
        id: "p1",
        fecha_vencimiento: "2025-01-22",
        monto_total_usd: 40,
        cliente_id: "cli-1",
      }),
      makeOrder({
        id: "p2",
        fecha_vencimiento: "2025-01-25",
        monto_total_usd: 60,
        cliente_id: "cli-1",
      }),
      makeOrder({
        id: "p3",
        fecha_vencimiento: "2025-02-15",
        monto_total_usd: 100,
        cliente_id: "cli-1",
      }),
    ];

    const res = compute7DayExpirationForecast({
      pedidos: orders,
      cobros: [],
      hoy: "2025-01-20",
    });

    expect(res.desde).toBe("2025-01-20");
    expect(res.hasta).toBe("2025-01-26");
    expect(res.totalPedidos).toBe(2);
    expect(res.totalUsd).toBe(100);
    expect(res.dias).toHaveLength(7);
  });
});

describe("computePreventiveAlerts", () => {
  it("detects orders expiring within 1 to 4 days with remaining balance", () => {
    const orders = [
      makeOrder({
        id: "p-urgente",
        fecha_vencimiento: "2025-01-22",
        monto_total_usd: 80,
      }),
      makeOrder({
        id: "p-lejos",
        fecha_vencimiento: "2025-01-30",
        monto_total_usd: 80,
      }),
    ];

    const alerts = computePreventiveAlerts({
      pedidos: orders,
      cobros: [],
      hoy: "2025-01-20",
    });

    expect(alerts).toHaveLength(1);
    expect(alerts[0].pedidoId).toBe("p-urgente");
    expect(alerts[0].diasRestantes).toBe(2);
    expect(alerts[0].saldoPendienteUsd).toBe(80);
  });
});

describe("computeActiveDays (supervisor client/order capture)", () => {
  it("counts days where a supervisor captured an order as promotor_id even if another supervisor delivered it", () => {
    const orders = [
      makeOrder({
        id: "p-captured-by-sup",
        promotor_id: "sup-1",
        supervisor_id: "sup-2",
        fecha_pedido: "2025-01-12T10:00:00Z",
        fecha_entrega: "2025-01-14T10:00:00Z",
      }),
      makeOrder({
        id: "p-delivered-by-sup",
        promotor_id: "prom-1",
        supervisor_id: "sup-1",
        fecha_pedido: "2025-01-15T10:00:00Z",
        fecha_entrega: "2025-01-16T10:00:00Z",
      }),
    ];

    const days = computeActiveDays({
      pedidos: orders,
      cobros: [],
      userId: "sup-1",
      rol: "supervisor",
      inicio: "2025-01-01",
      fin: "2025-01-31",
    });

    expect(days.has("2025-01-12")).toBe(true);
    expect(days.has("2025-01-15")).toBe(true);
    expect(days.has("2025-01-16")).toBe(true);
  });
});
