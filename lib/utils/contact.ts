/**
 * Pure customer contact URL builders (phone call, WhatsApp, Google Maps).
 * Never returns malformed links; returns `null` when input data is missing or invalid.
 */

/** Normalizes a Venezuelan phone number into international format without `+` (`584122003719`). */
export function normalizeVenezuelanPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) return null;
  if (digits.startsWith("58")) return digits;
  if (digits.startsWith("0")) return `58${digits.slice(1)}`;
  return `58${digits}`;
}

export function buildPhoneCallUrl(raw: string | null | undefined): string | null {
  const phone = normalizeVenezuelanPhone(raw);
  return phone ? `tel:+${phone}` : null;
}

export function buildWhatsAppUrl(raw: string | null | undefined, message?: string): string | null {
  const phone = normalizeVenezuelanPhone(raw);
  if (!phone) return null;
  return message
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${phone}`;
}

/** `0` is a valid coordinate; only missing or non-finite values are rejected. */
export function buildGoogleMapsUrl(
  lat: number | null | undefined,
  lng: number | null | undefined,
): string | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export const buildCallUrl = buildPhoneCallUrl;
export const buildMapUrl = buildGoogleMapsUrl;
export const normalizeVePhone = normalizeVenezuelanPhone;

export const normalizarTelefonoVE = normalizeVenezuelanPhone;
export const urlLlamar = buildPhoneCallUrl;
export const urlWhatsApp = buildWhatsAppUrl;
export const urlMapa = buildGoogleMapsUrl;
