export const MS_PER_DAY = 86_400_000;

/** Extracts the `YYYY-MM-DD` portion of an ISO timestamp or date string. */
export function toDateOnly(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export const dateOnly = toDateOnly;

/** Parses an ISO date string into UTC midnight milliseconds. */
export function toUtcDayMs(iso: string): number {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
}

/** Formats a `Date` instance as local `YYYY-MM-DD`. */
export function formatDateYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Adds `days` to a `YYYY-MM-DD` string in UTC and returns `YYYY-MM-DD`. */
export function addDays(isoDate: string, days: number): string {
  const baseMs = toUtcDayMs(isoDate);
  if (Number.isNaN(baseMs)) return toDateOnly(isoDate);
  return new Date(baseMs + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Subtracts `days` from a `YYYY-MM-DD` string in UTC and returns `YYYY-MM-DD`. */
export function subtractDays(isoDate: string, days: number): string {
  return addDays(isoDate, -days);
}

/** Returns whole UTC days elapsed from `startIso` to `endIso`. */
export function daysBetween(startIso: string, endIso: string): number {
  const startMs = toUtcDayMs(startIso);
  const endMs = toUtcDayMs(endIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  return Math.floor((endMs - startMs) / MS_PER_DAY);
}

/** Checks whether an ISO timestamp falls on the same local calendar day as `referenceDate`. */
export function isToday(iso: string | null | undefined, referenceDate: Date = new Date()): boolean {
  if (!iso) return false;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getFullYear() === referenceDate.getFullYear() &&
    parsed.getMonth() === referenceDate.getMonth() &&
    parsed.getDate() === referenceDate.getDate()
  );
}

export function getTodayIso(): string {
  return formatDateYmd(new Date());
}

export function toLocalDateIso(iso: string | null | undefined): string {
  if (!iso) return getTodayIso();
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return getTodayIso();
  return formatDateYmd(date);
}
