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
    fetchLiveExchangeRate: vi.fn().mockResolvedValue(45.0),
    getStoredExchangeRate: vi.fn().mockReturnValue(45.0),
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

describe("PaymentForm - Fintech Refactor", () => {
  it("hides keypad by default, opens floating keypad on amount tap, and closes on Listo", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    // Keypad starts hidden while Guardar button is always visible
    expect(screen.queryByRole("group", { name: "Teclado numérico" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar" })).toBeInTheDocument();

    const amountTrigger = screen.getByRole("button", { name: /Editar monto con teclado numérico/i });
    await act(async () => {
      fireEvent.click(amountTrigger);
    });

    expect(screen.getByRole("group", { name: "Teclado numérico" })).toBeInTheDocument();

    const key1 = screen.getByRole("button", { name: "1" });
    const key5 = screen.getByRole("button", { name: "5" });
    await act(async () => {
      fireEvent.click(key1);
      fireEvent.click(key5);
    });

    await waitFor(() => {
      expect(screen.getAllByText("15").length).toBeGreaterThanOrEqual(1);
    });

    // Dismiss floating keypad with Listo
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Listo" }));
    });

    expect(screen.queryByRole("group", { name: "Teclado numérico" })).not.toBeInTheDocument();
    expect(screen.getByText("15")).toBeInTheDocument();
  });

  it("renders single-line official rate cluster directly below payment method on VES", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Bolívares" }));
    });

    const methodBtn = await screen.findByRole("button", { name: "Pago Móvil" });
    const rateLabel = await screen.findByText(/Tasa oficial:/i);

    expect(
      methodBtn.compareDocumentPosition(rateLabel) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Personalizada" }));
    });

    const inputRate = await screen.findByLabelText(/Tasa personalizada/i);
    await act(async () => {
      fireEvent.change(inputRate, { target: { value: "60" } });
    });
    expect(inputRate).toHaveValue("60");
  });

  it("filters methods by currency and displays explanation card when Billetera is selected", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Efectivo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zelle" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Binance" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Billetera" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Billetera" }));
    });

    expect(screen.getByText(/Uso de Billetera \(Saldo a favor\)/i)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Bolívares" }));
    });

    expect(screen.getByRole("button", { name: "Pago Móvil" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Transferencia" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Zelle" })).not.toBeInTheDocument();
  });

  it("opens date popover with inline calendar and Hoy/Ayer/Mañana chips", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Fecha:/i }));
    });

    expect(screen.getByRole("button", { name: "Hoy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ayer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mañana" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mañana" }));
    });

    expect(screen.getByRole("button", { name: /Fecha: Mañana/i })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Calendario" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^15 de /i }));
    });

    expect(screen.queryByRole("region", { name: "Calendario" })).not.toBeInTheDocument();
  });

  it("supports searchable collector popover and bank + reference chips in the same row for Pago Móvil", async () => {
    render(
      <PaymentForm
        pedidos={[mockOrder]}
        pedidoIdInicial={mockOrder.id}
        nombreCliente={() => "Comercial Los Andes"}
        onGuardado={vi.fn()}
      />,
    );

    // Searchable collector popover
    const collectorChip = await screen.findByRole("button", { name: /Cobrado por:/i });
    await act(async () => {
      fireEvent.click(collectorChip);
    });

    const collectorSearchInput = screen.getByLabelText("Buscar cobrador");
    await act(async () => {
      fireEvent.change(collectorSearchInput, { target: { value: "jose" } });
    });
    expect(screen.getByRole("option", { name: /José/i })).toBeInTheDocument();

    // Switch to Bolívares -> Pago Móvil to expose Banco & Ref chips in the same AttributeChipRow
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Bolívares" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Pago Móvil" }));
    });

    const bankChip = screen.getByRole("button", { name: /Seleccionar banco emisor/i });
    const refChip = screen.getByRole("button", { name: /Ingresar número de transacción/i });
    expect(bankChip).toBeInTheDocument();
    expect(refChip).toBeInTheDocument();

    // Search inside bank popover
    await act(async () => {
      fireEvent.click(bankChip);
    });
    const bankSearchInput = screen.getByLabelText("Buscar banco");
    await act(async () => {
      fireEvent.change(bankSearchInput, { target: { value: "banesco" } });
    });
    const banescoOption = screen.getByRole("option", { name: "Banesco" });
    await act(async () => {
      fireEvent.click(banescoOption);
    });
    expect(screen.getByRole("button", { name: /Banco emisor: Banesco/i })).toBeInTheDocument();

    // Enter reference inside Ref popover
    await act(async () => {
      fireEvent.click(refChip);
    });
    const refInput = screen.getByLabelText("Número de transacción");
    await act(async () => {
      fireEvent.change(refInput, { target: { value: "987654" } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Listo" }));
    });
    expect(screen.getByRole("button", { name: /Número de transacción: 987654/i })).toBeInTheDocument();
  });
});
