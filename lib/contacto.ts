/**
 * Helpers de contacto con el cliente (llamada, WhatsApp, mapa).
 * Funciones puras: nunca devuelven URLs con datos vacíos o inválidos (`null` en su lugar).
 */

/** Normaliza un teléfono venezolano a formato internacional sin `+` (`584122003719`). */
export function normalizarTelefonoVE(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digitos = raw.replace(/\D/g, "");
  if (digitos.length === 0) return null;
  if (digitos.startsWith("58")) return digitos;
  if (digitos.startsWith("0")) return `58${digitos.slice(1)}`;
  return `58${digitos}`;
}

export function urlLlamar(raw: string | null | undefined): string | null {
  const tel = normalizarTelefonoVE(raw);
  return tel ? `tel:+${tel}` : null;
}

export function urlWhatsApp(raw: string | null | undefined, texto?: string): string | null {
  const tel = normalizarTelefonoVE(raw);
  if (!tel) return null;
  return texto ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}` : `https://wa.me/${tel}`;
}

/** `0` es una coordenada válida; solo se descartan ausentes y no numéricas. */
export function urlMapa(
  lat: number | null | undefined,
  lng: number | null | undefined,
): string | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}
