import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaymentForm } from "@/components/payments/payment-form";
import type { Order } from "@/types";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "admin" },
    ready: true,
  }),
}));

vi.mock("@/lib/domain/exchange-rate", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/domain/exchange-rate")>();
  return {
    ...actual,
    fetchOfficialExchangeRate: vi.fn().mockResolvedValue(45.0),
    getLocalExchangeRate: vi.fn().mockReturnValue(45.0),
  };
});

const mockOrder: Order = {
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

describe("PaymentForm - Change Assistant", () => {
  it("calculates and displays change in USD and Bs when amount received exceeds payment", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    const btnUsd = screen.getByRole("button", { name: "Dólares" });
    await act(async () => {
      fireEvent.click(btnUsd);
    });

    const inputAmount = screen.getByLabelText(/Monto en Dólares/i);
    await act(async () => {
      fireEvent.change(inputAmount, { target: { value: "15" } });
    });

    const inputReceived = screen.getByLabelText(/Monto recibido del cliente/i);
    await act(async () => {
      fireEvent.change(inputReceived, { target: { value: "20" } });
    });

    await waitFor(() => {
      expect(screen.getByText(/Vuelto a entregar al cliente/i)).toBeInTheDocument();
      expect(screen.getByText("$5.00")).toBeInTheDocument();
    });
  });

  it("offers Official BCV rate selector by default and allows switching to Custom on VES payments", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    const btnVes = screen.getByRole("button", { name: "Bolívares" });
    await act(async () => {
      fireEvent.click(btnVes);
    });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Oficial BCV" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Personalizada" })).toBeInTheDocument();
      expect(screen.getByText(/Tasa oficial BCV:/i)).toBeInTheDocument();
    });

    const btnCustom = screen.getByRole("button", { name: "Personalizada" });
    await act(async () => {
      fireEvent.click(btnCustom);
    });

    const inputRate = await screen.findByLabelText(/Tasa personalizada \(Bs por 1 USD\)/i);
    expect(inputRate).toBeInTheDocument();

    await act(async () => {
      fireEvent.change(inputRate, { target: { value: "60" } });
    });
    expect(inputRate).toHaveValue("60");
  });
});
