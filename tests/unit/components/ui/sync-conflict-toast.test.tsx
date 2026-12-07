import { render, screen, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SyncConflictToast } from "@/components/ui/sync-conflict-toast";

const mockUseSync = vi.fn();

vi.mock("@/lib/sync/sync-context", () => ({
  useSync: () => mockUseSync(),
}));

describe("SyncConflictToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("auto-dismisses the sync notification after 4 seconds", () => {
    const descartarConflicto = vi.fn();
    mockUseSync.mockReturnValue({
      conflictoActual: {
        entidad: "pedido",
        registroId: "ped-1",
        mensaje: "Sincronización completada con resolución LWW.",
      },
      descartarConflicto,
    });

    render(<SyncConflictToast />);
    expect(screen.getByRole("alert")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(descartarConflicto).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(descartarConflicto).toHaveBeenCalledTimes(1);
  });
});
