import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { FloatingActionButton } from "@/components/app/floating-action-button";
import type { Profile } from "@/types";

const mockUser: Profile = {
  id: "usr-1",
  name: "Dueño Principal",
  role: "owner",
  phone: "+584121112233",
  email: "owner@briannoel.com",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

let currentPath = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => currentPath,
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: mockUser,
  }),
}));

describe("FloatingActionButton (Universal Speed Dial)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens speed dial and displays main actions on home route /", () => {
    currentPath = "/";
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones principales/i });
    expect(fab).toBeInTheDocument();

    fireEvent.click(fab);

    expect(screen.getByText("Nuevo Pedido")).toBeInTheDocument();
    expect(screen.getByText("Registrar Cobro")).toBeInTheDocument();
    expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    expect(screen.getByText("Stock de Vehículos")).toBeInTheDocument();
  });

  it("opens speed dial and displays contextual actions on /pedidos", () => {
    currentPath = "/pedidos";
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de pedidos/i });
    expect(fab).toBeInTheDocument();

    fireEvent.click(fab);

    expect(screen.getByText("Nuevo Pedido")).toBeInTheDocument();
    expect(screen.getByText("Filtrar Cartera")).toBeInTheDocument();
  });

  it("opens speed dial and displays contextual actions on /clientes", () => {
    currentPath = "/clientes";
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de clientes/i });
    expect(fab).toBeInTheDocument();

    fireEvent.click(fab);

    expect(screen.getByText("Nuevo Cliente")).toBeInTheDocument();
    expect(screen.getByText("Zonas y Territorios")).toBeInTheDocument();
  });

  it("opens speed dial and dispatches fab-cobros-action on /cobros", () => {
    currentPath = "/cobros";
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de cobros/i });
    fireEvent.click(fab);

    expect(screen.getByText("Registrar Cobro")).toBeInTheDocument();
    expect(screen.getByText("Hoja de Ruta PDF")).toBeInTheDocument();
    expect(screen.getByText("Cierre y Conciliación")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Registrar Cobro"));
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "fab-cobros-action",
        detail: { action: "nuevo-cobro" },
      }),
    );
  });

  it("opens speed dial and dispatches fab-payroll-action on /mas/nominas", () => {
    currentPath = "/mas/nominas";
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de nómina/i });
    fireEvent.click(fab);

    expect(screen.getByText("Pagar Nómina")).toBeInTheDocument();
    expect(screen.getByText("Adelanto / Préstamo")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Adelanto / Préstamo"));
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "fab-payroll-action",
        detail: { action: "adelanto" },
      }),
    );
  });

  it("opens speed dial and dispatches fab-stock-action on /stock", () => {
    currentPath = "/stock";
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de stock/i });
    fireEvent.click(fab);

    expect(screen.getByText("Cargar Stock")).toBeInTheDocument();
    expect(screen.getByText("Devolución / Merma")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Cargar Stock"));
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "fab-stock-action",
        detail: { action: "cargar" },
      }),
    );
  });

  it("toggles speed dial with backdrop blur and handles Escape on /mas/flujo-efectivo", () => {
    currentPath = "/mas/flujo-efectivo";
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de tesorería/i });
    fireEvent.click(fab);

    expect(screen.getByText("Registrar Gasto")).toBeInTheDocument();
    expect(screen.getByText("Nueva Transferencia")).toBeInTheDocument();
    expect(screen.getByText("Nueva Factura")).toBeInTheDocument();
    expect(screen.getByText("Reembolso")).toBeInTheDocument();

    // Press Escape to close
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Registrar Gasto")).not.toBeInTheDocument();
  });

  it("renders null on form creation or edit routes", () => {
    currentPath = "/pedidos/nuevo";
    const { container: c1 } = render(<FloatingActionButton />);
    expect(c1).toBeEmptyDOMElement();

    currentPath = "/clientes/123/editar";
    const { container: c2 } = render(<FloatingActionButton />);
    expect(c2).toBeEmptyDOMElement();
  });

  it("automatically hides when a modal or sheet drawer dialog is open in the document", () => {
    currentPath = "/pedidos";

    // Simulate an open filter modal or sheet drawer dialog in document.body
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.appendChild(dialog);

    const { container, unmount } = render(<FloatingActionButton />);
    expect(container).toBeEmptyDOMElement();

    // Clean up inside act
    act(() => {
      unmount();
      document.body.removeChild(dialog);
    });
  });
});
