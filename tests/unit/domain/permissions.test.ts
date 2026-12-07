import { describe, expect, it } from "vitest";
import {
  isCustomerManagementRole,
  canEditPayment,
  canEditProductPrices,
  canEditExchangeRate,
  canDeleteCustomer,
  canDeleteOrder,
  canManageCollectorPortfolio,
  canViewAmounts,
  canVerifyPayment,
} from "@/lib/domain/permissions";
import type { Role } from "@/types";

const ROLES: Role[] = ["promotor", "supervisor", "cobrador", "admin", "owner"];

describe("payment permissions (ADR-24)", () => {
  it("only owner and admin can edit payments", () => {
    expect(canEditPayment("owner")).toBe(true);
    expect(canEditPayment("admin")).toBe(true);
    expect(canEditPayment("supervisor")).toBe(false);
    expect(canEditPayment("cobrador")).toBe(false);
    expect(canEditPayment("promotor")).toBe(false);
  });

  it("only owner and admin can verify payments", () => {
    expect(canVerifyPayment("owner")).toBe(true);
    expect(canVerifyPayment("admin")).toBe(true);
    expect(canVerifyPayment("supervisor")).toBe(false);
    expect(canVerifyPayment("cobrador")).toBe(false);
    expect(canVerifyPayment("promotor")).toBe(false);
  });

  it("only owner and admin can edit daily exchange rate and prices", () => {
    for (const role of ROLES) {
      const expected = role === "owner" || role === "admin";
      expect(canEditExchangeRate(role)).toBe(expected);
      expect(canEditProductPrices(role)).toBe(expected);
    }
  });
});

describe("batch collector portfolio management", () => {
  it("only owner and admin can manage portfolio in batch", () => {
    expect(canManageCollectorPortfolio("owner")).toBe(true);
    expect(canManageCollectorPortfolio("admin")).toBe(true);
    expect(canManageCollectorPortfolio("supervisor")).toBe(false);
    expect(canManageCollectorPortfolio("cobrador")).toBe(false);
    expect(canManageCollectorPortfolio("promotor")).toBe(false);
  });
});

describe("soft-delete of records (owner/admin)", () => {
  it("restricts customer and order deletion to owner and admin", () => {
    for (const role of ROLES) {
      const expected = role === "owner" || role === "admin";
      expect(canDeleteCustomer(role)).toBe(expected);
      expect(canDeleteOrder(role)).toBe(expected);
    }
  });
});

describe("role visibility", () => {
  it("promotor never sees financial amounts", () => {
    expect(canViewAmounts("promotor")).toBe(false);
    expect(canViewAmounts("cobrador")).toBe(true);
    expect(canViewAmounts("supervisor")).toBe(true);
    expect(canViewAmounts("admin")).toBe(true);
    expect(canViewAmounts("owner")).toBe(true);
  });

  it("supervisor, admin, and owner have global customer visibility", () => {
    expect(isCustomerManagementRole("supervisor")).toBe(true);
    expect(isCustomerManagementRole("admin")).toBe(true);
    expect(isCustomerManagementRole("owner")).toBe(true);
    expect(isCustomerManagementRole("promotor")).toBe(false);
    expect(isCustomerManagementRole("cobrador")).toBe(false);
  });
});
