import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PendingCommitmentsBanner } from "@/components/cashflow/pending-commitments-banner";
import type { AccountPayable, Supplier } from "@/types";

const mockSuppliers: Supplier[] = [
  {
    id: "prv-1",
    nombre: "Molinos del Centro",
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockPayables: AccountPayable[] = [
  {
    id: "cxp-1",
    proveedor_id: "prv-1",
    tipo: "egreso",
    concepto: "Harina 50 sacos",
    numero_factura: "F-104",
    monto_total: 600,
    moneda: "USD",
    monto_total_usd: 600,
    monto_pagado_usd: 200,
    saldo_pendiente_usd: 400,
    tasa_aplicada: 40,
    numero_cuotas: 3,
    frecuencia_cuotas: "quincenal",
    fecha_emision: "2026-11-01T00:00:00Z",
    fecha_vencimiento: "2026-12-01T00:00:00Z",
    estado: "pagando",
    registrado_por: "admin-1",
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  },
  {
    id: "cxp-2",
    proveedor_id: "",
    tipo: "ingreso",
    contraparte_tipo: "tercero",
    contraparte_nombre: "Pedro Chofer",
    concepto: "Préstamo de ruta",
    monto_total: 100,
    moneda: "USD",
    monto_total_usd: 100,
    monto_pagado_usd: 0,
    saldo_pendiente_usd: 100,
    tasa_aplicada: 40,
    numero_cuotas: 2,
    fecha_emision: "2026-11-02T00:00:00Z",
    fecha_vencimiento: "2026-11-10T00:00:00Z",
    estado: "vencido",
    registrado_por: "admin-1",
    created_at: "2026-11-02T00:00:00Z",
    updated_at: "2026-11-02T00:00:00Z",
  },
];

describe("PendingCommitmentsBanner", () => {
  it("returns null when there are no pending commitments", () => {
    const { container } = render(
      <PendingCommitmentsBanner
        payables={[{ ...mockPayables[0], estado: "pagado", saldo_pendiente_usd: 0 }]}
        suppliers={mockSuppliers}
        onPay={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders summary, direction badges, installment progress, and triggers onPay", () => {
    const onPay = vi.fn();
    render(
      <PendingCommitmentsBanner
        payables={mockPayables}
        suppliers={mockSuppliers}
        onPay={onPay}
      />,
    );

    expect(screen.getByText("Compromisos por liquidar")).toBeInTheDocument();
    expect(screen.getByText("Por pagar")).toBeInTheDocument();
    expect(screen.getByText("Por cobrar")).toBeInTheDocument();
    expect(screen.getByText("Molinos del Centro")).toBeInTheDocument();
    expect(screen.getByText("Pedro Chofer")).toBeInTheDocument();
    expect(screen.getByText("#F-104")).toBeInTheDocument();
    expect(screen.getByText("Cuota 2 de 3")).toBeInTheDocument();

    const payButtons = screen.getAllByRole("button", { name: /abonar cuota/i });
    expect(payButtons).toHaveLength(2);
    fireEvent.click(payButtons[0]);
    expect(onPay).toHaveBeenCalledWith(mockPayables[1]); // overdue sorted first

    const toggleBtn = screen.getByRole("button", { name: /compromisos por liquidar/i });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Molinos del Centro")).not.toBeInTheDocument();
  });
});
