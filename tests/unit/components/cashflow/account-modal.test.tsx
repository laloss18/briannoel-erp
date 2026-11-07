import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountModal } from "@/components/cashflow/account-modal";

describe("AccountModal", () => {
  it("renders creation form and submits new cash account with initial balance", async () => {
    const submitSpy = vi.fn().mockResolvedValue(undefined);
    const closeSpy = vi.fn();

    render(
      <AccountModal
        open={true}
        onClose={closeSpy}
        currentUserId="usr-1"
        currentExchangeRate={40}
        onSubmit={submitSpy}
      />,
    );

    expect(screen.getByText("Nueva Cuenta / Caja")).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/Banesco, Bóveda USD/i);
    fireEvent.change(nameInput, { target: { value: "Caja Chica Maracay" } });

    const saldoInput = screen.getByPlaceholderText("0,00");
    fireEvent.change(saldoInput, { target: { value: "150" } });

    const submitBtn = screen.getByRole("button", { name: /crear cuenta/i });
    fireEvent.click(submitBtn);

    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: "Caja Chica Maracay",
        tipo: "efectivo_usd",
        moneda: "USD",
        saldo_inicial: 150,
      }),
    );
  });
});
