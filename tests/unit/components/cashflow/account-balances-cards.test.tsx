import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountBalancesCards } from "@/components/cashflow/account-balances-cards";
import type { CashAccount } from "@/types";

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
  {
    id: "acc-2",
    nombre: "Banesco Pago Móvil",
    tipo: "banco_ves",
    moneda: "VES",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

describe("AccountBalancesCards", () => {
  it("renders consolidated total treasury and account cards", () => {
    const filterSpy = vi.fn();

    render(
      <AccountBalancesCards
        accounts={mockAccounts}
        consolidatedTotalUsd={1700}
        consolidatedTotalVes={68000}
        pendingExpensesCount={2}
        pendingExpensesTotalUsd={80}
        onFilterAccount={filterSpy}
      />,
    );

    expect(screen.getByText(/Tesorería Consolidada/i)).toBeInTheDocument();
    expect(screen.getByText(/\$1,700\.00/i)).toBeInTheDocument();
    expect(screen.getByText(/2 gastos de ruta pendientes/i)).toBeInTheDocument();

    expect(screen.getByText("Caja Bóveda USD")).toBeInTheDocument();
    expect(screen.getByText("Banesco Pago Móvil")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Caja Bóveda USD"));
    expect(filterSpy).toHaveBeenCalledWith("acc-1");
  });

  it("triggers onSelectPendingTab when clicking pending alert banner", () => {
    const pendingSpy = vi.fn();
    render(
      <AccountBalancesCards
        accounts={mockAccounts}
        consolidatedTotalUsd={1700}
        consolidatedTotalVes={68000}
        pendingExpensesCount={2}
        pendingExpensesTotalUsd={80}
        onSelectPendingTab={pendingSpy}
      />,
    );

    const pendingBtn = screen.getByRole("button", { name: /2 gastos de ruta pendientes/i });
    fireEvent.click(pendingBtn);
    expect(pendingSpy).toHaveBeenCalledTimes(1);
  });

  it("renders + Crear Cuenta card and triggers onOpenNewAccount when clicked", () => {
    const newAccSpy = vi.fn();
    render(
      <AccountBalancesCards
        accounts={mockAccounts}
        consolidatedTotalUsd={1700}
        consolidatedTotalVes={68000}
        pendingExpensesCount={0}
        pendingExpensesTotalUsd={0}
        onOpenNewAccount={newAccSpy}
      />,
    );

    const addBtn = screen.getByRole("button", { name: /crear cuenta/i });
    fireEvent.click(addBtn);
    expect(newAccSpy).toHaveBeenCalledTimes(1);
  });
});
