import { describe, expect, it } from "vitest";
import { fecha, fechaCorta, pct, usd, ves } from "./format";

describe("lib/format", () => {
  describe("fecha", () => {
    it("formatea correctamente a DD/MM/YYYY para strings YYYY-MM-DD sin desvío de zona horaria", () => {
      expect(fecha("2026-10-23")).toBe("23/10/2026");
      expect(fecha("2025-01-05")).toBe("05/01/2025");
      expect(fecha("2026-12-31")).toBe("31/12/2026");
    });

    it("formatea correctamente a DD/MM/YYYY para ISO timestamps completos", () => {
      expect(fecha("2026-10-23T15:30:00Z")).toBe("23/10/2026");
    });

    it("maneja nulos, indefinidos y cadenas inválidas limpiamente", () => {
      expect(fecha(null)).toBe("—");
      expect(fecha(undefined)).toBe("—");
      expect(fecha("")).toBe("—");
      expect(fecha("invalido")).toBe("—");
    });
  });

  describe("fechaCorta", () => {
    it("formatea a DD/MM para strings estándar", () => {
      expect(fechaCorta("2026-10-23")).toBe("23/10");
      expect(fechaCorta("2025-05-02")).toBe("02/05");
    });
  });

  describe("monedas y porcentajes", () => {
    it("formatea montos en USD", () => {
      expect(usd(150.5)).toBe("$150.50");
    });

    it("formatea montos en VES", () => {
      expect(ves(4500)).toContain("Bs");
    });

    it("formatea porcentaje redondeado", () => {
      expect(pct(84.6)).toBe("85%");
      expect(pct(null)).toBe("0%");
    });
  });
});
