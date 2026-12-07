import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TransferModal } from "@/components/cashflow/transfer-modal";
import type { CashAccount } from "@/types";

const mockAccounts: CashAccount[] = [
  {
    id: "acc-caja",
    nombre: "Caja Bóveda USD",
    tipo: "efectivo_usd",
    moneda: "USD",
    saldo_actual_usd: 1200,
    saldo_actual_ves: 48000,
    activo: true,
    es_predeterminada: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "acc-banco",
    nombre: "Banesco Bs",
    tipo: "banco_ves",
    moneda: "VES",
    saldo_actual_usd: 500,
    saldo_actual_ves: 20000,
    activo: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];

describe("TransferModal", () => {
  it("renders currency toggle, hero amount, origin/dest selectors with popover, and submits transfer", async () => {
    const submitSpy = vi.fn().mockResolvedValue(undefined);
    const closeSpy = vi.fn();

    render(
      <TransferModal
        open={true}
        onClose={closeSpy}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onSubmit={submitSpy}
      />,
    );

    expect(screen.getByText("Transferencia entre Cuentas")).toBeInTheDocument();
    expect(screen.getByText("Desde")).toBeInTheDocument();
    expect(screen.getByText("Hacia")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dólares" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bolívares" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Euros" })).toBeInTheDocument();

    // Abrir teclado pulsando en el hero amount
    const heroBtn = screen.getByLabelText(/ingresar monto a transferir/i);
    fireEvent.click(heroBtn);

    // Ingresar 150 en el keypad
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));

    // Cerrar teclado pulsando Cerrar teclado
    fireEvent.click(screen.getByRole("button", { name: /cerrar teclado/i }));

    // Escribir descripción
    const notesInput = screen.getByLabelText(/descripción/i);
    fireEvent.change(notesInput, { target: { value: "Depósito bancario semanal" } });

    // Enviar formulario pulsando Guardar
    const saveBtn = screen.getByRole("button", { name: /^guardar$/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          caja_origen_id: "acc-caja",
          caja_destino_id: "acc-banco",
          monto: 150,
          moneda: "USD",
          notas: "Depósito bancario semanal",
        }),
      );
    });

    expect(closeSpy).toHaveBeenCalled();
  });

  it("swaps origin and destination accounts when clicking swap button", () => {
    render(
      <TransferModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
      />,
    );

    const originBtn = screen.getByLabelText(/cuenta de origen/i);
    const destBtn = screen.getByLabelText(/cuenta de destino/i);

    expect(originBtn).toHaveTextContent("Caja Bóveda USD");
    expect(destBtn).toHaveTextContent("Banesco Bs");

    const swapBtn = screen.getByRole("button", { name: /invertir cuentas/i });
    fireEvent.click(swapBtn);

    expect(screen.getByLabelText(/cuenta de origen/i)).toHaveTextContent("Banesco Bs");
    expect(screen.getByLabelText(/cuenta de destino/i)).toHaveTextContent("Caja Bóveda USD");
  });

  it("opens popover to change origin account", () => {
    render(
      <TransferModal
        open={true}
        onClose={vi.fn()}
        accounts={mockAccounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onSubmit={vi.fn()}
      />,
    );

    const originBtn = screen.getByLabelText(/cuenta de origen/i);
    fireEvent.click(originBtn);

    expect(screen.getByText("Cuenta de Origen")).toBeInTheDocument();
    const popover = screen.getByText("Cuenta de Origen").closest("div.absolute") as HTMLElement;
    const banescoOption = within(popover).getByRole("button", { name: /Banesco Bs/i });
    fireEvent.click(banescoOption);

    expect(screen.getByLabelText(/cuenta de origen/i)).toHaveTextContent("Banesco Bs");
  });
});
