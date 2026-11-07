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
  it("renders movements and allows reviewing pending items when canApprove is true", () => {
    const reviewSpy = vi.fn();

    render(
      <MovementList
        movements={mockMovements}
        accounts={mockAccounts}
        profiles={mockProfiles}
        canApprove={true}
        onReviewMovement={reviewSpy}
      />,
    );

    expect(screen.getByText("Combustible")).toBeInTheDocument();
    expect(screen.getByText("Venta de Contado")).toBeInTheDocument();
    expect(screen.getByText("Pendiente")).toBeInTheDocument();

    const reviewBtn = screen.getByRole("button", { name: /revisar/i });
    fireEvent.click(reviewBtn);

    expect(reviewSpy).toHaveBeenCalledWith(mockMovements[0]);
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
        activeTab="pendientes"
        onTabChange={tabChangeSpy}
      />,
    );

    expect(screen.getByText("Combustible")).toBeInTheDocument();
    expect(screen.queryByText("Venta de Contado")).not.toBeInTheDocument();

    const egresosTab = screen.getByRole("button", { name: /egresos/i });
    fireEvent.click(egresosTab);
    expect(tabChangeSpy).toHaveBeenCalledWith("egresos");
  });
});
