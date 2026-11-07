import { describe, expect, it } from "vitest";
import { computeBackRoute, navForRole } from "@/lib/utils/navigation";

describe("computeBackRoute", () => {
  it("from an edit form returns to the parent record detail", () => {
    expect(computeBackRoute("/pedidos/ped-123/editar")).toBe("/pedidos/ped-123");
    expect(computeBackRoute("/clientes/cli-456/editar")).toBe("/clientes/cli-456");
  });

  it("from a creation form returns to the parent module", () => {
    expect(computeBackRoute("/pedidos/nuevo")).toBe("/pedidos");
    expect(computeBackRoute("/clientes/nuevo")).toBe("/clientes");
  });

  it("from a record detail returns to the parent module", () => {
    expect(computeBackRoute("/pedidos/ped-123")).toBe("/pedidos");
    expect(computeBackRoute("/clientes/cli-456")).toBe("/clientes");
  });

  it("from /mas submodules or secondary views returns to /mas", () => {
    expect(computeBackRoute("/mas/zonas")).toBe("/mas");
    expect(computeBackRoute("/mas/productos")).toBe("/mas");
    expect(computeBackRoute("/mas/perfil")).toBe("/mas");
    expect(computeBackRoute("/mas/ajustes")).toBe("/mas");
    expect(computeBackRoute("/stock")).toBe("/mas");
  });

  it("handles trailing slashes cleanly", () => {
    expect(computeBackRoute("/pedidos/ped-123/editar/")).toBe("/pedidos/ped-123");
    expect(computeBackRoute("/pedidos/ped-123/")).toBe("/pedidos");
  });

  it("fallback for generic nested routes", () => {
    expect(computeBackRoute("/otra/ruta/anidada")).toBe("/otra/ruta");
  });
});

describe("navForRole", () => {
  it("restricts payments route for promotor role", () => {
    const items = navForRole("promotor");
    expect(items.some((i) => i.href === "/cobros")).toBe(false);
  });

  it("allows payments route for supervisor and owner", () => {
    expect(navForRole("supervisor").some((i) => i.href === "/cobros")).toBe(true);
    expect(navForRole("owner").some((i) => i.href === "/cobros")).toBe(true);
  });
});
