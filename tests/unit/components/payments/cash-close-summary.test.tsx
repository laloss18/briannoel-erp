import { describe, it, expect, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { CashCloseSummary } from "@/components/payments/cash-close-summary";
import type { ReconciliationSummary } from "@/lib/domain/reconciliation";

const mockSummary: ReconciliationSummary = {
  totalCobros: 5,
  totalUsd: 250,
  totalVerificadoUsd: 150,
  totalPendienteUsd: 100,
  cobrosVerificadosCount: 3,
  cobrosPendientesCount: 2,
  pctVerificado: 60,
  porMetodo: {
    efectivo_usd: { metodo: "efectivo_usd", label: "Efectivo USD", cantidad: 2, totalUsd: 100, totalVes: 0, verificadosCount: 2, pendientesCount: 0 },
    efectivo_bs: { metodo: "efectivo_bs", label: "Efectivo Bs", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    pago_movil: { metodo: "pago_movil", label: "Pago Móvil", cantidad: 2, totalUsd: 100, totalVes: 4000, verificadosCount: 1, pendientesCount: 1 },
    transferencia: { metodo: "transferencia", label: "Transferencia", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    zelle: { metodo: "zelle", label: "Zelle", cantidad: 1, totalUsd: 50, totalVes: 0, verificadosCount: 0, pendientesCount: 1 },
    binance: { metodo: "binance", label: "Binance", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    saldo_a_favor: { metodo: "saldo_a_favor", label: "Saldo a favor", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    efectivo_eur: { metodo: "efectivo_eur", label: "Efectivo EUR", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
    transferencia_eur: { metodo: "transferencia_eur", label: "Transferencia EUR", cantidad: 0, totalUsd: 0, totalVes: 0, verificadosCount: 0, pendientesCount: 0 },
  },
  metodosActivos: [
    { metodo: "efectivo_usd", label: "Efectivo USD", cantidad: 2, totalUsd: 100, totalVes: 0, verificadosCount: 2, pendientesCount: 0 },
    { metodo: "pago_movil", label: "Pago Móvil", cantidad: 2, totalUsd: 100, totalVes: 4000, verificadosCount: 1, pendientesCount: 1 },
    { metodo: "zelle", label: "Zelle", cantidad: 1, totalUsd: 50, totalVes: 0, verificadosCount: 0, pendientesCount: 1 },
  ],
};

describe("CashCloseSummary", () => {
  it("displays cash reconciliation summary, amounts, and verified percentage", () => {
    render(<CashCloseSummary resumen={mockSummary} />);

    expect(screen.getByText("Arqueo de jornada")).toBeInTheDocument();
    expect(screen.getByText("$100.00")).toBeInTheDocument();
    expect(screen.getByText(/60%/)).toBeInTheDocument();
  });

  it("allows expanding and collapsing payment method breakdown", () => {
    render(<CashCloseSummary resumen={mockSummary} />);

    const toggleBtn = screen.getByRole("button", { name: /desglose/i });
    expect(screen.queryByText("Efectivo USD")).not.toBeInTheDocument();

    act(() => {
      fireEvent.click(toggleBtn);
    });
    expect(screen.getByText("Efectivo USD")).toBeInTheDocument();
    expect(screen.getByText("Pago Móvil")).toBeInTheDocument();
    expect(screen.getByText("Zelle")).toBeInTheDocument();

    act(() => {
      fireEvent.click(toggleBtn);
    });
    expect(screen.queryByText("Efectivo USD")).not.toBeInTheDocument();
  });

  it("executes onFiltrarPendientes callback when clicking filter action", () => {
    const onFiltrarPendientes = vi.fn();
    render(<CashCloseSummary resumen={mockSummary} onFiltrarPendientes={onFiltrarPendientes} />);

    const filterBtn = screen.getByRole("button", { name: /ver pendientes/i });
    fireEvent.click(filterBtn);

    expect(onFiltrarPendientes).toHaveBeenCalledTimes(1);
  });

  it("displays period selector and executes onCambiarPeriodo on click", () => {
    const onCambiarPeriodo = vi.fn();
    render(<CashCloseSummary resumen={mockSummary} periodo="hoy" onCambiarPeriodo={onCambiarPeriodo} />);

    expect(screen.getByRole("button", { name: "Esta semana" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Esta semana" }));
    expect(onCambiarPeriodo).toHaveBeenCalledWith("semana");
  });
});
