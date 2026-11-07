import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RefundModal } from "@/components/cashflow/refund-modal";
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
];

describe("RefundModal", () => {
  it("renders and submits customer refund", () => {
    const refundCustSpy = vi.fn().mockResolvedValue(undefined);
    const refundExpSpy = vi.fn().mockResolvedValue(undefined);

    render(
      <RefundModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        recentExpenses={[]}
        clients={[]}
        recentOrders={[]}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onRefundCustomer={refundCustSpy}
        onRefundExpense={refundExpSpy}
      />,
    );

    expect(screen.getByRole("heading", { name: /reembolso/i })).toBeInTheDocument();

    const montoInput = screen.getByPlaceholderText("0.00");
    fireEvent.change(montoInput, { target: { value: "35" } });

    const motivoInput = screen.getByPlaceholderText(/Devolución/i);
    fireEvent.change(motivoInput, { target: { value: "Devolución por cobro duplicado" } });

    const submitBtn = screen.getByRole("button", { name: /emitir reembolso/i });
    fireEvent.click(submitBtn);

    expect(refundCustSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        monto: 35,
        moneda: "USD",
        motivo: "Devolución por cobro duplicado",
      }),
    );
  });
});
