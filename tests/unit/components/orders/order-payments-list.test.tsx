import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderPaymentsList } from "@/components/orders/order-payments-list";
import type { Payment, Order } from "@/types";

const mockOrder: Order = {
  id: "00000000-0000-4000-8000-000000000001",
  cliente_id: "c-1",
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
  supervisor_id: "u-sup",
  promotor_id: "u-prom",
  cobrador_asignado_id: "u-cob",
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

const mockPayment: Payment = {
  id: "00000000-0000-4000-8000-000000000c01",
  pedido_id: mockOrder.id,
  cliente_id: "c-1",
  monto: 2555,
  moneda: "VES",
  tasa_aplicada: 45,
  monto_usd: 2.87,
  metodo_pago: "transferencia",
  banco_emisor: "Banco de Venezuela",
  numero_transaccion: "900953",
  numero_recibo: "REC-00962",
  verificado: true,
  verificado_por: "u-owner",
  verificado_at: "2026-10-29T12:05:00Z",
  registrado_por: "u-cob",
  supervisor_id: "u-sup",
  cobrador_id: "u-cob",
  editado_por: "u-admin",
  editado_en: "2026-10-29T12:10:00Z",
  fecha_cobro: "2026-10-29T12:00:00Z",
  deleted_at: null,
  created_at: "2026-10-29T12:00:00Z",
  updated_at: "2026-10-29T12:10:00Z",
};

describe("OrderPaymentsList", () => {
  it("displays empty state message when there are no payments", () => {
    render(
      <OrderPaymentsList
        pedido={mockOrder}
        cobros={[]}
        nombrePerfil={() => "Usuario"}
        editaCobros={false}
        verificaCobros={false}
        onEditarCobro={() => {}}
        onAlternarVerificado={() => {}}
        mostrarTodos={false}
        onToggleMostrarTodos={() => {}}
      />,
    );

    expect(screen.getByText(/Aún no se ha registrado ningún pago/i)).toBeInTheDocument();
  });

  it("renders payment method in chip row alongside bank, ref, and verification status", () => {
    const onToggleVerify = vi.fn();

    render(
      <OrderPaymentsList
        pedido={mockOrder}
        cobros={[mockPayment]}
        nombrePerfil={(id) => (id === "u-cob" ? "Héctor Morales" : "Admin")}
        editaCobros={true}
        verificaCobros={true}
        onEditarCobro={() => {}}
        onAlternarVerificado={onToggleVerify}
        mostrarTodos={false}
        onToggleMostrarTodos={() => {}}
      />,
    );

    expect(screen.getByText("$2.87")).toBeInTheDocument();
    expect(screen.getByText("REC-00962")).toBeInTheDocument();
    expect(screen.getByText("Cobrador:")).toBeInTheDocument();
    expect(screen.getByText("Héctor Morales")).toBeInTheDocument();

    expect(screen.getByText("Transferencia")).toBeInTheDocument();
    const refBtn = screen.getByText(/900953/);
    expect(refBtn).toBeInTheDocument();
    fireEvent.click(refBtn);
    expect(screen.getByText(/Banco de Venezuela/i)).toBeInTheDocument();
    expect(screen.getByText("Verificado")).toBeInTheDocument();
    expect(screen.getByText("Editado")).toBeInTheDocument();

    // Check financial tooltip contains VES breakdown
    fireEvent.click(screen.getByRole("button", { name: /ver desglose financiero/i }));
    expect(screen.getByText("Bs 2.555,00")).toBeInTheDocument();

    const verifyBtn = screen.getByRole("button", { name: /sin verificar/i });
    expect(verifyBtn).toBeInTheDocument();
    fireEvent.click(verifyBtn);
    expect(onToggleVerify).toHaveBeenCalledWith(mockPayment);
  });

  it("renders both Editar and Eliminar menu items when editaCobros and onDeletePayment are provided", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <OrderPaymentsList
        pedido={mockOrder}
        cobros={[mockPayment]}
        nombrePerfil={() => "Héctor Morales"}
        canEditPayments={true}
        onEditPayment={onEdit}
        onDeletePayment={onDelete}
      />,
    );

    const trigger = screen.getByRole("button", { name: /más opciones/i });
    expect(trigger).toBeInTheDocument();
    fireEvent.click(trigger);

    const editBtn = screen.getByRole("button", { name: /editar cobro/i });
    expect(editBtn).toBeInTheDocument();
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledWith(mockPayment);

    fireEvent.click(trigger);
    const deleteBtn = screen.getByRole("button", { name: /eliminar cobro/i });
    expect(deleteBtn).toBeInTheDocument();
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith(mockPayment);
  });
});
