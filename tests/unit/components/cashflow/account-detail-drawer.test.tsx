import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountDetailDrawer } from "@/components/cashflow/account-detail-drawer";
import type { CashAccount, CashFlowMovement } from "@/types";

const mockAccount: CashAccount = {
  id: "acc-1",
  nombre: "Bóveda Principal USD",
  tipo: "efectivo_usd",
  moneda: "USD",
  saldo_actual_usd: 250,
  saldo_actual_ves: 10000,
  activo: true,
  es_predeterminada: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("AccountDetailDrawer", () => {
  it("renders account details without nested boxes and triggers edit/delete", () => {
    const editSpy = vi.fn();
    const deleteSpy = vi.fn();
    const closeSpy = vi.fn();

    render(
      <AccountDetailDrawer
        open={true}
        onClose={closeSpy}
        account={mockAccount}
        onEditAccount={editSpy}
        onDeleteAccount={deleteSpy}
      />,
    );

    expect(screen.getByText("Bóveda Principal USD")).toBeInTheDocument();
    expect(screen.getByText("Saldo actual")).toBeInTheDocument();
    expect(screen.getByText("$250.00")).toBeInTheDocument();

    const editBtn = screen.getByRole("button", { name: /^editar$/i });
    fireEvent.click(editBtn);
    expect(closeSpy).toHaveBeenCalled();
    expect(editSpy).toHaveBeenCalledWith(mockAccount);

    const deleteBtn = screen.getByRole("button", { name: /eliminar cuenta/i });
    fireEvent.click(deleteBtn);
    expect(deleteSpy).toHaveBeenCalledWith(mockAccount);
  });

  it("renders linked movements grouped by date with daily sums, filters by Ingresos/Egresos, and has no filter button", () => {
    const selectMovementSpy = vi.fn();
    const closeSpy = vi.fn();

    const linkedMovements: CashFlowMovement[] = [
      {
        id: "mov-in",
        caja_cuenta_id: "acc-1",
        tipo: "ingreso",
        categoria: "reembolso",
        monto: 50,
        moneda: "USD",
        monto_usd: 50,
        tasa_aplicada: 40,
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-11-12T10:00:00Z",
        notas: "Reembolso proveedor",
        created_at: "2026-11-12T10:00:00Z",
        updated_at: "2026-11-12T10:00:00Z",
      },
      {
        id: "mov-out",
        caja_cuenta_id: "acc-1",
        tipo: "egreso",
        categoria: "combustible",
        monto: 20,
        moneda: "USD",
        monto_usd: 20,
        tasa_aplicada: 40,
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-11-11T09:00:00Z",
        notas: "Gasolina camión",
        created_at: "2026-11-11T09:00:00Z",
        updated_at: "2026-11-11T09:00:00Z",
      },
      {
        id: "mov-other",
        caja_cuenta_id: "acc-other",
        tipo: "egreso",
        categoria: "flete",
        monto: 15,
        moneda: "USD",
        monto_usd: 15,
        tasa_aplicada: 40,
        estado: "aprobado",
        registrado_por: "usr-1",
        fecha: "2026-11-12T11:00:00Z",
        notas: "No debe mostrarse",
        created_at: "2026-11-12T11:00:00Z",
        updated_at: "2026-11-12T11:00:00Z",
      },
    ];

    render(
      <AccountDetailDrawer
        open={true}
        onClose={closeSpy}
        account={mockAccount}
        movements={linkedMovements}
        onSelectMovement={selectMovementSpy}
      />,
    );

    expect(screen.getByText(/Movimientos de esta cuenta/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /filtrar en lista/i })).not.toBeInTheDocument();
    expect(screen.getByText("12 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("11 Nov 2026")).toBeInTheDocument();
    expect(screen.getAllByText("+$50.00").length).toBeGreaterThanOrEqual(2); // header sum + row
    expect(screen.getAllByText("-$20.00").length).toBeGreaterThanOrEqual(2); // header sum + row
    expect(screen.getByText("Reembolso proveedor")).toBeInTheDocument();
    expect(screen.getByText("Gasolina camión")).toBeInTheDocument();
    expect(screen.queryByText("No debe mostrarse")).not.toBeInTheDocument();

    // Filter internal list to Ingresos
    fireEvent.click(screen.getByRole("button", { name: "Ingresos" }));
    expect(screen.getByText("Reembolso proveedor")).toBeInTheDocument();
    expect(screen.queryByText("Gasolina camión")).not.toBeInTheDocument();

    // Clicking movement triggers onSelectMovement
    fireEvent.click(screen.getByText("Reembolso proveedor"));
    expect(selectMovementSpy).toHaveBeenCalledWith(linkedMovements[0]);
  });
});
