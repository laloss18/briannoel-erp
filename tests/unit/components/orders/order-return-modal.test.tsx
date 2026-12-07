import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderReturnModal } from "@/components/orders/modals/order-return-modal";
import { getDataProvider } from "@/lib/data";
import type { CashAccount, Customer, Devolucion, Order } from "@/types";

vi.mock("@/lib/data", () => {
  const createDevolucionMock = vi.fn().mockResolvedValue({
    id: "dev-new-1",
    pedido_id: "ped-101",
    cliente_id: "cli-101",
    registrado_por: "usr-admin",
    cantidad: 5,
    motivo: "dano",
    tipo_resolucion: "mercancia",
    ajusta_stock: true,
    ajusta_deuda: false,
    monto_ajuste_usd: 0,
    fecha: "2026-03-01T10:00:00Z",
    version: 1,
    deleted_at: null,
    created_at: "2026-03-01T10:00:00Z",
    updated_at: "2026-03-01T10:00:00Z",
  });

  return {
    getDataProvider: () => ({
      createDevolucion: createDevolucionMock,
    }),
  };
});

const mockCustomer: Customer = {
  id: "cli-101",
  user_id: "usr-admin",
  nombre: "Supermercado El Sol",
  cedula_tipo: "J",
  cedula_numero: "40192837-1",
  direccion: "Calle Real 12",
  telefono: "0412-1112233",
  zona_id: "zona-1",
  limite_credito: 1000,
  score_crediticio: null,
  consentimiento: true,
  activo: true,
  foto_fachada: null,
  foto_cliente: null,
  foto_identidad: null,
  latitud: null,
  longitud: null,
  ubicacion_fuente: null,
  saldo_a_favor_usd: 0,
  version: 1,
  deleted_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const mockOrder: Order = {
  id: "ped-101",
  cliente_id: "cli-101",
  producto: "Galletas Trigo de Oro 90g",
  cantidad: 20,
  estado: "entregado",
  deuda_estado: "pendiente",
  monto_total_usd: 40,
  monto_pagado_usd: 0,
  subtotal_usd: 40,
  iva_pct: 0,
  iva_usd: 0,
  recargo_mora_usd: 0,
  descuento_usd: 0,
  precio_unitario_usd: 2,
  tipo_venta: "credito",
  fecha_pedido: "2026-02-01",
  fecha_entrega: "2026-02-02",
  fecha_vencimiento: "2026-02-17",
  promotor_id: "usr-prom",
  supervisor_id: "usr-sup",
  cobrador_asignado_id: "usr-cob",
  tasa_bcv: 40,
  dias_credito: 15,
  motivo_rechazo: null,
  version: 1,
  deleted_at: null,
  items: [],
  created_at: "2026-02-01T00:00:00Z",
  updated_at: "2026-02-02T00:00:00Z",
};

const mockCashAccounts: CashAccount[] = [
  {
    id: "caja-usd-1",
    nombre: "Caja Principal USD",
    tipo: "efectivo_usd",
    moneda: "USD",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

describe("OrderReturnModal", () => {
  it("renders order info, hero discount display, calculation limits, and submits debt reduction", async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <OrderReturnModal
        open={true}
        onClose={onClose}
        order={mockOrder}
        customer={mockCustomer}
        existingReturns={[]}
        cashAccounts={mockCashAccounts}
        currentUserId="usr-admin"
        onSuccess={onSuccess}
      />,
    );

    expect(screen.getByText("Registrar Devolución")).toBeInTheDocument();
    expect(screen.getByText(/20 disp\./i)).toBeInTheDocument();
    expect(screen.getByText(/ajuste al saldo/i)).toBeInTheDocument();

    // Default: 1 unit * $2.00 = -$2.00
    expect(screen.getByText("-$")).toBeInTheDocument();
    expect(screen.getByText("2.00")).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: /confirmar devolución/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(getDataProvider().createDevolucion).toHaveBeenCalledWith(
        expect.objectContaining({
          pedido_id: "ped-101",
          cliente_id: "cli-101",
          tipo_resolucion: "dinero",
          destino_dinero: "ajuste_deuda",
          ajusta_deuda: true,
          ajusta_stock: true,
          monto_ajuste_usd: 2,
        }),
      );
      expect(onSuccess).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("allows company to adjust unit price and updates debt reduction preview", async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <OrderReturnModal
        open={true}
        onClose={onClose}
        order={mockOrder}
        customer={mockCustomer}
        existingReturns={[]}
        cashAccounts={mockCashAccounts}
        currentUserId="usr-admin"
        onSuccess={onSuccess}
      />,
    );

    // Change unit price from 2.00 to 2.50
    const priceInput = screen.getByLabelText(/precio unitario para la devolución/i);
    fireEvent.change(priceInput, { target: { value: "2.50" } });

    // 1 unit * $2.50 = -$2.50
    expect(screen.getByText("-$")).toBeInTheDocument();
    expect(screen.getByText("2.50")).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: /confirmar devolución/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(getDataProvider().createDevolucion).toHaveBeenCalledWith(
        expect.objectContaining({
          pedido_id: "ped-101",
          cliente_id: "cli-101",
          tipo_resolucion: "dinero",
          destino_dinero: "ajuste_deuda",
          ajusta_deuda: true,
          monto_ajuste_usd: 2.5,
        }),
      );
    });
  });

  it("accounts for previously returned units and validates limit", async () => {
    const existingReturns: Devolucion[] = [
      {
        id: "dev-prev-1",
        pedido_id: "ped-101",
        cliente_id: "cli-101",
        registrado_por: "usr-admin",
        cantidad: 15,
        motivo: "dano",
        tipo_resolucion: "mercancia",
        ajusta_stock: true,
        ajusta_deuda: false,
        monto_ajuste_usd: 0,
        fecha: "2026-02-10T00:00:00Z",
        version: 1,
        deleted_at: null,
        created_at: "2026-02-10T00:00:00Z",
        updated_at: "2026-02-10T00:00:00Z",
      },
    ];

    render(
      <OrderReturnModal
        open={true}
        onClose={vi.fn()}
        order={mockOrder}
        customer={mockCustomer}
        existingReturns={existingReturns}
        cashAccounts={mockCashAccounts}
        currentUserId="usr-admin"
      />,
    );

    // 20 total - 15 devueltas = 5 disponibles
    expect(screen.getByText("15 unid.")).toBeInTheDocument();
    expect(screen.getByText(/5 disp\./i)).toBeInTheDocument();
  });
});
