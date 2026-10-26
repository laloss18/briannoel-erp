import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "promotor" },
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
        fecha_pedido: "2026-10-01T10:00:00Z",
        fecha_entrega: "2026-10-02T10:00:00Z",
        fecha_vencimiento: "2026-10-17T10:00:00Z",
        version: 1,
        created_at: "2026-10-01T10:00:00Z",
        updated_at: "2026-10-01T10:00:00Z",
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
  it("renders greeting, quick action buttons and jornada inbox for promotor", async () => {
    render(<HomePage />);
    expect(screen.getByText(/hola, carlos/i)).toBeInTheDocument();
    expect(screen.getByText("Acciones principales")).toBeInTheDocument();
    expect(screen.getByText("Bandeja de la jornada")).toBeInTheDocument();
  });

  it("muestra la pastilla de tasa del día y la alerta de Requiere tu atención", async () => {
    render(<HomePage />);
    expect(await screen.findByText(/tasa del día/i)).toBeInTheDocument();
    expect(await screen.findByText(/requiere tu atención/i)).toBeInTheDocument();
    expect(screen.getByText(/pedidos con mora/i)).toBeInTheDocument();
  });
});
