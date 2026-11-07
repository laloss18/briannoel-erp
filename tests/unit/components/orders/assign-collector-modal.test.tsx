import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AssignCollectorModal } from "@/components/orders/modals/assign-collector-modal";
import type { Order, Profile } from "@/types";

const mockCollectors: Profile[] = [
  {
    id: "cob-1",
    email: "pedro@briannoel.com",
    name: "Pedro Ramírez",
    role: "cobrador",
    phone: "04121234567",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "sup-1",
    email: "laura@briannoel.com",
    name: "Laura Supervisora",
    role: "supervisor",
    phone: "04149876543",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockOrder: Order = {
  id: "ped-1043",
  cliente_id: "cli-1",
  producto: "Galletas Trigo de Oro 90g",
  promotor_id: "prom-1",
  supervisor_id: "sup-1",
  cobrador_asignado_id: "cob-1",
  estado: "entregado",
  tipo_venta: "credito",
  cantidad: 3,
  precio_unitario_usd: 2.0,
  subtotal_usd: 6.0,
  descuento_usd: 0,
  iva_pct: 0,
  iva_usd: 0,
  recargo_mora_usd: 0,
  monto_total_usd: 6.0,
  tasa_bcv: 40,
  monto_pagado_usd: 2.25,
  saldo_condonado_usd: 0,
  deuda_estado: "pagando",
  dias_credito: 15,
  fecha_pedido: "2026-10-29T10:00:00Z",
  fecha_entrega: "2026-10-29T11:00:00Z",
  fecha_vencimiento: "2026-11-13T10:00:00Z",
  motivo_rechazo: null,
  created_at: "2026-10-29T10:00:00Z",
  updated_at: "2026-10-29T10:00:00Z",
  deleted_at: null,
  version: 1,
};

describe("AssignCollectorModal", () => {
  it("renders with 'Cambiar cobrador' when a collector is already assigned", () => {
    render(
      <AssignCollectorModal
        open={true}
        order={mockOrder}
        customerName="Bodega El Campesino"
        collectors={mockCollectors}
        currentCollectorId="cob-1"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Cambiar cobrador" })).toBeDefined();
    expect(screen.getByText("Bodega El Campesino")).toBeDefined();
    expect(screen.getByText("Pedro Ramírez")).toBeDefined();
    expect(screen.getByText(/Por cobrar:/)).toBeDefined();
  });

  it("renders with 'Asignar cobrador' when no collector is assigned", () => {
    const unassignedOrder = { ...mockOrder, cobrador_asignado_id: null };
    render(
      <AssignCollectorModal
        open={true}
        order={unassignedOrder}
        customerName="Bodega El Campesino"
        collectors={mockCollectors}
        currentCollectorId={null}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Asignar cobrador" })).toBeDefined();
    expect(screen.getAllByText("Sin cobrador asignado").length).toBeGreaterThanOrEqual(1);
  });

  it("calls onConfirm with the new collector ID when submitted", async () => {
    const handleConfirm = vi.fn();
    render(
      <AssignCollectorModal
        open={true}
        order={mockOrder}
        customerName="Bodega El Campesino"
        collectors={mockCollectors}
        currentCollectorId="cob-1"
        onConfirm={handleConfirm}
        onClose={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Cobrador asignado/i);
    fireEvent.change(select, { target: { value: "sup-1" } });

    const submitBtn = screen.getByRole("button", { name: /Guardar/i });
    fireEvent.click(submitBtn);

    expect(handleConfirm).toHaveBeenCalledTimes(1);
    expect(handleConfirm).toHaveBeenCalledWith("sup-1");
  });

  it("calls onConfirm with null when unassigning", async () => {
    const handleConfirm = vi.fn();
    render(
      <AssignCollectorModal
        open={true}
        order={mockOrder}
        customerName="Bodega El Campesino"
        collectors={mockCollectors}
        currentCollectorId="cob-1"
        onConfirm={handleConfirm}
        onClose={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Cobrador asignado/i);
    fireEvent.change(select, { target: { value: "" } });

    const submitBtn = screen.getByRole("button", { name: /Guardar/i });
    fireEvent.click(submitBtn);

    expect(handleConfirm).toHaveBeenCalledTimes(1);
    expect(handleConfirm).toHaveBeenCalledWith(null);
  });

  it("calls onClose when cancel button is clicked", () => {
    const handleClose = vi.fn();
    render(
      <AssignCollectorModal
        open={true}
        order={mockOrder}
        customerName="Bodega El Campesino"
        collectors={mockCollectors}
        currentCollectorId="cob-1"
        onConfirm={vi.fn()}
        onClose={handleClose}
      />,
    );

    const cancelBtn = screen.getByRole("button", { name: /Cancelar/i });
    fireEvent.click(cancelBtn);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
