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

    expect(screen.getByText("Registrar Egreso")).toBeInTheDocument();
    expect(screen.getAllByText("Egreso").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: "Dólares" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bolívares" })).toBeInTheDocument();
    expect(screen.getByText(/Caja Bóveda USD/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Combustible/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fecha: Hoy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Referencia/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^guardar$/i })).toBeInTheDocument();

    // El teclado no se abre automáticamente; se despliega al dar click en el monto
    expect(screen.queryByRole("dialog", { name: /teclado numérico/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));
    expect(screen.getByRole("button", { name: "Doble cero" })).toBeInTheDocument();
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

    // Abrir teclado tocando el monto
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));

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

    // Click Bolívares
    fireEvent.click(screen.getByRole("button", { name: "Bolívares" }));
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

    // Abrir teclado tocando el monto
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));

    // Enter amount 20 (tap 2, 0)
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));

    // Cerrar teclado para ver los campos del formulario
    fireEvent.click(screen.getByRole("button", { name: "Cerrar teclado" }));

    // Fill description
    const descInput = screen.getByPlaceholderText(/Detalle del egreso o concepto/i);
    fireEvent.change(descInput, { target: { value: "Almuerzo de ruta" } });

    // Submit via form submit button
    const submitBtn = screen.getByRole("button", { name: /^guardar$/i });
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

  it("toggles to Ingreso mode, updates title, badge and submits as ingreso", async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <NewExpenseModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={handleSubmit}
      />
    );

    // Switch to ingreso
    fireEvent.click(screen.getByRole("button", { name: "Ingreso" }));

    expect(screen.getByText("Registrar Ingreso")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Categoría: Cobro de Pedido/i })).toBeInTheDocument();

    // Enter amount 50
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar teclado" }));

    const submitBtn = screen.getByRole("button", { name: /^guardar$/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: "ingreso",
          categoria: "cobro_pedido",
          monto: 50,
        })
      );
    });
  });

  it("allows selecting Reembolsos category when in Ingreso mode and submits as ingreso", async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <NewExpenseModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        isSupervisorOnly={false}
        onSubmit={handleSubmit}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Ingreso" }));

    // Open category popover and pick Reembolsos
    fireEvent.click(screen.getByRole("button", { name: /Categoría: Cobro de Pedido/i }));
    fireEvent.click(screen.getByRole("option", { name: "Reembolsos" }));

    expect(screen.getByRole("button", { name: /Categoría: Reembolsos/i })).toBeInTheDocument();

    // Enter amount 35
    fireEvent.click(screen.getByRole("button", { name: /Editar monto con teclado numérico/i }));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar teclado" }));

    fireEvent.click(screen.getByRole("button", { name: /^guardar$/i }));

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: "ingreso",
          categoria: "reembolso",
          monto: 35,
        })
      );
    });
  });
});
