import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import GestionZonasPage from "@/app/(app)/zonas/page";
import * as sessionModule from "@/lib/session/session-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ZonesPage", () => {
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

  it("renders CardMenu context menu for each zone card", async () => {
    render(<GestionZonasPage />);

    await waitFor(() => {
      expect(screen.getByText("Gestión de Zonas")).toBeInTheDocument();
    });

    const menuButtons = screen.getAllByRole("button", { name: /más opciones/i });
    expect(menuButtons.length).toBeGreaterThan(0);

    fireEvent.click(menuButtons[0]);

    expect(screen.getByText("Editar")).toBeInTheDocument();
    expect(screen.getByText("Eliminar")).toBeInTheDocument();
  }, 15000);

  it("filters zones with FilterSearchBar and opens SheetDrawer to order by customers", async () => {
    render(<GestionZonasPage />);

    await waitFor(() => {
      expect(screen.getByText("Gestión de Zonas")).toBeInTheDocument();
    });

    // Verify search input
    const searchInput = screen.getByLabelText("Buscar zonas");
    expect(searchInput).toBeInTheDocument();

    // Verify KPI indicators on cards
    expect(screen.getAllByText(/activos/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Por cobrar/i).length).toBeGreaterThan(0);

    // Open filters sheet drawer
    const filterBtn = screen.getByRole("button", { name: /filtros/i });
    fireEvent.click(filterBtn);

    expect(await screen.findByText("Filtros y Ordenamiento")).toBeInTheDocument();
    expect(screen.getByText("Mayor cantidad de clientes")).toBeInTheDocument();

    // Select sort by customers
    fireEvent.click(screen.getByText("Mayor cantidad de clientes"));
    fireEvent.click(screen.getByRole("button", { name: /listo/i }));
  }, 15000);

  it("renders desktop-only Nueva Zona button in PageHeader and opens modal via FAB event with cascading Venezuelan states and municipalities", async () => {
    render(<GestionZonasPage />);

    await waitFor(() => {
      expect(screen.getByText("Gestión de Zonas")).toBeInTheDocument();
    });

    // Desktop-only button in PageHeader (hidden on mobile where FAB handles it)
    const headerButton = screen.getByRole("button", { name: /^nueva zona$/i });
    expect(headerButton).toHaveClass("hidden", "md:inline-flex");

    // Dispatch FAB custom event
    fireEvent(
      window,
      new CustomEvent("fab-zonas-action", {
        detail: { action: "nueva-zona" },
      }),
    );

    expect(await screen.findByRole("heading", { name: "Nueva Zona" })).toBeInTheDocument();

    // Verify Combobox fields
    const stateInput = screen.getByPlaceholderText("Escribe o selecciona un estado...");
    expect(stateInput).toBeInTheDocument();

    // Municipality starts disabled until an estado is selected
    const munInput = screen.getByPlaceholderText("Selecciona primero un estado...");
    expect(munInput).toBeDisabled();

    // Click chevron to view suggested states list
    const stateChevron = screen.getAllByRole("button", { name: /ver opciones sugeridas/i })[0];
    fireEvent.click(stateChevron);

    // Verify presence of Venezuelan states (e.g. Amazonas, Aragua, Carabobo, Zulia)
    expect(screen.getByRole("button", { name: /amazonas/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /aragua/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /carabobo/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /zulia/i })).toBeInTheDocument();

    // Select Carabobo
    fireEvent.click(screen.getByRole("button", { name: /carabobo/i }));

    // Now municipality input is enabled with proper placeholder
    expect(screen.getByPlaceholderText("Escribe o selecciona un municipio...")).not.toBeDisabled();

    // Open municipality suggested options
    const munChevron = screen.getAllByRole("button", { name: /ver opciones sugeridas/i })[1];
    fireEvent.click(munChevron);

    // Verify Carabobo municipalities are suggested
    expect(screen.getByRole("button", { name: /valencia/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /naguanagua/i })).toBeInTheDocument();

    // Select Valencia
    fireEvent.click(screen.getByRole("button", { name: /valencia/i }));
    expect(screen.getByDisplayValue("Valencia")).toBeInTheDocument();
  }, 15000);
});
