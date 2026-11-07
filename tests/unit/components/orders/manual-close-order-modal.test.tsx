import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ManualCloseOrderModal } from "@/components/orders/modals/manual-close-order-modal";
import type { Order } from "@/types";

describe("ManualCloseOrderModal", () => {
  const mockOrder: Order = {
    id: "ped-test-1",
    cliente_id: "cli-1",
    promotor_id: "usr-1",
    supervisor_id: "usr-2",
    cobrador_asignado_id: null,
    producto: "Galletas Trigo de Oro 90g",
    cantidad: 10,
    precio_unitario_usd: 2,
    tipo_venta: "credito",
    dias_credito: 15,
    descuento_usd: 0,
    iva_pct: 16,
    subtotal_usd: 20,
    iva_usd: 3.2,
    monto_total_usd: 20,
    monto_pagado_usd: 19.5,
    recargo_mora_usd: 0,
    tasa_bcv: 40,
    estado: "entregado",
    deuda_estado: "pagando",
    fecha_pedido: "2026-10-01T00:00:00Z",
    fecha_entrega: "2026-10-02T00:00:00Z",
    fecha_vencimiento: "2026-10-17T00:00:00Z",
    motivo_rechazo: null,
    saldo_condonado_usd: 0,
    cerrado_por: null,
    cerrado_at: null,
    motivo_cierre: null,
    version: 1,
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-02T00:00:00Z",
    deleted_at: null,
  };

  it("renders write-off amount and allows confirmation", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const onMotivoChange = vi.fn();

    render(
      <ManualCloseOrderModal
        open={true}
        pedido={mockOrder}
        motivo="Ajuste por redondeo"
        onMotivoChange={onMotivoChange}
        onConfirm={onConfirm}
        onClose={onClose}
        procesando={false}
      />,
    );

    expect(screen.getByText(/Cerrar cuenta con saldo residual/i)).toBeInTheDocument();
    expect(screen.getByText(/Monto a condonar: \$0\.50/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Motivo o justificación/i);
    expect(textarea).toHaveValue("Ajuste por redondeo");

    const confirmBtn = screen.getByRole("button", { name: /Confirmar cierre/i });
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalled();

    const backBtn = screen.getByRole("button", { name: /Volver/i });
    fireEvent.click(backBtn);
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when pedido is null", () => {
    const { container } = render(
      <ManualCloseOrderModal
        open={true}
        pedido={null}
        motivo=""
        onMotivoChange={vi.fn()}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
        procesando={false}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
