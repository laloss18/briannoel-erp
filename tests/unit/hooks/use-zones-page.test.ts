import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useZonesPage } from "@/lib/hooks/use-zones-page";
import * as sessionModule from "@/lib/session/session-provider";
import type { Profile } from "@/types";

const mockAdmin: Profile = {
  id: "u-admin",
  role: "admin",
  name: "Admin Briannoel",
  phone: "+584121112233",
  email: "admin@briannoel.com",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const mockPromotor: Profile = {
  id: "u-promotor",
  role: "promotor",
  name: "Promotor Briannoel",
  phone: "+584145556677",
  email: "promotor@briannoel.com",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe("useZonesPage", () => {
  beforeEach(() => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: mockAdmin,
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

  it("loads zones, states, municipalities, and aggregates stats", async () => {
    const { result } = renderHook(() => useZonesPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.canManage).toBe(true);
    expect(result.current.zones.length).toBeGreaterThan(0);
    expect(result.current.sortedStates.length).toBeGreaterThan(0);
    expect(result.current.sortedAndFilteredZones.length).toBe(result.current.zones.length);
  });

  it("restricts canManage for promotor", async () => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: mockPromotor,
      ready: true,
      authMode: "mock",
      signIn: vi.fn(),
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: vi.fn(),
    });

    const { result } = renderHook(() => useZonesPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.canManage).toBe(false);
  });

  it("filters and sorts zones properly", async () => {
    const { result } = renderHook(() => useZonesPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const sample = result.current.zones[0];
    act(() => {
      result.current.setSearchText(sample.nombre);
    });

    expect(result.current.sortedAndFilteredZones.some((z) => z.id === sample.id)).toBe(true);

    act(() => {
      result.current.clearFilters();
    });

    expect(result.current.sortedAndFilteredZones.length).toBe(result.current.zones.length);
  });

  it("responds to fab-zonas-action window event", async () => {
    const { result } = renderHook(() => useZonesPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.modalOpen).toBe(false);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("fab-zonas-action", {
          detail: { action: "nueva-zona" },
        }),
      );
    });

    expect(result.current.modalOpen).toBe(true);
  });
});
