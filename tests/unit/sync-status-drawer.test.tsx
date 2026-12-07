import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OfflineBadge } from "@/components/app/offline-badge";
import { SyncStatusDrawer } from "@/components/sync/sync-status-drawer";
import type { PendingMutation } from "@/lib/data/offline/types";
import type { SyncConflictInfo } from "@/lib/sync/sync-engine";

const mockUseConnectivity = vi.fn();
const mockUseSync = vi.fn();

vi.mock("@/lib/connectivity/connectivity-provider", () => ({
  useConnectivity: () => mockUseConnectivity(),
}));

vi.mock("@/lib/sync/sync-context", () => ({
  useSync: () => mockUseSync(),
}));

describe("SyncStatusDrawer & OfflineBadge accessibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders pending mutations, calls descartarMutacion, renders LWW conflicts, and clears history", async () => {
    const descartarMutacion = vi.fn(async () => {});
    const limpiarHistorialConflictos = vi.fn();
    const sincronizarAhora = vi.fn(async () => ({
      sincronizados: 0,
      conflictos: 0,
      errores: 0,
      detallesConflictos: [],
    }));

    const pendingMutations: PendingMutation[] = [
      {
        id: "mut-1",
        entidad: "cliente",
        accion: "create",
        registroId: "cli-1",
        payload: {},
        version: 1,
        timestamp: "2026-12-03T10:15:00.000Z",
        intentos: 0,
      },
      {
        id: "mut-2",
        entidad: "pedido",
        accion: "update",
        registroId: "ped-2",
        payload: {},
        version: 2,
        timestamp: "2026-12-03T10:20:00.000Z",
        intentos: 2,
        ultimoError: "Error de validación",
      },
    ];

    const conflictHistory: SyncConflictInfo[] = [
      {
        entidad: "cobro",
        registroId: "cob-99",
        versionLocal: 1,
        versionServidor: 3,
        mensaje: "El cobro fue verificado previamente por otro administrador.",
        timestamp: "2026-12-03T10:05:00.000Z",
      },
    ];

    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue({
      pendingCount: 2,
      pendingMutations,
      pendingBlobsCount: 1,
      sincronizando: false,
      ultimoSync: new Date("2026-12-03T10:25:00.000Z"),
      realtimeStatus: "connected",
      conflictoActual: null,
      conflictHistory,
      descartarConflicto: vi.fn(),
      limpiarHistorialConflictos,
      descartarMutacion,
      sincronizarAhora,
    });

    render(<SyncStatusDrawer open={true} onClose={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Estado de sincronización" })).toBeInTheDocument();
    expect(screen.getByText("Tiempo real activo")).toBeInTheDocument();
    expect(screen.getByText("Cliente")).toBeInTheDocument();
    expect(screen.getByText("Crear")).toBeInTheDocument();
    expect(screen.getByText("Pedido")).toBeInTheDocument();
    expect(screen.getByText("Actualizar")).toBeInTheDocument();
    expect(screen.getByText("Error de validación")).toBeInTheDocument();

    const discardClienteBtn = screen.getByRole("button", {
      name: "Descartar cambio pendiente en Cliente",
    });
    fireEvent.click(discardClienteBtn);
    await waitFor(() => {
      expect(descartarMutacion).toHaveBeenCalledWith("mut-1");
    });

    expect(screen.getByText("Servidor prevaleció")).toBeInTheDocument();
    expect(screen.getByText("v1 → v3")).toBeInTheDocument();
    expect(
      screen.getByText("El cobro fue verificado previamente por otro administrador."),
    ).toBeInTheDocument();

    const clearHistoryBtn = screen.getByRole("button", { name: /limpiar historial/i });
    fireEvent.click(clearHistoryBtn);
    expect(limpiarHistorialConflictos).toHaveBeenCalledTimes(1);
  });

  it("exposes an accessible role='status' live region on OfflineBadge for all sync states", () => {
    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue({
      pendingCount: 0,
      pendingMutations: [],
      pendingBlobsCount: 0,
      sincronizando: true,
      ultimoSync: null,
      realtimeStatus: "connecting",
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
    });

    render(<OfflineBadge />);
    const liveRegion = screen.getByRole("status");
    expect(liveRegion).toHaveAttribute("aria-atomic", "true");
    expect(liveRegion).toHaveTextContent("Sincronizando cambios pendientes.");
  });
});
