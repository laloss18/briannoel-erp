import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MovementDetailDrawer } from "@/components/cashflow/movement-detail-drawer";
import type { CashAccount, CashFlowMovement, Profile } from "@/types";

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

const mockOperator: Profile = {
  id: "usr-admin",
  name: "Carlos Méndez",
  role: "admin",
  email: "admin@briannoel.com",
  phone: "04141234567",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const mockMovement: CashFlowMovement = {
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

describe("MovementDetailDrawer", () => {
  it("renders movement details cleanly and closes when clicking Cerrar", () => {
    const closeSpy = vi.fn();

    render(
      <MovementDetailDrawer
        open={true}
        onClose={closeSpy}
        movement={mockMovement}
        originAccount={mockOriginAccount}
        operator={mockOperator}
        currentExchangeRate={45.58}
      />,
    );

    expect(screen.getByText("Detalle de movimiento")).toBeInTheDocument();
    expect(screen.getByText("Saldo Inicial de Cuenta")).toBeInTheDocument();
    expect(screen.getByText("+$50.00")).toBeInTheDocument();
    expect(screen.getByText("Caja Principal Maracay")).toBeInTheDocument();
    expect(screen.getByText("Carlos Méndez")).toBeInTheDocument();
    expect(screen.getByText("APERTURA-CUENTA")).toBeInTheDocument();
    expect(screen.getByText("Saldo inicial apertura de caja")).toBeInTheDocument();

    const closeBtn = screen.getByRole("button", { name: /^cerrar$/i });
    fireEvent.click(closeBtn);
    expect(closeSpy).toHaveBeenCalled();
  });

  it("allows owner/admin to edit or delete a movement with confirmation", async () => {
    const closeSpy = vi.fn();
    const editSpy = vi.fn();
    const deleteSpy = vi.fn().mockResolvedValue(undefined);

    render(
      <MovementDetailDrawer
        open={true}
        onClose={closeSpy}
        movement={mockMovement}
        originAccount={mockOriginAccount}
        operator={mockOperator}
        canApprove={true}
        currentExchangeRate={45.58}
        onEditMovement={editSpy}
        onDeleteMovement={deleteSpy}
      />,
    );

    const editBtn = screen.getByRole("button", { name: /editar/i });
    fireEvent.click(editBtn);
    expect(editSpy).toHaveBeenCalledWith(mockMovement);
    expect(closeSpy).toHaveBeenCalled();

    const deleteBtn = screen.getByRole("button", { name: /borrar/i });
    fireEvent.click(deleteBtn);
    expect(
      screen.getByText(/¿eliminar este movimiento de tesorería\?/i),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", { name: /confirmar/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith("mov-saldo-inicial");
    });
  });
});
