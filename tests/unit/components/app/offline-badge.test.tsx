import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OfflineBadge } from "@/components/app/offline-badge";

const mockUseConnectivity = vi.fn();
const mockUseSync = vi.fn();

vi.mock("@/lib/connectivity/connectivity-provider", () => ({
  useConnectivity: () => mockUseConnectivity(),
}));

vi.mock("@/lib/sync/sync-context", () => ({
  useSync: () => mockUseSync(),
}));

describe("OfflineBadge", () => {
  it("displays 'En línea' when online with zero pending mutations", () => {
    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue({
      pendingCount: 0,
      sincronizando: false,
      sincronizarAhora: vi.fn(),
    });

    render(<OfflineBadge />);
    expect(screen.getByText("En línea")).toBeInTheDocument();
  });

  it("renders interactive button to sync when online with pending mutations", () => {
    const mockSync = vi.fn();
    mockUseConnectivity.mockReturnValue({ online: true });
    mockUseSync.mockReturnValue({
      pendingCount: 3,
      sincronizando: false,
      sincronizarAhora: mockSync,
    });

    render(<OfflineBadge />);
    const btn = screen.getByRole("button", {
      name: /sincronizar 3 cambios pendientes/i,
    });
    expect(btn).toBeInTheDocument();

    fireEvent.click(btn);
    expect(mockSync).toHaveBeenCalledTimes(1);
  });

  it("displays 'Sin conexión' with pending count when offline", () => {
    mockUseConnectivity.mockReturnValue({ online: false });
    mockUseSync.mockReturnValue({
      pendingCount: 2,
      sincronizando: false,
      sincronizarAhora: vi.fn(),
    });

    render(<OfflineBadge />);
    expect(screen.getByText(/sin conexión \(2 pendientes\)/i)).toBeInTheDocument();
  });
});
