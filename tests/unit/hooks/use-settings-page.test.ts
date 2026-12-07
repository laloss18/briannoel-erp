import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSettingsPage } from "@/lib/hooks/use-settings-page";
import * as sessionModule from "@/lib/session/session-provider";
import type { Profile } from "@/types";

const mockOwner: Profile = {
  id: "00000000-0000-4000-8000-0000000000f1",
  role: "owner",
  name: "María Pérez",
  phone: "+584121112233",
  email: "maria.perez@briannoel.com",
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

describe("useSettingsPage", () => {
  const mockUpdateUser = vi.fn();

  beforeEach(() => {
    mockUpdateUser.mockReset();
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: mockOwner,
      ready: true,
      authMode: "mock",
      signIn: vi.fn(),
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: mockUpdateUser,
    });
  });

  it("loads profile and config data for owner", async () => {
    const { result } = renderHook(() => useSettingsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.canManageUsers).toBe(true);
    expect(result.current.canManageConfig).toBe(true);
    expect(result.current.name).toBeTruthy();
    expect(result.current.email).toBeTruthy();
    expect(result.current.closeThreshold).toBeDefined();
    expect(result.current.profiles).not.toBeNull();
  });

  it("limits permissions for promotor role", async () => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: mockPromotor,
      ready: true,
      authMode: "mock",
      signIn: vi.fn(),
      signInWithPassword: vi.fn(async () => ({ error: null })),
      sendPasswordReset: vi.fn(async () => ({ error: null })),
      updatePassword: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(),
      updateUser: mockUpdateUser,
    });

    const { result } = renderHook(() => useSettingsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.canManageUsers).toBe(false);
    expect(result.current.canManageConfig).toBe(false);
  });

  it("validates and saves user profile updates", async () => {
    const { result } = renderHook(() => useSettingsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setName("");
    });

    let res: unknown;
    await act(async () => {
      res = await result.current.handleSaveProfile();
    });

    expect(res).toBeNull();
    expect(result.current.profileError).toBe("Escribe tu nombre.");

    act(() => {
      result.current.setName("María Modificada");
    });

    await act(async () => {
      res = await result.current.handleSaveProfile();
    });

    expect(res).not.toBeNull();
    expect(result.current.profileMessage).toContain("guardaron correctamente");
    expect(mockUpdateUser).toHaveBeenCalled();
  });

  it("saves manual closure threshold (ADR-38)", async () => {
    const { result } = renderHook(() => useSettingsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setCloseThreshold("invalid-number");
    });

    let ok: boolean = false;
    await act(async () => {
      ok = await result.current.handleSaveThreshold();
    });

    expect(ok).toBe(false);
    expect(result.current.thresholdError).toBeTruthy();

    act(() => {
      result.current.setCloseThreshold("1.50");
    });

    await act(async () => {
      ok = await result.current.handleSaveThreshold();
    });

    expect(ok).toBe(true);
    expect(result.current.thresholdMessage).toContain("exitosamente");
  });

  it("handles team user creation modal and validations", async () => {
    const { result } = renderHook(() => useSettingsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.openCreateUserModal();
    });

    expect(result.current.userModalOpen).toBe(true);

    let created: unknown;
    await act(async () => {
      created = await result.current.handleCreateUser();
    });

    expect(created).toBeNull();
    expect(result.current.userError).toBe("Escribe el nombre.");

    act(() => {
      result.current.closeCreateUserModal();
    });

    expect(result.current.userModalOpen).toBe(false);
  });
});
