import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProductsPage } from "@/lib/hooks/use-products-page";
import * as sessionModule from "@/lib/session/session-provider";
import type { Profile } from "@/types";

const mockOwner: Profile = {
  id: "u-owner",
  role: "owner",
  name: "Dueño Briannoel",
  phone: "+584121112233",
  email: "owner@briannoel.com",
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

describe("useProductsPage", () => {
  beforeEach(() => {
    vi.spyOn(sessionModule, "useSession").mockReturnValue({
      user: mockOwner,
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

  it("loads products and sets admin permissions correctly for owner", async () => {
    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.isAdmin).toBe(true);
    expect(result.current.canManage).toBe(true);
    expect(result.current.products.length).toBeGreaterThan(0);
    expect(result.current.filteredProducts.length).toBe(result.current.products.length);
  });

  it("flags non-admin users correctly", async () => {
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

    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.isAdmin).toBe(false);
    expect(result.current.canManage).toBe(false);
  });

  it("filters products by text search on name and sku", async () => {
    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const firstProduct = result.current.products[0];

    act(() => {
      result.current.setSearchText(firstProduct.sku);
    });

    expect(result.current.filteredProducts.some((p) => p.sku === firstProduct.sku)).toBe(true);

    act(() => {
      result.current.setSearchText("sku-que-no-existe-xyz");
    });

    expect(result.current.filteredProducts.length).toBe(0);

    act(() => {
      result.current.clearFilters();
    });

    expect(result.current.filteredProducts.length).toBe(result.current.products.length);
  });

  it("filters products by active/inactive status", async () => {
    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.setStatusFilter("activos");
    });
    expect(result.current.filteredProducts.every((p) => p.activo)).toBe(true);

    act(() => {
      result.current.setStatusFilter("inactivos");
    });
    expect(result.current.filteredProducts.every((p) => !p.activo)).toBe(true);
  });

  it("manages create and edit modal form state", async () => {
    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.openCreateModal();
    });

    expect(result.current.modalOpen).toBe(true);
    expect(result.current.editingProduct).toBeNull();
    expect(result.current.formCashPrice).toBe("1.75");
    expect(result.current.formCreditPrice).toBe("1.4285");
    expect(result.current.formPrizePrice).toBe("2.00");

    const sampleProduct = result.current.products[0];
    act(() => {
      result.current.openEditModal(sampleProduct);
    });

    expect(result.current.editingProduct).toEqual(sampleProduct);
    expect(result.current.formName).toBe(sampleProduct.nombre);
    expect(result.current.formSku).toBe(sampleProduct.sku);

    act(() => {
      result.current.closeModal();
    });

    expect(result.current.modalOpen).toBe(false);
  });

  it("validates empty name or sku on save", async () => {
    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    act(() => {
      result.current.openCreateModal();
    });

    let saved: unknown;
    await act(async () => {
      saved = await result.current.handleSaveProduct();
    });

    expect(saved).toBeNull();
    expect(result.current.formError).toContain("obligatorio");
  });

  it("responds to fab-productos-action window event", async () => {
    const { result } = renderHook(() => useProductsPage());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.modalOpen).toBe(false);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("fab-productos-action", {
          detail: { action: "nuevo-producto" },
        }),
      );
    });

    expect(result.current.modalOpen).toBe(true);
  });
});
