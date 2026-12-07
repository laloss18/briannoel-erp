import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { FloatingActionButton } from "@/components/app/floating-action-button";
import type { Profile } from "@/types";

let mockUser: Profile = {
  id: "usr-1",
  name: "Dueño Principal",
  role: "owner",
  phone: "+584121112233",
  email: "owner@briannoel.com",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

let currentPath = "/";
const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => currentPath,
  useRouter: () => ({
    push: pushMock,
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
    mockUser = {
      id: "usr-1",
      name: "Dueño Principal",
      role: "owner",
      phone: "+584121112233",
      email: "owner@briannoel.com",
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    };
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

  it("includes Nuevo Cliente and Nuevo Pedido in home speed dial for supervisor", () => {
    currentPath = "/";
    mockUser = {
      ...mockUser,
      id: "sup-1",
      name: "Supervisor Ruta",
      role: "supervisor",
    };
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones principales/i });
    fireEvent.click(fab);

    expect(screen.getByText("Nuevo Cliente")).toBeInTheDocument();
    expect(screen.getByText("Nuevo Pedido")).toBeInTheDocument();
    expect(screen.getByText("Evaluar Pedidos")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Nuevo Cliente"));
    expect(pushMock).toHaveBeenCalledWith("/clientes/nuevo");
  });

  it("navigates directly to /pedidos/nuevo when clicking FAB on /pedidos", () => {
    currentPath = "/pedidos";
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /nuevo pedido/i });
    expect(fab).toBeInTheDocument();

    fireEvent.click(fab);

    expect(pushMock).toHaveBeenCalledWith("/pedidos/nuevo");
    expect(screen.queryByText("Filtrar Cartera")).not.toBeInTheDocument();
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
    expect(screen.queryByText("Cierre y Conciliación")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Registrar Cobro"));
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "fab-cobros-action",
        detail: { action: "nuevo-cobro" },
      }),
    );
  });

  it("opens speed dial and dispatches fab-payroll-action on /nominas", () => {
    currentPath = "/nominas";
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de nómina/i });
    fireEvent.click(fab);

    expect(screen.getByText("Nuevo Pago")).toBeInTheDocument();
    expect(screen.getByText("Nuevo Anticipo")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Nuevo Anticipo"));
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

  it("opens speed dial and dispatches fab-zonas-action on /zonas", () => {
    currentPath = "/zonas";
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de zonas/i });
    fireEvent.click(fab);

    expect(screen.getByText("Nueva Zona")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Nueva Zona"));
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "fab-zonas-action",
        detail: { action: "nueva-zona" },
      }),
    );
  });

  it("toggles speed dial with backdrop blur and handles Escape on /flujo-efectivo", () => {
    currentPath = "/flujo-efectivo";
    render(<FloatingActionButton />);

    const fab = screen.getByRole("button", { name: /acciones de tesorería/i });
    fireEvent.click(fab);

    expect(screen.getByText("Registrar Movimiento")).toBeInTheDocument();
    expect(screen.getByText("Nueva Transferencia")).toBeInTheDocument();
    expect(screen.queryByText("Nueva Factura")).not.toBeInTheDocument();
    expect(screen.queryByText("Reembolso")).not.toBeInTheDocument();
    expect(screen.getByText("Categorías")).toBeInTheDocument();

    // Press Escape to close
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Registrar Movimiento")).not.toBeInTheDocument();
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
