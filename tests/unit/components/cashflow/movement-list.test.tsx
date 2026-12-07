import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MovementList } from "@/components/cashflow/movement-list";
import type { CashAccount, CashFlowMovement, Profile } from "@/types";

const mockAccounts: CashAccount[] = [
  {
    id: "acc-1",
    nombre: "Caja Bóveda USD",
    tipo: "efectivo_usd",
    moneda: "USD",
    saldo_actual_usd: 1200,
    saldo_actual_ves: 48000,
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockProfiles: Profile[] = [
  {
    id: "sup-1",
    name: "José García",
    role: "supervisor",
    email: "jose@briannoel.com",
    phone: "04121234567",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

const mockMovements: CashFlowMovement[] = [
  {
    id: "mov-1",
    caja_cuenta_id: "acc-1",
    tipo: "egreso",
    categoria: "combustible",
    monto: 40,
    moneda: "USD",
    monto_usd: 40,
    tasa_aplicada: 40,
    referencia: "FAC-9912",
    estado: "pendiente_aprobacion",
    registrado_por: "sup-1",
    fecha: "2026-11-01T10:00:00Z",
    notas: "Gasolina ruta",
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
  },
  {
    id: "mov-2",
    caja_cuenta_id: "acc-1",
    tipo: "ingreso",
    categoria: "venta_contado",
    monto: 100,
    moneda: "USD",
    monto_usd: 100,
    tasa_aplicada: 40,
    estado: "aprobado",
    registrado_por: "sup-1",
    fecha: "2026-11-01T11:00:00Z",
    created_at: "2026-11-01T11:00:00Z",
    updated_at: "2026-11-01T11:00:00Z",
  },
];

describe("MovementList", () => {
  it("renders movements cleanly without approve/reject review controls", () => {
    render(
      <MovementList
        movements={mockMovements}
        accounts={mockAccounts}
        profiles={mockProfiles}
        canApprove={true}
      />,
    );

    expect(screen.getByText("1 Nov 2026")).toBeInTheDocument();
    expect(screen.getAllByText("+$100.00").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("-$40.00").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Combustible")).toBeInTheDocument();
    expect(screen.getByText("Venta de Contado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pendientes/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /revisar/i })).not.toBeInTheDocument();
  });

  it("filters movements when clicking tabs", () => {
    render(
      <MovementList
        movements={mockMovements}
        accounts={mockAccounts}
        profiles={mockProfiles}
        canApprove={false}
      />,
    );

    const egresosTab = screen.getByRole("button", { name: /egresos/i });
    fireEvent.click(egresosTab);

    expect(screen.getByText("1 Nov 2026")).toBeInTheDocument();
    expect(screen.getAllByText("-$40.00").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Combustible")).toBeInTheDocument();
    expect(screen.queryByText("Venta de Contado")).not.toBeInTheDocument();
  });

  it("supports controlled activeTab and onTabChange callback", () => {
    const tabChangeSpy = vi.fn();
    render(
      <MovementList
        movements={mockMovements}
        accounts={mockAccounts}
        profiles={mockProfiles}
        canApprove={true}
        activeTab="ingresos"
        onTabChange={tabChangeSpy}
      />,
    );

    expect(screen.getByText("1 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("Venta de Contado")).toBeInTheDocument();
    expect(screen.queryByText("Combustible")).not.toBeInTheDocument();

    const egresosTab = screen.getByRole("button", { name: /egresos/i });
    fireEvent.click(egresosTab);
    expect(tabChangeSpy).toHaveBeenCalledWith("egresos");
  });

  it("shows pending payables in the Por liquidar tab and invokes onPayPayable", () => {
    const onPayPayable = vi.fn();
    render(
      <MovementList
        movements={mockMovements}
        accounts={mockAccounts}
        profiles={mockProfiles}
        canApprove={true}
        payables={[
          {
            id: "cxp-99",
            proveedor_id: "",
            tipo: "egreso",
            contraparte_nombre: "Ferretería Sur",
            concepto: "Repuestos camión",
            monto_total: 150,
            moneda: "USD",
            monto_total_usd: 150,
            monto_pagado_usd: 50,
            saldo_pendiente_usd: 100,
            tasa_aplicada: 40,
            numero_cuotas: 3,
            fecha_emision: "2026-11-01T00:00:00Z",
            fecha_vencimiento: "2026-11-30T00:00:00Z",
            estado: "pagando",
            registrado_por: "sup-1",
            created_at: "2026-11-01T00:00:00Z",
            updated_at: "2026-11-01T00:00:00Z",
          },
        ]}
        onPayPayable={onPayPayable}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /por liquidar \(1\)/i }));
    expect(screen.getByText("Ferretería Sur")).toBeInTheDocument();
    expect(screen.getByText(/Cuota 2 de 3/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /abonar cuota/i }));
    expect(onPayPayable).toHaveBeenCalledTimes(1);
  });
});
