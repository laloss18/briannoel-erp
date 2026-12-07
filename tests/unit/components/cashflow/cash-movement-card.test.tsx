import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CashMovementCard } from "@/components/cashflow/cash-movement-card";
import { setReferenceCurrency } from "@/lib/domain/exchange-rate";

vi.unmock("@/lib/hooks/use-currency-ref");
import type { CashAccount, CashFlowMovement } from "@/types";

const mockOriginAccount: CashAccount = {
  id: "acc-caja",
  nombre: "Caja Principal Maracay",
  tipo: "efectivo_usd",
  moneda: "USD",
  saldo_actual_usd: 50,
  saldo_actual_ves: 2000,
  activo: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const mockMovementUsd: CashFlowMovement = {
  id: "mov-saldo-inicial",
  caja_cuenta_id: "acc-caja",
  tipo: "ingreso",
  categoria: "saldo_inicial",
  monto: 50,
  moneda: "USD",
  monto_usd: 50,
  tasa_aplicada: 45.58,
  referencia: "APERTURA-CUENTA",
  estado: "aprobado",
  registrado_por: "usr-admin",
  fecha: "2026-11-13T12:29:00Z",
  notas: "Saldo inicial apertura de caja",
  created_at: "2026-11-13T12:29:00Z",
  updated_at: "2026-11-13T12:29:00Z",
};

const mockMovementPending: CashFlowMovement = {
  id: "mov-gasto-combustible",
  caja_cuenta_id: "acc-caja",
  tipo: "egreso",
  categoria: "combustible",
  monto: 30,
  moneda: "USD",
  monto_usd: 30,
  tasa_aplicada: 45.58,
  referencia: "COMB-101",
  estado: "pendiente_aprobacion",
  registrado_por: "usr-chofer",
  fecha: "2026-11-13T13:00:00Z",
  created_at: "2026-11-13T13:00:00Z",
  updated_at: "2026-11-13T13:00:00Z",
};

describe("CashMovementCard", () => {
  it("renders category title completely without truncation, global USD amount, and Bs equivalent", () => {
    const selectSpy = vi.fn();

    render(
      <CashMovementCard
        movement={mockMovementUsd}
        originAccount={mockOriginAccount}
        canApprove={false}
        currentExchangeRate={45.58}
        onSelectMovement={selectSpy}
      />,
    );

    // Título completo visible
    expect(screen.getByText("Saldo Inicial de Cuenta")).toBeInTheDocument();

    // Monto global USD
    expect(screen.getByText("+$50.00")).toBeInTheDocument();

    // Contravalor en Bs (50 * 45.58 = 2.279)
    expect(screen.getByText(/≈ Bs 2\.279,00/i)).toBeInTheDocument();

    // Cuenta de origen
    expect(screen.getByText("Caja Principal Maracay")).toBeInTheDocument();

    // Referencia y notas
    expect(screen.getByText(/Ref: APERTURA-CUENTA/i)).toBeInTheDocument();
    expect(screen.getByText(/Saldo inicial apertura de caja/i)).toBeInTheDocument();

    // Clic en la tarjeta dispara onSelectMovement
    const card = screen.getByText("Saldo Inicial de Cuenta");
    fireEvent.click(card);
    expect(selectSpy).toHaveBeenCalledWith(mockMovementUsd);
  });

  it("does not render approval status badges or review action button", () => {
    const selectSpy = vi.fn();

    render(
      <CashMovementCard
        movement={mockMovementPending}
        originAccount={mockOriginAccount}
        canApprove={true}
        currentExchangeRate={45.58}
        onSelectMovement={selectSpy}
      />,
    );

    expect(screen.getByText("Combustible")).toBeInTheDocument();
    expect(screen.getByText("-$30.00")).toBeInTheDocument();
    expect(screen.queryByText("Pendiente")).not.toBeInTheDocument();
    expect(screen.queryByText("Aprobado")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /revisar/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Combustible"));
    expect(selectSpy).toHaveBeenCalledWith(mockMovementPending);
  });

  it("updates displayed movement amount when reference currency switches from USD to EUR", () => {
    setReferenceCurrency("USD");
    render(
      <CashMovementCard
        movement={mockMovementUsd}
        originAccount={mockOriginAccount}
        canApprove={false}
        currentExchangeRate={45.58}
      />,
    );

    expect(screen.getByText("+$50.00")).toBeInTheDocument();

    act(() => {
      setReferenceCurrency("EUR");
    });

    expect(screen.queryByText("+$50.00")).not.toBeInTheDocument();
    expect(screen.getByText(/^\+€/)).toBeInTheDocument();

    act(() => {
      setReferenceCurrency("USD");
    });
  });
});
