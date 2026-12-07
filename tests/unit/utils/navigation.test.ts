import { describe, expect, it } from "vitest";
import { resolveBackRoute, getNavItemsForRole } from "@/lib/utils/navigation";

describe("resolveBackRoute", () => {
  it("from an edit form returns to the parent record detail", () => {
    expect(resolveBackRoute("/pedidos/ped-123/editar")).toBe("/pedidos/ped-123");
    expect(resolveBackRoute("/clientes/cli-456/editar")).toBe("/clientes/cli-456");
  });

  it("from a creation form returns to the parent module", () => {
    expect(resolveBackRoute("/pedidos/nuevo")).toBe("/pedidos");
    expect(resolveBackRoute("/clientes/nuevo")).toBe("/clientes");
  });

  it("from a record detail returns to the parent module", () => {
    expect(resolveBackRoute("/pedidos/ped-123")).toBe("/pedidos");
    expect(resolveBackRoute("/clientes/cli-456")).toBe("/clientes");
  });

  it("from root modules or legacy /mas routes returns to /", () => {
    expect(resolveBackRoute("/zonas")).toBe("/");
    expect(resolveBackRoute("/productos")).toBe("/");
    expect(resolveBackRoute("/perfil")).toBe("/");
    expect(resolveBackRoute("/ajustes")).toBe("/");
    expect(resolveBackRoute("/stock")).toBe("/");
    expect(resolveBackRoute("/mas/zonas")).toBe("/");
  });

  it("handles trailing slashes cleanly", () => {
    expect(resolveBackRoute("/pedidos/ped-123/editar/")).toBe("/pedidos/ped-123");
    expect(resolveBackRoute("/pedidos/ped-123/")).toBe("/pedidos");
  });

  it("fallback for generic nested routes", () => {
    expect(resolveBackRoute("/otra/ruta/anidada")).toBe("/otra/ruta");
  });
});

describe("getNavItemsForRole", () => {
  it("restricts payments route for promotor role", () => {
    const items = getNavItemsForRole("promotor");
    expect(items.some((i) => i.href === "/cobros")).toBe(false);
  });

  it("allows payments route for supervisor and owner", () => {
    expect(getNavItemsForRole("supervisor").some((i) => i.href === "/cobros")).toBe(true);
    expect(getNavItemsForRole("owner").some((i) => i.href === "/cobros")).toBe(true);
  });
});
