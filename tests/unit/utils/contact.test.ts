import { describe, expect, it } from "vitest";
import { normalizeVePhone, buildCallUrl, buildMapUrl, buildWhatsAppUrl } from "@/lib/utils/contact";

describe("normalizeVePhone", () => {
  it.each([
    "0412-200 3719",
    "+58 412 2003719",
    "584122003719",
    "4122003719",
    "(0412) 200.37.19",
  ])("normalizes %s to 584122003719", (raw) => {
    expect(normalizeVePhone(raw)).toBe("584122003719");
  });

  it.each(["", "   ", "abc", null, undefined])("returns null for %s", (raw) => {
    expect(normalizeVePhone(raw)).toBeNull();
  });
});

describe("buildCallUrl", () => {
  it("uses normalized phone with +", () => {
    expect(buildCallUrl("0412-2003719")).toBe("tel:+584122003719");
  });
  it("returns null without valid phone", () => {
    expect(buildCallUrl("")).toBeNull();
    expect(buildCallUrl(null)).toBeNull();
  });
});

describe("buildWhatsAppUrl", () => {
  it("encodes message text", () => {
    expect(buildWhatsAppUrl("04122003719", "Hola & más")).toBe(
      "https://wa.me/584122003719?text=Hola%20%26%20m%C3%A1s",
    );
  });
  it("does not append query without message", () => {
    expect(buildWhatsAppUrl("04122003719")).toBe("https://wa.me/584122003719");
  });
  it("returns null without valid phone", () => {
    expect(buildWhatsAppUrl("xyz", "hola")).toBeNull();
  });
});

describe("buildMapUrl", () => {
  it("builds Google Maps URL", () => {
    expect(buildMapUrl(10.5, -66.9)).toBe("https://www.google.com/maps?q=10.5,-66.9");
  });
  it("accepts 0,0 as valid coordinates", () => {
    expect(buildMapUrl(0, 0)).toBe("https://www.google.com/maps?q=0,0");
  });
  it("returns null with missing or invalid coordinates", () => {
    expect(buildMapUrl(null, 3)).toBeNull();
    expect(buildMapUrl(undefined, undefined)).toBeNull();
    expect(buildMapUrl(Number.NaN, 1)).toBeNull();
  });
});
