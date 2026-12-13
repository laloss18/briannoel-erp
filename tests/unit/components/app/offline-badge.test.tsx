import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OfflineBadge } from "@/components/app/offline-badge";
import type { PendingMutation } from "@/lib/data/offline/types";

const mockUseConnectivity = vi.fn();
const mockUseSync = vi.fn();

vi.mock("@/lib/connectivity/connectivity-provider", () => ({
  useConnectivity: () => mockUseConnectivity(),
}));

vi.mock("@/lib/sync/sync-context", () => ({
  useSync: () => mockUseSync(),
}));

function buildSyncState(overrides: Record<string, unknown> = {}) {
  return {
    pendingCount: 0,
    pendingMutations: [] as PendingMutation[],
    pendingBlobsCount: 0,
    sincronizando: false,
    ultimoSync: null,
    realtimeStatus: "offline",
    conflictoActual: null,
    conflictHistory: [],
    descartarConflicto: vi.fn(),
    limpiarHistorialConflictos: vi.fn(),
    descartarMutacion: vi.fn(async () => {}),
    sincronizarAhora: vi.fn(async () => ({
      sincronizados: 0,
      conflictos: 0,
      errores: 0,
      detallesConflictos: [],
    })),
    ...overrides,
  };
}

describe("OfflineBadge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays 'En línea' when online with zero pending mutations and announces live status", () => {
    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue(buildSyncState());

    render(<OfflineBadge />);
    expect(screen.getByText("En línea")).toBeInTheDocument();
    expect(screen.getByTestId("offline-badge")).toHaveClass("h-8", "rounded-full");
    expect(screen.getByRole("status")).toHaveTextContent("En línea y sincronizado.");
    expect(screen.getByTestId("offline-badge")).toHaveAttribute("aria-expanded", "false");
  });

  it("opens SyncStatusDrawer on click and triggers sincronizarAhora() from 'Sincronizar ahora'", () => {
    const mockSync = vi.fn(async () => ({
      sincronizados: 3,
      conflictos: 0,
      errores: 0,
      detallesConflictos: [],
    }));

    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue(
      buildSyncState({
        pendingCount: 3,
        pendingMutations: [
          {
            id: "m-1",
            entidad: "cliente",
            accion: "create",
            registroId: "cli-1",
            payload: {},
            version: 1,
            timestamp: "2026-12-03T12:00:00.000Z",
            intentos: 0,
          },
        ],
        sincronizarAhora: mockSync,
      }),
    );

    render(<OfflineBadge />);
    const badgeBtn = screen.getByTestId("offline-badge");
    expect(badgeBtn).toHaveAttribute(
      "aria-label",
      "3 cambios pendientes por sincronizar. Ver estado de sincronización",
    );
    expect(screen.getByText("Sincronizar")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    fireEvent.click(badgeBtn);

    expect(badgeBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { name: "Estado de sincronización" })).toBeInTheDocument();

    const syncNowBtn = screen.getByRole("button", { name: /sincronizar ahora/i });
    fireEvent.click(syncNowBtn);
    expect(mockSync).toHaveBeenCalledTimes(1);
  });

  it("displays 'Sin conexión' with pending count when offline", () => {
    mockUseConnectivity.mockReturnValue({ online: false });
    mockUseSync.mockReturnValue(
      buildSyncState({
        pendingCount: 2,
      }),
    );

    render(<OfflineBadge />);
    expect(screen.getByText("Sin conexión")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Sin conexión. 2 cambios pendientes por sincronizar.",
    );
  });

  it("displays sync error badge when any pending mutation has ultimoError", () => {
    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue(
      buildSyncState({
        pendingCount: 1,
        pendingMutations: [
          {
            id: "m-err",
            entidad: "pedido",
            accion: "update",
            registroId: "ped-1",
            payload: {},
            version: 1,
            timestamp: "2026-12-03T12:00:00.000Z",
            intentos: 1,
            ultimoError: "Error de red",
          },
        ],
      }),
    );

    render(<OfflineBadge />);
    expect(screen.getByText("Error de sync")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Error de sincronización pendiente.");
  });
});
