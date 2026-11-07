import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PayablesSection } from "@/components/cashflow/payables-section";
import type { AccountPayable, Supplier } from "@/types";

const mockSuppliers: Supplier[] = [
  {
    id: "prv-1",
    nombre: "Molinos Carabobo",
    rif: "J-30129845-1",
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockPayables: AccountPayable[] = [
  {
    id: "cxp-1",
    proveedor_id: "prv-1",
    numero_factura: "FAC-100",
    concepto: "Harina de Trigo 50kg",
    monto_total: 800,
    moneda: "USD",
    monto_total_usd: 800,
    monto_pagado_usd: 200,
    saldo_pendiente_usd: 600,
    tasa_aplicada: 40,
    fecha_emision: "2026-11-01T00:00:00Z",
    fecha_vencimiento: "2026-11-20T00:00:00Z",
    estado: "pagando",
    registrado_por: "adm-1",
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  },
];

describe("PayablesSection", () => {
  it("renders payables summary, list items and triggers payment modal", () => {
    const paySpy = vi.fn();
    const newPayableSpy = vi.fn();
    const newSupplierSpy = vi.fn();

    render(
      <PayablesSection
        payables={mockPayables}
        suppliers={mockSuppliers}
        currentExchangeRate={40}
        onOpenNewPayable={newPayableSpy}
        onOpenNewSupplier={newSupplierSpy}
        onOpenPaymentModal={paySpy}
      />,
    );

    expect(screen.getByText("Total Deuda por Pagar")).toBeInTheDocument();
    expect(screen.getByText("Molinos Carabobo")).toBeInTheDocument();
    expect(screen.getByText("Harina de Trigo 50kg")).toBeInTheDocument();
    expect(screen.getByText("Factura #FAC-100")).toBeInTheDocument();

    const abonoBtn = screen.getByRole("button", { name: /abonar a factura/i });
    fireEvent.click(abonoBtn);

    expect(paySpy).toHaveBeenCalledWith(mockPayables[0]);
  });
});
