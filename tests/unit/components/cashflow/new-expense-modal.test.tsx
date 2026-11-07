import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NewExpenseModal } from "@/components/cashflow/new-expense-modal";
import type { CashAccount } from "@/types";

const mockAccounts: CashAccount[] = [
  {
    id: "acc-usd",
    nombre: "Caja Bóveda USD",
    tipo: "efectivo_usd",
    moneda: "USD",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  {
    id: "acc-ves",
    nombre: "Banesco Pago Móvil",
    tipo: "banco_ves",
    moneda: "VES",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
];

describe("NewExpenseModal (Rial Fintech Style)", () => {
  it("renders Rial layout: currency toggle, hero amount, account selector, keypad", () => {
    render(
      <NewExpenseModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText("Registrar Gasto")).toBeInTheDocument();
    expect(screen.getByText("Egreso")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\$ Dólares/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Bs Bolívares/i })).toBeInTheDocument();
    expect(screen.getByText(/Caja Bóveda USD/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Categoría/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hoy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Referencia" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Doble cero" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar Gasto" })).toBeInTheDocument();
  });

  it("updates hero amount via numeric keypad", () => {
    render(
      <NewExpenseModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={vi.fn()}
      />
    );

    // Initial amount display
    expect(screen.getByText("0,00")).toBeInTheDocument();

    // Tap 5, then comma, then 5
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Coma decimal" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));

    expect(screen.getByText("5,5")).toBeInTheDocument();
  });

  it("switches currency between USD and VES", () => {
    render(
      <NewExpenseModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={vi.fn()}
      />
    );

    // Default currency is USD
    expect(screen.getByText("$")).toBeInTheDocument();

    // Click Bs Bolívares
    fireEvent.click(screen.getByRole("button", { name: /Bs Bolívares/i }));
    expect(screen.getByText("Bs")).toBeInTheDocument();
  });

  it("submits valid expense successfully", async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);
    const handleClose = vi.fn();

    render(
      <NewExpenseModal
        open={true}
        onClose={handleClose}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={handleSubmit}
      />
    );

    // Enter amount 20 (tap 2, 0)
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));

    // Fill description
    const descInput = screen.getByPlaceholderText(/Tu gasto o concepto.../i);
    fireEvent.change(descInput, { target: { value: "Almuerzo de ruta" } });

    // Submit via keypad submit button
    const submitBtn = screen.getByRole("button", { name: "Guardar Gasto" });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledTimes(1);
    });

    expect(handleSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "egreso",
        monto: 20,
        moneda: "USD",
        caja_cuenta_id: "acc-usd",
        notas: "Almuerzo de ruta",
      })
    );
  });
});
