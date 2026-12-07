/**
 * Strict Venezuelan national phone validation (11 digits starting with 0).
 * Accepts mobile prefixes (0412, 0414, 0424, 0416, 0426) and regional landlines (02xx).
 * Rejects +58 or international prefixes.
 */
const VE_NATIONAL_PHONE_REGEX = /^(?:04(?:12|14|16|24|26)|02\d{2})\d{7}$/;

export interface PhoneValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function normalizeVenezuelanPhone(raw: string): string {
  return raw.replace(/[\s\-().]/g, "");
}

export function validateVenezuelanPhone(raw: string): PhoneValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: "",
      error: "Escribe un número de teléfono nacional.",
    };
  }

  if (trimmed.startsWith("+") || /^00?58/.test(normalizeVenezuelanPhone(trimmed))) {
    return {
      valid: false,
      normalized: normalizeVenezuelanPhone(trimmed),
      error: "Usa el formato nacional de 11 dígitos iniciando en 0 (sin +58). Ej: 0412 123 4567.",
    };
  }

  const normalized = normalizeVenezuelanPhone(trimmed);
  if (!/^\d+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "El teléfono solo debe contener dígitos nacionales. Ej: 0412 123 4567.",
    };
  }

  if (!VE_NATIONAL_PHONE_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        "Teléfono inválido. Debe tener 11 dígitos iniciando en 0412, 0414, 0424, 0416, 0426 o código de área 02xx.",
    };
  }

  return { valid: true, normalized };
}
