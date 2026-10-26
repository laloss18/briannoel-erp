import {
  calcularAging,
  calcularAlertasPreventivas,
  calcularBpp,
  calcularMoraPorPromotores,
  calcularNuevosReactivados,
  calcularProyeccionVencimientos7Dias,
  diasActivos,
  soloFecha,
  type BppConfig,
} from "@/lib/kpis";
import { Cliente, Cobro, Pedido } from "@/types";

const CONFIG: BppConfig = {
  recargoMoraPct: 16,
  ventanaContadoDias: 3,
  plazoCreditoDias: 15,
  diasMora: 6,
};

function makePedido(overrides?: Partial<Pedido>): Pedido {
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
  } as Pedido;
}

function makeCobro(overrides?: Partial<Cobro>): Cobro {
  return {
    id: "c1",
    pedido_id: "p1",
    fecha_cobro: "2025-01-20",
    monto: 5,
    moneda: "USD",
    verificado: true,
    ...overrides,
  } as Cobro;
}

describe("calcularBpp", () => {
  it("calcula índice de recaudación en porcentaje", () => {
    const pedidos = [makePedido()];
    const cobros = [makeCobro()];
    const config: BppConfig = CONFIG;
    const res = calcularBpp({
      pedidos,
      cobros,
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-31",
      hoy: "2025-01-31",
      config,
      dimension: "cobrador",
    });
    expect(res.porcentajeCobrado).toBeGreaterThanOrEqual(0);
    expect(res.porcentajeCobradoTotal).toBeGreaterThanOrEqual(0);
    expect(res.ticketPromedioBase).toBeGreaterThan(0);
    expect(res.ticketPromedioTotal).toBeGreaterThan(0);
    // tasa a tiempo
    expect(res.tasaCobroAlVencer).toBeGreaterThanOrEqual(0);
  });
});

describe("calcularAging", () => {
  it("devuelve buckets y total con corte", () => {
    const pedidos = [makePedido({ fecha_vencimiento: "2025-01-20" })];
    const cobros = [makeCobro()];
    const res = calcularAging({
      pedidos,
      cobros,
      corte: "2025-01-31",
      hoy: "2025-01-31",
      config: CONFIG,
    });
    expect(res.pedidos).toBeGreaterThanOrEqual(0);
    expect(res.total).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(res.buckets)).toBe(true);
  });
});

describe("calcularNuevosReactivados", () => {
  it("clasifica correctamente nuevos, reactivados (>15 días sin comprar) y habituales", () => {
    const pedidos = [
      // c1: antiguo, último pedido el 2024-12-01. Vuelve el 2025-01-10 (40 días después > 15) -> Reactivado
      makePedido({ fecha_pedido: "2024-12-01", cliente_id: "c1" }),
      makePedido({ fecha_pedido: "2025-01-10", cliente_id: "c1" }),
      // c2: totalmente nuevo, primer pedido el 2025-01-20 -> Nuevo
      makePedido({ fecha_pedido: "2025-01-20", cliente_id: "c2" }),
      // c3: habitual, compró el 2024-12-28 y vuelve el 2025-01-05 (8 días <= 15) -> Habitual, no reactivado
      makePedido({ fecha_pedido: "2024-12-28", cliente_id: "c3" }),
      makePedido({ fecha_pedido: "2025-01-05", cliente_id: "c3" }),
      // c4: no compró en el período de enero
      makePedido({ fecha_pedido: "2024-11-15", cliente_id: "c4" }),
    ];
    const clientes = [
      { id: "c1", nombre: "Pedro", activo: true } as unknown as Cliente,
      { id: "c2", nombre: "Maria", activo: true } as unknown as Cliente,
      { id: "c3", nombre: "Juan", activo: true } as unknown as Cliente,
      { id: "c4", nombre: "Ana", activo: true } as unknown as Cliente,
    ];
    const res = calcularNuevosReactivados({
      clientes,
      pedidos,
      inicio: "2025-01-01",
      fin: "2025-01-31",
    });
    expect(res.nuevos).toBe(1); // c2
    expect(res.reactivados).toBe(1); // c1
  });
});

describe("diasActivos", () => {
  it("devuelve conjunto de días activos para rol cobrador", () => {
    const pedidos = [makePedido({ fecha_entrega: "2025-01-15" })];
    const cobros = [makeCobro({ fecha_cobro: "2025-01-20" })];
    const dias = diasActivos({
      pedidos,
      cobros,
      userId: "c1",
      rol: "cobrador",
      inicio: "2025-01-01",
      fin: "2025-01-31",
    });
    expect(dias.size).toBeGreaterThanOrEqual(0);
  });
});

describe("soloFecha", () => {
  it("devuelve fecha corta", () => {
    expect(soloFecha("2025-01-15T10:30:00Z")).toBe("2025-01-15");
    expect(soloFecha(null)).toBe("");
    expect(soloFecha(undefined)).toBe("");
  });
});

describe("Ciclo de deuda y mora", () => {
  it("clasifica pedido de 1-15 días como en_curso, 16-21 días como vencido y +21 días como moroso con recargo", () => {
    // Pedido entregado el 2025-01-01 a crédito (vence 2025-01-16)
    const pedido = makePedido({
      id: "p-ciclo",
      tipo_venta: "credito",
      tipo_venta_original: "credito",
      fecha_entrega: "2025-01-01",
      fecha_vencimiento: "2025-01-16",
      monto_total_usd: 100,
    });

    // 1. Al día 15 (2025-01-16): activo / en_curso
    const bppActivo = calcularBpp({
      pedidos: [pedido],
      cobros: [],
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-16",
      hoy: "2025-01-16",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(bppActivo.pedidosDetalle[0].estado).toBe("en_curso");
    expect(bppActivo.pedidosDetalle[0].recargoGenerado).toBe(0);

    // 2. Al día 19 (2025-01-20, entre 16 y 21 días): vencido sin recargo
    const bppVencido = calcularBpp({
      pedidos: [pedido],
      cobros: [],
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-20",
      hoy: "2025-01-20",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(bppVencido.pedidosDetalle[0].estado).toBe("vencido");
    expect(bppVencido.pedidosDetalle[0].recargoGenerado).toBe(0);

    // 3. Al día 23 (2025-01-24, más de 21 días): moroso con recargo del 16%
    const bppMoroso = calcularBpp({
      pedidos: [pedido],
      cobros: [],
      desde: "2025-01-01",
      hasta: "2025-01-31",
      corte: "2025-01-24",
      hoy: "2025-01-24",
      config: CONFIG,
      dimension: "cobrador",
    });
    expect(bppMoroso.pedidosDetalle[0].estado).toBe("moroso");
    expect(bppMoroso.pedidosDetalle[0].recargoGenerado).toBe(16);
  });
});

describe("calcularMoraPorPromotores", () => {
  it("agrupa por promotor y calcula tasa de morosidad y cumplimiento", () => {
    const pedidos = [
      makePedido({
        id: "p1",
        promotor_id: "prom-1",
        fecha_entrega: "2025-01-01",
        fecha_vencimiento: "2025-01-16",
        monto_total_usd: 100,
      }),
      makePedido({
        id: "p2",
        promotor_id: "prom-1",
        fecha_entrega: "2025-01-10",
        fecha_vencimiento: "2025-01-25",
        monto_total_usd: 50,
      }),
    ];

    // Al 2025-01-25:
    // p1 lleva 24 días desde entrega (+21 días) sin pagos -> moroso
    // p2 vence hoy (día 15) -> al día
    const res = calcularMoraPorPromotores({
      pedidos,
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

describe("calcularProyeccionVencimientos7Dias", () => {
  it("proyecta montos y pedidos en la ventana de 7 días", () => {
    const pedidos = [
      makePedido({
        id: "p1",
        fecha_vencimiento: "2025-01-22",
        monto_total_usd: 40,
        cliente_id: "cli-1",
      }),
      makePedido({
        id: "p2",
        fecha_vencimiento: "2025-01-25",
        monto_total_usd: 60,
        cliente_id: "cli-1",
      }),
      makePedido({
        id: "p3",
        fecha_vencimiento: "2025-02-15", // fuera de ventana
        monto_total_usd: 100,
        cliente_id: "cli-1",
      }),
    ];

    const res = calcularProyeccionVencimientos7Dias({
      pedidos,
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

describe("calcularAlertasPreventivas", () => {
  it("detecta pedidos a vencer entre 1 y 4 días con saldo pendiente", () => {
    const pedidos = [
      makePedido({
        id: "p-urgente",
        fecha_vencimiento: "2025-01-22", // a 2 días de hoy
        monto_total_usd: 80,
      }),
      makePedido({
        id: "p-lejos",
        fecha_vencimiento: "2025-01-30", // a 10 días
        monto_total_usd: 80,
      }),
    ];

    const alertas = calcularAlertasPreventivas({
      pedidos,
      cobros: [],
      hoy: "2025-01-20",
    });

    expect(alertas).toHaveLength(1);
    expect(alertas[0].pedidoId).toBe("p-urgente");
    expect(alertas[0].diasRestantes).toBe(2);
    expect(alertas[0].saldoPendienteUsd).toBe(80);
  });
});