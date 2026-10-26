import { describe, expect, it } from "vitest";
import { normalizarTelefonoVE, urlLlamar, urlMapa, urlWhatsApp } from "./contacto";

describe("normalizarTelefonoVE", () => {
  it.each([
    "0412-200 3719",
    "+58 412 2003719",
    "584122003719",
    "4122003719",
    "(0412) 200.37.19",
  ])("normaliza %s a 584122003719", (raw) => {
    expect(normalizarTelefonoVE(raw)).toBe("584122003719");
  });

  it.each(["", "   ", "abc", null, undefined])("devuelve null para %s", (raw) => {
    expect(normalizarTelefonoVE(raw)).toBeNull();
  });
});

describe("urlLlamar", () => {
  it("usa el número normalizado con +", () => {
    expect(urlLlamar("0412-2003719")).toBe("tel:+584122003719");
  });
  it("devuelve null sin teléfono válido", () => {
    expect(urlLlamar("")).toBeNull();
    expect(urlLlamar(null)).toBeNull();
  });
});

describe("urlWhatsApp", () => {
  it("codifica el texto", () => {
    expect(urlWhatsApp("04122003719", "Hola & más")).toBe(
      "https://wa.me/584122003719?text=Hola%20%26%20m%C3%A1s",
    );
  });
  it("sin texto no añade query", () => {
    expect(urlWhatsApp("04122003719")).toBe("https://wa.me/584122003719");
  });
  it("devuelve null sin teléfono válido", () => {
    expect(urlWhatsApp("xyz", "hola")).toBeNull();
  });
});

describe("urlMapa", () => {
  it("arma la URL de Google Maps", () => {
    expect(urlMapa(10.5, -66.9)).toBe("https://www.google.com/maps?q=10.5,-66.9");
  });
  it("acepta 0,0 como coordenada válida", () => {
    expect(urlMapa(0, 0)).toBe("https://www.google.com/maps?q=0,0");
  });
  it("devuelve null con coordenadas ausentes o inválidas", () => {
    expect(urlMapa(null, 3)).toBeNull();
    expect(urlMapa(undefined, undefined)).toBeNull();
    expect(urlMapa(Number.NaN, 1)).toBeNull();
  });
});
