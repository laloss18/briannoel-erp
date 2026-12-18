/**
 * Pure CSV cell sanitizer & RFC-4180 formatter.
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) on string values
 * while preserving numeric values (including negative numbers) as plain numeric literals.
 */

const FORMULA_TRIGGER_RE = /^[\t\r\n ]*[=+\-@]|^[\t\r]/;

export function sanitizeCsvFormula(raw: string): string {
  if (raw.length === 0) return raw;
  if (FORMULA_TRIGGER_RE.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

export function formatSafeCsvCell(
  value: string | number | null | undefined,
  extraQuoteChars = "",
): string {
  if (value === null || value === undefined) return "";

  const text = typeof value === "number" ? String(value) : sanitizeCsvFormula(String(value));
  const needsQuotesPattern = extraQuoteChars
    ? new RegExp(`[",\\r\\n${extraQuoteChars.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}]`)
    : /[",\r\n]/;

  if (needsQuotesPattern.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}
