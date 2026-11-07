import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(app)/page";
import * as currencyRefModule from "@/lib/hooks/use-currency-ref";

let mockRole: "promotor" | "owner" = "promotor";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: {
      id: "u-1",
      name: mockRole === "owner" ? "Carlos Owner" : "Carlos Promotor",
      role: mockRole,
    },
    ready: true,
  }),
}));

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    listClientes: async () => [],
    listPedidos: async () => [
      {
        id: "ped-vencido",
        cliente_id: "cli-1",
        producto: "Galletas Trigo de Oro 90g",
        tipo_venta: "credito",
        precio_unitario_usd: 15,
        cantidad: 2,
        subtotal_usd: 30,
        descuento_usd: 0,
        iva_pct: 16,
        iva_usd: 4.8,
        recargo_mora_usd: 0,
        monto_total_usd: 30,
        estado: "entregado",
        motivo_rechazo: null,
        supervisor_id: null,
        promotor_id: "u-1",
        cobrador_asignado_id: null,
        tasa_bcv: 40,
        monto_pagado_usd: 0,
        deuda_estado: "vencido",
        dias_credito: 15,
        fecha_pedido: new Date().toISOString(),
        fecha_entrega: new Date().toISOString(),
        fecha_vencimiento: new Date().toISOString(),
        version: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
      },
    ],
    listCobros: async () => [],
    listVisitas: async () => [],
    getTasaActual: async () => ({
      id: "tasa-1",
      fecha: "2026-10-22",
      moneda_origen: "USD",
      moneda_destino: "VES",
      tasa: 45.5,
      fuente: "BCV",
      created_at: "2026-10-22T08:00:00Z",
    }),
  }),
}));

describe("HomePage", () => {
  beforeEach(() => {
    mockRole = "promotor";
  });

  it("renders greeting, daily summary, and daily inbox for promotor", async () => {
    render(<HomePage />);
    expect(await screen.findByText(/hola, carlos/i)).toBeInTheDocument();
    expect(await screen.findByText("Resumen del día")).toBeInTheDocument();
    expect(await screen.findByText("Bandeja de la jornada")).toBeInTheDocument();
    expect(await screen.findByText(/tasa del día:/i)).toBeInTheDocument();
  });

  it("displays daily rate pill and Requires your attention alert", async () => {
    render(<HomePage />);
    expect(await screen.findByText(/tasa del día:/i)).toBeInTheDocument();
    expect(await screen.findByText(/requiere tu atención/i)).toBeInTheDocument();
    expect(screen.getByText(/pedidos con mora/i)).toBeInTheDocument();
  });

  it("displays USD quote according to global reference currency", async () => {
    render(<HomePage />);
    expect(await screen.findByText(/tasa del día:/i)).toBeInTheDocument();
    expect(await screen.findByText(/1\$ = 45\.50 Bs/i)).toBeInTheDocument();
  });

  it("dynamically updates daily summary monetary indicators and activity items according to active currency", async () => {
    mockRole = "owner";
    const { rerender } = render(<HomePage />);

    // Initially in USD, Ventas de hoy and activity item show $30.00
    expect(await screen.findByText("Ventas de hoy")).toBeInTheDocument();
    const usdElements = screen.getAllByText("$30.00");
    expect(usdElements.length).toBeGreaterThanOrEqual(2);

    // Switch active currency to EUR
    vi.spyOn(currencyRefModule, "useCurrencyRef").mockReturnValue({
      currencyRef: "EUR",
      monedaRef: "EUR",
      rates: { usd: 42.5, eur: 46.2 },
      tasas: { usd: 42.5, eur: 46.2 },
      changeCurrencyRef: vi.fn(),
      cambiarMonedaRef: vi.fn(),
      formatRef: (amount: number) => `€${((amount * 42.5) / 46.2).toFixed(2)}`,
      formatearRef: (amount: number) => `€${((amount * 42.5) / 46.2).toFixed(2)}`,
      formatVesEquivalent: (amount: number) => `Bs. ${(amount * 42.5).toFixed(2)}`,
      formatearVesEquivalente: (amount: number) => `Bs. ${(amount * 42.5).toFixed(2)}`,
      formatWithEquivalent: (amount: number) => ({
        principal: `€${((amount * 42.5) / 46.2).toFixed(2)}`,
        ves: `Bs. ${(amount * 42.5).toFixed(2)}`,
      }),
      formatearConEquivalente: (amount: number) => ({
        principal: `€${((amount * 42.5) / 46.2).toFixed(2)}`,
        ves: `Bs. ${(amount * 42.5).toFixed(2)}`,
      }),
      convertRef: (amount: number) => (amount * 42.5) / 46.2,
      convertirRef: (amount: number) => (amount * 42.5) / 46.2,
    });

    rerender(<HomePage />);

    // Should now reactively format in EUR (€)
    const eurElements = await screen.findAllByText(/€27\.60/);
    expect(eurElements.length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("$30.00")).not.toBeInTheDocument();
  });
});
