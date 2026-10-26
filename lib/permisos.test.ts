import { describe, expect, it } from "vitest";
import {
  esGestionClientes,
  puedeEditarCobro,
  puedeEditarPrecios,
  puedeEditarTasa,
  puedeEliminarCliente,
  puedeEliminarPedido,
  puedeVerMontos,
  puedeVerificarCobro,
} from "@/lib/permisos";
import type { Role } from "@/types";

const ROLES: Role[] = ["promotor", "supervisor", "cobrador", "admin", "owner"];

describe("permisos de cobro (ADR-24)", () => {
  it("solo owner y admin pueden editar cobros", () => {
    expect(puedeEditarCobro("owner")).toBe(true);
    expect(puedeEditarCobro("admin")).toBe(true);
    expect(puedeEditarCobro("supervisor")).toBe(false);
    expect(puedeEditarCobro("cobrador")).toBe(false);
    expect(puedeEditarCobro("promotor")).toBe(false);
  });

  it("solo owner y admin pueden verificar cobros", () => {
    expect(puedeVerificarCobro("owner")).toBe(true);
    expect(puedeVerificarCobro("admin")).toBe(true);
    expect(puedeVerificarCobro("supervisor")).toBe(false);
    expect(puedeVerificarCobro("cobrador")).toBe(false);
    expect(puedeVerificarCobro("promotor")).toBe(false);
  });

  it("solo owner y admin pueden editar tasa del día y precios", () => {
    for (const role of ROLES) {
      const esperado = role === "owner" || role === "admin";
      expect(puedeEditarTasa(role)).toBe(esperado);
      expect(puedeEditarPrecios(role)).toBe(esperado);
    }
  });
});

describe("soft-delete de registros (owner/admin)", () => {
  it("restringe el borrado de clientes y pedidos a owner y admin", () => {
    for (const role of ROLES) {
      const esperado = role === "owner" || role === "admin";
      expect(puedeEliminarCliente(role)).toBe(esperado);
      expect(puedeEliminarPedido(role)).toBe(esperado);
    }
  });
});

describe("visibilidad por rol", () => {
  it("el promotor nunca ve montos", () => {
    expect(puedeVerMontos("promotor")).toBe(false);
    expect(puedeVerMontos("cobrador")).toBe(true);
    expect(puedeVerMontos("supervisor")).toBe(true);
    expect(puedeVerMontos("admin")).toBe(true);
    expect(puedeVerMontos("owner")).toBe(true);
  });

  it("supervisor, admin y owner tienen visión global de clientes", () => {
    expect(esGestionClientes("supervisor")).toBe(true);
    expect(esGestionClientes("admin")).toBe(true);
    expect(esGestionClientes("owner")).toBe(true);
    expect(esGestionClientes("promotor")).toBe(false);
    expect(esGestionClientes("cobrador")).toBe(false);
  });
});
