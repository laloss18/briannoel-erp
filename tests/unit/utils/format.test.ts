import { describe, expect, it } from "vitest";
import { formatDate, formatShortDate, formatPercent, formatUsd, formatVes, formatEur, formatCurrency } from "@/lib/utils/format";

describe("lib/utils/format", () => {
  describe("formatDate", () => {
    it("formats YYYY-MM-DD strings to DD/MM/YYYY without timezone drift", () => {
      expect(formatDate("2026-10-23")).toBe("23/10/2026");
      expect(formatDate("2025-01-05")).toBe("05/01/2025");
      expect(formatDate("2026-12-31")).toBe("31/12/2026");
    });

    it("formats full ISO timestamps to DD/MM/YYYY", () => {
      expect(formatDate("2026-10-23T15:30:00Z")).toBe("23/10/2026");
    });

    it("handles null, undefined, and invalid strings cleanly", () => {
      expect(formatDate(null)).toBe("—");
      expect(formatDate(undefined)).toBe("—");
      expect(formatDate("")).toBe("—");
      expect(formatDate("invalido")).toBe("—");
    });
  });

  describe("formatShortDate", () => {
    it("formats standard strings to DD/MM", () => {
      expect(formatShortDate("2026-10-23")).toBe("23/10");
      expect(formatShortDate("2025-05-02")).toBe("02/05");
    });
  });

  describe("currencies and percentages", () => {
    it("formats USD amounts", () => {
      expect(formatUsd(150.5)).toBe("$150.50");
    });

    it("formats VES amounts", () => {
      expect(formatVes(4500)).toContain("Bs");
    });

    it("formats EUR amounts", () => {
      expect(formatEur(150.5)).toContain("€");
      expect(formatEur(150.5)).toContain("150,50");
    });

    it("formats currency by type", () => {
      expect(formatCurrency(100, "USD")).toBe("$100.00");
      expect(formatCurrency(100, "EUR")).toContain("€");
      expect(formatCurrency(100, "VES")).toContain("Bs");
    });

    it("formats rounded percentages", () => {
      expect(formatPercent(84.6)).toBe("85%");
      expect(formatPercent(null)).toBe("0%");
    });
  });
});
