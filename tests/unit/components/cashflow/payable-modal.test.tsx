import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PayableModal } from "@/components/cashflow/payable-modal";
import type { Supplier, CashAccount } from "@/types";

describe("PayableModal", () => {
  const suppliers: Supplier[] = [
    {
      id: "sup-1",
      nombre: "Molinos & Harinas Carabobo C.A.",
      rif: "J-3049102",
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "sup-2",
      nombre: "Distribuidora Central",
      rif: "J-1029384",
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  const accounts: CashAccount[] = [
    {
      id: "acc-1",
      nombre: "Caja Bóveda USD",
      tipo: "efectivo_usd",
      moneda: "USD",
      saldo_actual_usd: 1500,
      saldo_actual_ves: 60000,
      activo: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];

  it("renders form with combobox supplier selector and clean placeholders", () => {
    const handleClose = vi.fn();
    const handleSubmit = vi.fn();

    render(
      <PayableModal
        open={true}
        onClose={handleClose}
        suppliers={suppliers}
        accounts={accounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onSubmit={handleSubmit}
      />,
    );

    expect(screen.getByText("Registrar Factura / Cuenta por Pagar")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("FAC-0001")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Materia prima, flete, repuestos...")).toBeInTheDocument();
    expect(screen.getByText("A Crédito (Por Pagar)")).toBeInTheDocument();
    expect(screen.getByText("Al Contado (Pagada)")).toBeInTheDocument();
  });

  it("submits invoice on credit by default", async () => {
    const handleClose = vi.fn();
    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <PayableModal
        open={true}
        onClose={handleClose}
        suppliers={suppliers}
        accounts={accounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onSubmit={handleSubmit}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("Materia prima, flete, repuestos..."), {
      target: { value: "Compra de trigo especial" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), {
      target: { value: "250.00" },
    });

    const submitBtn = screen.getByRole("button", { name: /registrar deuda/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          proveedor_id: "sup-1",
          concepto: "Compra de trigo especial",
          monto_total: 250,
          condicion_pago: "credito",
        }),
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("switches to Contado mode, allows selecting account, and submits cash purchase", async () => {
    const handleClose = vi.fn();
    const handleSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <PayableModal
        open={true}
        onClose={handleClose}
        suppliers={suppliers}
        accounts={accounts}
        currentExchangeRate={40}
        currentUserId="usr-1"
        onSubmit={handleSubmit}
      />,
    );

    // Click Contado toggle
    const contadoBtn = screen.getByText("Al Contado (Pagada)");
    fireEvent.click(contadoBtn);

    expect(screen.getByText("Cuenta Pagadora *")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Materia prima, flete, repuestos..."), {
      target: { value: "Repuestos camioneta" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), {
      target: { value: "80.00" },
    });

    const submitBtn = screen.getByRole("button", { name: /registrar y pagar/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          proveedor_id: "sup-1",
          concepto: "Repuestos camioneta",
          monto_total: 80,
          condicion_pago: "contado",
          caja_cuenta_id: "acc-1",
        }),
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
