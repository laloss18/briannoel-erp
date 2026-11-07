import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import FlujoEfectivoPage from "@/app/(app)/mas/flujo-efectivo/page";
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
      signIn: vi.fn(),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });
  });

  it("renders page header, accounts, and movements for owner", async () => {
    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    expect(screen.getByText(/Tesorería Consolidada/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Caja Bóveda USD/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/Banesco Pago Móvil/i)[0]).toBeInTheDocument();

    // Owner should see Traspaso button
    expect(screen.getByRole("button", { name: /traspaso/i })).toBeInTheDocument();

    // Movements list
    expect(screen.getByText(/Movimientos de Tesorería/i)).toBeInTheDocument();
  });

  it("opens new expense modal when clicking Registrar Gasto", async () => {
    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    const registrarBtn = screen.getByRole("button", { name: /registrar gasto/i });
    fireEvent.click(registrarBtn);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Registrar Gasto/i }),
      ).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /Categoría:/i })).toBeInTheDocument();
  });

  it("hides transfer button for supervisor role", async () => {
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
      signIn: vi.fn(),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });

    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    // Supervisor has no access to account transfer
    expect(screen.queryByRole("button", { name: /traspaso/i })).not.toBeInTheDocument();
    // But can register expenses
    expect(screen.getByRole("button", { name: /registrar gasto/i })).toBeInTheDocument();
  });

  it("switches to accounts payable tab and opens refund modal", async () => {
    render(<FlujoEfectivoPage />);

    await waitFor(() => {
      expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    });

    // 1. Switch to Cuentas por Pagar tab
    const cxpTabBtn = screen.getByRole("button", { name: /cuentas por pagar/i });
    fireEvent.click(cxpTabBtn);

    await waitFor(() => {
      expect(screen.getByText(/Total Deuda por Pagar/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /registrar factura/i })).toBeInTheDocument();

    // 2. Open Refund modal
    const reembolsoBtn = screen.getByRole("button", { name: /reembolso/i });
    fireEvent.click(reembolsoBtn);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /reembolso/i })).toBeInTheDocument();
    });
  });
});
