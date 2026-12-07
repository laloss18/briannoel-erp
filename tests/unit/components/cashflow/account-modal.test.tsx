import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountModal } from "@/components/cashflow/account-modal";
import type { CashAccount } from "@/types";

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

    expect(screen.getByText(/Nueva cuenta/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Efectivo$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Billetera$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Banco$/i })).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText(/Banesco, Bóveda USD/i);
    fireEvent.change(nameInput, { target: { value: "Caja Chica Maracay" } });

    const saldoInput = screen.getByPlaceholderText("0,00");
    fireEvent.change(saldoInput, { target: { value: "150" } });

    const submitBtn = screen.getByRole("button", { name: /guardar/i });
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

  it("renders delete button when editing account and triggers onDelete", () => {
    const deleteSpy = vi.fn();
    const closeSpy = vi.fn();

    const mockAccount: CashAccount = {
      id: "caja-1",
      nombre: "Banesco USD",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 100,
      saldo_actual_ves: 4000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    render(
      <AccountModal
        open={true}
        onClose={closeSpy}
        currentUserId="usr-1"
        currentExchangeRate={40}
        onSubmit={vi.fn()}
        editingAccount={mockAccount}
        onDelete={deleteSpy}
      />,
    );

    const deleteBtn = screen.getByRole("button", { name: /eliminar cuenta/i });
    expect(deleteBtn).toBeInTheDocument();
    fireEvent.click(deleteBtn);

    expect(closeSpy).toHaveBeenCalled();
    expect(deleteSpy).toHaveBeenCalledWith(mockAccount);
  });

  it("allows editing account name without requiring balance or adjustment reason when balance is left empty", async () => {
    const updateSpy = vi.fn().mockResolvedValue(undefined);
    const closeSpy = vi.fn();

    const mockAccount: CashAccount = {
      id: "caja-1",
      nombre: "Banesco USD",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 250,
      saldo_actual_ves: 10000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    render(
      <AccountModal
        open={true}
        onClose={closeSpy}
        currentUserId="usr-1"
        currentExchangeRate={40}
        onSubmit={vi.fn()}
        editingAccount={mockAccount}
        onUpdate={updateSpy}
      />,
    );

    const saldoInput = screen.getByLabelText(/Nuevo saldo/i);
    expect(saldoInput).toHaveValue("");

    const nameInput = screen.getByPlaceholderText(/Banesco, Bóveda USD/i);
    fireEvent.change(nameInput, { target: { value: "Bóveda Principal USD" } });

    fireEvent.click(screen.getByRole("button", { name: /guardar/i }));

    expect(updateSpy).toHaveBeenCalledWith(
      "caja-1",
      expect.objectContaining({
        nombre: "Bóveda Principal USD",
        saldo_ajustado: undefined,
        motivo_reajuste: undefined,
      }),
    );
  });

  it("requires adjustment reason and submits saldo_ajustado=0 when explicitly setting balance to 0", async () => {
    const updateSpy = vi.fn().mockResolvedValue(undefined);
    const closeSpy = vi.fn();

    const mockAccount: CashAccount = {
      id: "caja-1",
      nombre: "Caja Chica",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 100,
      saldo_actual_ves: 4000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    render(
      <AccountModal
        open={true}
        onClose={closeSpy}
        currentUserId="usr-1"
        currentExchangeRate={40}
        onSubmit={vi.fn()}
        editingAccount={mockAccount}
        onUpdate={updateSpy}
      />,
    );

    const saldoInput = screen.getByLabelText(/Nuevo saldo/i);
    fireEvent.change(saldoInput, { target: { value: "0" } });

    expect(screen.getByText(/Diferencia contable:/i)).toBeInTheDocument();
    const motivoInput = screen.getByLabelText(/Motivo del reajuste/i);
    fireEvent.change(motivoInput, { target: { value: "Cierre de caja en cero" } });

    fireEvent.click(screen.getByRole("button", { name: /guardar/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "caja-1",
        expect.objectContaining({
          nombre: "Caja Chica",
          saldo_ajustado: 0,
          motivo_reajuste: "Cierre de caja en cero",
        }),
      );
    });
  });
});
