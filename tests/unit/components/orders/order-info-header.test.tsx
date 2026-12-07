import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OrderInfoHeader } from "@/components/orders/order-info-header";
import type { Customer, Order } from "@/types";

const mockOrder: Order = {
  id: "00000000-0000-4000-8000-000000000001",
  cliente_id: "c-1",
  producto: "Galletas Trigo de Oro 90g",
  cantidad: 25,
  tipo_venta: "credito",
  precio_unitario_usd: 2,
  subtotal_usd: 50,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 6.9,
  recargo_mora_usd: 0,
  monto_total_usd: 50,
  estado: "entregado",
  motivo_rechazo: null,
  supervisor_id: "u-sup",
  promotor_id: "u-prom",
  cobrador_asignado_id: null,
  tasa_bcv: 45,
  monto_pagado_usd: 20,
  deuda_estado: "pagando",
  dias_credito: 15,
  fecha_vencimiento: "2026-11-01",
  fecha_pedido: "2026-10-15T10:00:00Z",
  fecha_entrega: "2026-10-16T10:00:00Z",
  created_at: "2026-10-15T10:00:00Z",
  updated_at: "2026-10-16T10:00:00Z",
  deleted_at: null,
  version: 1,
};

const mockCustomer: Customer = {
  id: "c-1",
  user_id: "u-prom",
  nombre: "Distribuidora Panadería y Víveres La Gran Bendición C.A.",
  telefono: "+584121234567",
  cedula_tipo: "J",
  cedula_numero: "301234567",
  direccion: "Av. Bolívar c/c Calle 5, Valencia",
  latitud: 10.18,
  longitud: -67.99,
  ubicacion_fuente: "gps",
  zona_id: "z-1",
  limite_credito: 80,
  score_crediticio: null,
  consentimiento: true,
  activo: true,
  foto_fachada: null,
  foto_cliente: null,
  foto_identidad: null,
  version: 1,
  deleted_at: null,
  created_at: "2026-10-10T10:00:00Z",
  updated_at: "2026-10-10T10:00:00Z",
};

describe("OrderInfoHeader", () => {
  it("renders full customer name and volume widget without collision", () => {
    render(
      <OrderInfoHeader
        pedido={mockOrder}
        cliente={mockCustomer}
        nombrePerfil={(id) => (id === "u-sup" ? "José Supervisor" : "Ana Promotor")}
      />,
    );

    expect(screen.getByText("Distribuidora Panadería y Víveres La Gran Bendición C.A.")).toBeInTheDocument();
    expect(screen.getByText("25 unidades")).toBeInTheDocument();
    expect(screen.getByText("Volumen:")).toBeInTheDocument();
    expect(screen.getByText("01/11/2026")).toBeInTheDocument();
  });

  it("displays due date in DD/MM/YYYY format even when order has not been delivered", () => {
    const capturedOrder: Order = {
      ...mockOrder,
      estado: "captado",
      fecha_entrega: null,
      fecha_vencimiento: "2026-11-06T12:00:00Z",
    };

    render(
      <OrderInfoHeader
        pedido={capturedOrder}
        cliente={mockCustomer}
        nombrePerfil={(id) => (id === "u-sup" ? "José Supervisor" : "Ana Promotor")}
      />,
    );

    expect(screen.getByText("06/11/2026")).toBeInTheDocument();
    expect(screen.getByText("Por entregar")).toBeInTheDocument();
  });

  it("renders order attribution section with whitespace-nowrap preventing name line breaks", () => {
    const orderWithCollector: Order = {
      ...mockOrder,
      promotor_id: "u-prom",
      cobrador_asignado_id: "u-cobr",
    };

    render(
      <OrderInfoHeader
        pedido={orderWithCollector}
        cliente={mockCustomer}
        nombrePerfil={(id) => {
          if (id === "u-prom") return "Gabriela Díaz";
          if (id === "u-cobr") return "Pedro Ramírez";
          return "—";
        }}
      />,
    );

    expect(screen.getByText("Atribución del pedido")).toBeInTheDocument();
    expect(screen.getByText("Captado por")).toBeInTheDocument();
    expect(screen.getByText("Cobrador asignado")).toBeInTheDocument();

    const promotorEl = screen.getByText("Gabriela Díaz");
    expect(promotorEl).toBeInTheDocument();
    expect(promotorEl).toHaveClass("whitespace-nowrap");

    const cobradorEl = screen.getByText("Pedro Ramírez");
    expect(cobradorEl).toBeInTheDocument();
    expect(cobradorEl).toHaveClass("whitespace-nowrap");
  });
});
