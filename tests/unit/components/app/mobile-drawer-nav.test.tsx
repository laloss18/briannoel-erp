import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MobileDrawerNav } from "@/components/app/mobile-drawer-nav";
import { useSession } from "@/lib/session/session-provider";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: vi.fn(),
}));

const mockPush = vi.fn();
const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/pedidos",
}));

describe("MobileDrawerNav", () => {
  const mockSignOut = vi.fn();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not render when open is false", () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "usr-1",
        name: "Carlos Rodríguez",
        role: "owner",
        email: "carlos@briannoel.test",
        phone: "+584121234567",
        active: true,
      },
      signOut: mockSignOut,
    } as unknown as ReturnType<typeof useSession>);

    const { container } = render(<MobileDrawerNav open={false} onClose={mockOnClose} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders brand, user profile, role-specific navigation links, and handles close", () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "usr-1",
        name: "Carlos Rodríguez",
        role: "owner",
        email: "carlos@briannoel.test",
        phone: "+584121234567",
        active: true,
      },
      signOut: mockSignOut,
    } as unknown as ReturnType<typeof useSession>);

    render(<MobileDrawerNav open={true} onClose={mockOnClose} />);

    expect(screen.getByText("Briannoel")).toBeInTheDocument();
    expect(screen.getByText("Carlos Rodríguez")).toBeInTheDocument();
    expect(screen.getByText("Dueño")).toBeInTheDocument();

    // Owner should see Flujo de Efectivo, Nóminas, Stock, Zonas, etc.
    expect(screen.getByText("Flujo de Efectivo")).toBeInTheDocument();
    expect(screen.getByText("Nóminas e Incentivos")).toBeInTheDocument();
    expect(screen.getByText("Pedidos")).toBeInTheDocument();
    expect(screen.getByText("Cobros y Caja")).toBeInTheDocument();

    // Clicking close button
    const closeBtn = screen.getByLabelText("Cerrar menú");
    fireEvent.click(closeBtn);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("filters out restricted navigation items for promotor role", () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "usr-2",
        name: "Pedro Promotor",
        role: "promotor",
        email: "pedro@briannoel.test",
        phone: "+584129999999",
        active: true,
      },
      signOut: mockSignOut,
    } as unknown as ReturnType<typeof useSession>);

    render(<MobileDrawerNav open={true} onClose={mockOnClose} />);

    expect(screen.getByText("Pedidos")).toBeInTheDocument();
    expect(screen.getByText("Clientes")).toBeInTheDocument();
    expect(screen.getByText("Indicadores (KPIs)")).toBeInTheDocument();

    // Promotor does not have access to Flujo de Efectivo, Cobros, Nóminas
    expect(screen.queryByText("Flujo de Efectivo")).not.toBeInTheDocument();
    expect(screen.queryByText("Cobros y Caja")).not.toBeInTheDocument();
    expect(screen.queryByText("Nóminas e Incentivos")).not.toBeInTheDocument();
  });

  it("handles Escape key to close the drawer", () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "usr-1",
        name: "Carlos Rodríguez",
        role: "owner",
        email: "carlos@briannoel.test",
        phone: "+584121234567",
        active: true,
      },
      signOut: mockSignOut,
    } as unknown as ReturnType<typeof useSession>);

    render(<MobileDrawerNav open={true} onClose={mockOnClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("signs out and redirects when clicking Cerrar Sesión", () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "usr-1",
        name: "Carlos Rodríguez",
        role: "owner",
        email: "carlos@briannoel.test",
        phone: "+584121234567",
        active: true,
      },
      signOut: mockSignOut,
    } as unknown as ReturnType<typeof useSession>);

    render(<MobileDrawerNav open={true} onClose={mockOnClose} />);
    const logoutBtn = screen.getByRole("button", { name: /cerrar sesión/i });
    fireEvent.click(logoutBtn);

    expect(mockOnClose).toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("remains visible on tablet viewports (lg:hidden, not md:hidden) matching SideNav breakpoint", () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "usr-1",
        name: "Carlos Rodríguez",
        role: "owner",
        email: "carlos@briannoel.test",
        phone: "+584121234567",
        active: true,
      },
      signOut: mockSignOut,
    } as unknown as ReturnType<typeof useSession>);

    render(<MobileDrawerNav open={true} onClose={mockOnClose} />);
    const dialog = screen.getByRole("dialog", { name: "Menú de Navegación Principal" });
    expect(dialog.className).toContain("lg:hidden");
    expect(dialog.className).not.toContain("md:hidden");
  });
});
