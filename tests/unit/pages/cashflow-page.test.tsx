import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import FlujoEfectivoPage from "@/app/(app)/flujo-efectivo/page";
import * as sessionModule from "@/lib/session/session-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("FlujoEfectivoPage (ADR-42, UJ-07)", () => {
  beforeEach(() => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: {
        id: "00000000-0000-4000-8000-0000000000f1",
        role: "owner",
        name: "María Pérez",
        phone: "+584121112233",
        email: "maria.perez@briannoel.com",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      ready: true,
      authMode: "mock",
      signIn: vi.fn(),
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });
  });

  it("renders page header, accounts, and movements without top action buttons outside FAB", async () => {
    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
      expect(screen.getByText(/Tesorería Consolidada/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Cuenta Bóveda USD/i)[0]).toBeInTheDocument();
    });

    expect(screen.getAllByText(/Banesco Pago Móvil/i)[0]).toBeInTheDocument();

    // Top action buttons outside FAB must be suppressed
    expect(screen.queryByRole("button", { name: /registrar egreso \/ ingreso/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^traspaso$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^reembolso$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^categorías$/i })).not.toBeInTheDocument();

    // Movements list
    expect(screen.getByText(/Movimientos de Tesorería/i)).toBeInTheDocument();
  }, 15000);

  it("opens new movement modal when receiving fab-cashflow-action gasto", async () => {
    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    window.dispatchEvent(
      new CustomEvent("fab-cashflow-action", { detail: { action: "gasto" } }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Registrar Egreso/i }),
      ).toBeInTheDocument();
    }, { timeout: 10000 });

    expect(screen.getByRole("button", { name: /Categoría:/i })).toBeInTheDocument();
  }, 15000);

  it("ignores transfer FAB action for supervisor role", async () => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: {
        id: "00000000-0000-4000-8000-0000000000f3",
        role: "supervisor",
        name: "José García",
        phone: "+584245556677",
        email: "jose.garcia@briannoel.com",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      ready: true,
      authMode: "mock",
      signIn: vi.fn(),
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });

    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    window.dispatchEvent(
      new CustomEvent("fab-cashflow-action", { detail: { action: "traspaso" } }),
    );

    expect(screen.queryByRole("heading", { name: /transferencia entre cuentas/i })).not.toBeInTheDocument();
  });

  it("renders unified workspace with Por liquidar filter and ignores legacy reembolso FAB action", async () => {
    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    // 1. Unified workspace removes the top Tesorería | Cuentas por Pagar split toggle
    expect(screen.queryByRole("button", { name: /^cuentas por pagar/i })).not.toBeInTheDocument();
    expect(screen.getByText("Compromisos por liquidar")).toBeInTheDocument();

    // 2. Exposes "Por liquidar" filter pill in the movement ledger
    const porLiquidarBtn = screen.getByRole("button", { name: /^por liquidar \(/i });
    expect(porLiquidarBtn).toBeInTheDocument();
    fireEvent.click(porLiquidarBtn);

    // 3. Legacy reembolso FAB action should no longer open a dedicated Refund modal
    window.dispatchEvent(
      new CustomEvent("fab-cashflow-action", { detail: { action: "reembolso" } }),
    );
    expect(screen.queryByRole("heading", { name: /reembolsos y reintegros/i })).not.toBeInTheDocument();
  });
});
