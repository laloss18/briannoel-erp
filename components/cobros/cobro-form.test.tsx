import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CobroForm } from "./cobro-form";
import type { Pedido } from "@/types";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "admin" },
    ready: true,
  }),
}));

const mockPedido: Pedido = {
  id: "ped-1",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  cantidad: 20,
  tipo_venta: "credito",
  precio_unitario_usd: 2,
  subtotal_usd: 40,
  descuento_usd: 0,
  iva_pct: 16,
  iva_usd: 5.52,
  recargo_mora_usd: 0,
  monto_total_usd: 40,
  estado: "entregado",
  motivo_rechazo: null,
  supervisor_id: "sup-1",
  promotor_id: "pro-1",
  cobrador_asignado_id: null,
  tasa_bcv: 50,
  monto_pagado_usd: 0,
  deuda_estado: "pendiente",
  dias_credito: 15,
  fecha_pedido: "2026-10-20T10:00:00Z",
  fecha_entrega: "2026-10-21T10:00:00Z",
  fecha_vencimiento: "2026-11-05T10:00:00Z",
  version: 1,
  deleted_at: null,
  created_at: "2026-10-20T10:00:00Z",
  updated_at: "2026-10-20T10:00:00Z",
};

describe("CobroForm - Asistente de Vuelto", () => {
  it("calcula y muestra el vuelto en USD y Bs cuando el monto recibido es mayor al cobro", async () => {
    render(
      <CobroForm
        pedidos={[mockPedido]}
        pedidoIdInicial={mockPedido.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />
    );

    // Cambiar a USD
    const btnUsd = screen.getByRole("button", { name: "Dólares" });
    fireEvent.click(btnUsd);

    // Ingresar monto a cobrar: 15
    const inputMonto = screen.getByLabelText(/Monto en Dólares/i);
    fireEvent.change(inputMonto, { target: { value: "15" } });

    // Ingresar monto recibido: 20
    const inputRecibido = screen.getByLabelText(/Monto recibido del cliente/i);
    fireEvent.change(inputRecibido, { target: { value: "20" } });

    // Verificar que muestre el vuelto a entregar de $5.00
    expect(screen.getByText(/Vuelto a entregar al cliente/i)).toBeInTheDocument();
    expect(screen.getByText("$5.00")).toBeInTheDocument();
  });
});
