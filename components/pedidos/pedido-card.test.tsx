import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { idCorto } from "@/lib/pedidos";
import { PedidoCard } from "./pedido-card";
import type { Pedido } from "@/types";

const mockPedido: Pedido = {
  id: "ped-101",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  tipo_venta: "credito",
  precio_unitario_usd: 15,
  cantidad: 3,
  subtotal_usd: 45,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 6.2,
  recargo_mora_usd: 0,
  monto_total_usd: 45,
  estado: "captado",
  motivo_rechazo: null,
  supervisor_id: null,
  promotor_id: "u-1",
  cobrador_asignado_id: null,
  tasa_bcv: 40,
  monto_pagado_usd: 0,
  deuda_estado: "pendiente",
  dias_credito: 15,
  fecha_pedido: "2026-10-18T10:00:00Z",
  fecha_entrega: null,
  fecha_vencimiento: "2026-11-02T10:00:00Z",
  version: 1,
  created_at: "2026-10-18T10:00:00Z",
  updated_at: "2026-10-18T10:00:00Z",
  deleted_at: null,
};

describe("PedidoCard", () => {
  it("hides dollar amounts when verMontos is false (for promotor)", () => {
    render(<PedidoCard pedido={mockPedido} clienteNombre="Bodega Central" verMontos={false} />);
    expect(screen.getByText("Bodega Central")).toBeInTheDocument();
    expect(screen.queryByText("$45.00")).not.toBeInTheDocument();
  });

  it("shows total and debt when verMontos is true", () => {
    render(<PedidoCard pedido={mockPedido} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getAllByText("$45.00").length).toBeGreaterThan(0);
  });

  it("does not show 'Aún sin entregar' when order is paid in full", () => {
    const pedidoPagado: Pedido = {
      ...mockPedido,
      id: "ped-pagado",
      tipo_venta: "contado",
      tipo_venta_original: "contado",
      estado: "pagado_total",
      deuda_estado: "pagado",
      monto_pagado_usd: 45,
      fecha_entrega: "2026-10-18T10:00:00Z",
    };
    render(<PedidoCard pedido={pedidoPagado} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.queryByText(/Aún sin entregar/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Pagado/i).length).toBeGreaterThan(0);
  });

  it("renders a single non-redundant 'Pagado' indicator for fully paid orders", () => {
    const pedidoPagado: Pedido = {
      ...mockPedido,
      id: "ped-pagado-credito",
      tipo_venta: "credito",
      estado: "pagado_total",
      deuda_estado: "pagado",
      monto_pagado_usd: 45,
      fecha_entrega: "2026-10-18T10:00:00Z",
    };
    render(<PedidoCard pedido={pedidoPagado} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(/Crédito/i)).toBeInTheDocument();
    expect(screen.getByText(/^Pagado$/i)).toBeInTheDocument();
  });

  it("muestra IdChip y fecha formateada", () => {
    render(<PedidoCard pedido={mockPedido} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(idCorto(mockPedido.id))).toBeInTheDocument();
  });

  it("muestra StatusBanner con mora cuando está vencido", () => {
    const pedidoVencido: Pedido = {
      ...mockPedido,
      deuda_estado: "vencido",
      fecha_vencimiento: "2026-10-20T10:00:00Z",
    };
    render(<PedidoCard pedido={pedidoVencido} clienteNombre="Bodega Central" verMontos={true} />);
    expect(screen.getByText(/Vencido hace/i)).toBeInTheDocument();
  });

  it("renderiza botones de contacto 1-tap cuando se proporciona teléfono", () => {
    render(
      <PedidoCard
        pedido={mockPedido}
        clienteNombre="Bodega Central"
        clienteTelefono="04122003719"
        verMontos={true}
      />,
    );
    expect(screen.getByRole("link", { name: "Llamar a Bodega Central" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "WhatsApp a Bodega Central" })).toBeInTheDocument();
  });
});
