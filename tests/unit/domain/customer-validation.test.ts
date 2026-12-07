import { describe, expect, it } from "vitest";
import { validateVenezuelanPhone } from "@/lib/domain/customer-validation";

describe("validateVenezuelanPhone", () => {
  it("accepts valid 11-digit mobile and landline national numbers", () => {
    expect(validateVenezuelanPhone("04121234567")).toEqual({
      valid: true,
      normalized: "04121234567",
    });
    expect(validateVenezuelanPhone("0414-123-4567")).toEqual({
      valid: true,
      normalized: "04141234567",
    });
    expect(validateVenezuelanPhone("0424 987 6543")).toEqual({
      valid: true,
      normalized: "04249876543",
    });
    expect(validateVenezuelanPhone("(0241) 855-1234")).toEqual({
      valid: true,
      normalized: "02418551234",
    });
  });

  it("rejects +58 international prefixes, wrong lengths, and invalid area codes", () => {
    expect(validateVenezuelanPhone("").valid).toBe(false);
    expect(validateVenezuelanPhone("+58 412 123 4567").valid).toBe(false);
    expect(validateVenezuelanPhone("584121234567").valid).toBe(false);
    expect(validateVenezuelanPhone("0412123456").valid).toBe(false);
    expect(validateVenezuelanPhone("041212345678").valid).toBe(false);
    expect(validateVenezuelanPhone("05001234567").valid).toBe(false);
    expect(validateVenezuelanPhone("0412abc4567").valid).toBe(false);
  });
});
