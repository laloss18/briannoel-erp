import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "@/components/app/header";

const mockChangeCurrencyRef = vi.fn();
const mockPush = vi.fn();
let currentPathname = "/";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "María Pérez", role: "owner" },
    ready: true,
  }),
}));

vi.mock("@/lib/hooks/use-currency-ref", () => ({
  useCurrencyRef: () => ({
    currencyRef: "USD",
    changeCurrencyRef: mockChangeCurrencyRef,
  }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({
    back: vi.fn(),
    push: mockPush,
  }),
}));

vi.mock("@/components/app/offline-badge", () => ({
  OfflineBadge: () => <div data-testid="offline-badge">OfflineBadge</div>,
}));

describe("AppHeader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPathname = "/";
  });

  it("renders logo, offline badge, and user avatar", () => {
    render(<AppHeader />);
    expect(screen.getByText("Briannoel")).toBeInTheDocument();
    expect(screen.getByTestId("offline-badge")).toBeInTheDocument();
  });

  it("hides back button on root routes and main module routes", () => {
    currentPathname = "/";
    const { unmount } = render(<AppHeader />);
    expect(screen.queryByRole("button", { name: "Volver a la vista anterior" })).not.toBeInTheDocument();
    unmount();

    currentPathname = "/flujo-efectivo";
    render(<AppHeader />);
    expect(screen.queryByRole("button", { name: "Volver a la vista anterior" })).not.toBeInTheDocument();
  });

  it("on edit form returns to parent record detail", () => {
    currentPathname = "/pedidos/ped-101/editar";
    render(<AppHeader />);
    const btnBack = screen.getByRole("button", { name: "Volver a la vista anterior" });
    fireEvent.click(btnBack);
    expect(mockPush).toHaveBeenCalledWith("/pedidos/ped-101");
  });

  it("on record detail returns to parent module", () => {
    currentPathname = "/pedidos/ped-101";
    render(<AppHeader />);
    const btnBack = screen.getByRole("button", { name: "Volver a la vista anterior" });
    fireEvent.click(btnBack);
    expect(mockPush).toHaveBeenCalledWith("/pedidos");
  });

  it("on customer detail returns to customers list", () => {
    currentPathname = "/clientes/cli-202";
    render(<AppHeader />);
    const btnBack = screen.getByRole("button", { name: "Volver a la vista anterior" });
    fireEvent.click(btnBack);
    expect(mockPush).toHaveBeenCalledWith("/clientes");
  });

  it("renders global currency selector and switches to EUR", () => {
    render(<AppHeader />);
    const btnUsd = screen.getByRole("button", { name: "$ USD" });
    const btnEur = screen.getByRole("button", { name: "€ EUR" });

    expect(btnUsd).toBeInTheDocument();
    expect(btnEur).toBeInTheDocument();

    fireEvent.click(btnEur);
    expect(mockChangeCurrencyRef).toHaveBeenCalledWith("EUR");
  });

  it("displays the active module title on desktop and sub-route title when navigating deeper", () => {
    currentPathname = "/cobros";
    const { unmount } = render(<AppHeader />);
    expect(screen.getByTestId("header-route-title")).toHaveTextContent("Cobros y Caja");
    unmount();

    currentPathname = "/pedidos/ped-101";
    render(<AppHeader />);
    expect(screen.getByText("Detalle de pedido")).toBeInTheDocument();
  });
});
