import type { Currency } from "@/types";

const usdFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const vesFormatter = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const eurFormatter = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsd(amount: number, maxFractionDigits = 2): string {
  if (maxFractionDigits === 2) {
    return `$${usdFormatter.format(amount ?? 0)}`;
  }
  return `$${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxFractionDigits,
  }).format(amount ?? 0)}`;
}

export function formatVes(amount: number): string {
  return `Bs ${vesFormatter.format(amount ?? 0)}`;
}

export function formatEur(amount: number, maxFractionDigits = 2): string {
  if (maxFractionDigits === 2) {
    return `€${eurFormatter.format(amount ?? 0)}`;
  }
  return `€${new Intl.NumberFormat("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxFractionDigits,
  }).format(amount ?? 0)}`;
}

export function formatCurrency(amount: number, currency: Currency): string {
  if (currency === "USD") return formatUsd(amount);
  if (currency === "EUR") return formatEur(amount);
  return formatVes(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-VE").format(value ?? 0);
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "0%";
  return `${formatNumber(Math.round(value))}%`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const datePart = iso.slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const datePart = iso.slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}/${match[2]}`;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit" });
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("es-VE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getDaysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const diffMs =
    target.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Matches a stored phone number (`+58412...`, `0412...`) against a partial user search query. */
export function matchesPhoneQuery(phone: string, query: string): boolean {
  const queryDigits = query.replace(/\D/g, "");
  if (!queryDigits) return false;
  const phoneDigits = phone.replace(/\D/g, "");
  if (phoneDigits.includes(queryDigits)) return true;
  const stripCountryPrefix = (digits: string) => digits.replace(/^(00|58|0)/, "");
  return stripCountryPrefix(phoneDigits).includes(stripCountryPrefix(queryDigits));
}

export const formatPercentage = formatPercent;
/** @deprecated Use `formatUsd` instead. */
export const usd = formatUsd;
/** @deprecated Use `formatVes` instead. */
export const ves = formatVes;
/** @deprecated Use `formatEur` instead. */
export const eur = formatEur;
/** @deprecated Use `formatCurrency` instead. */
export const moneda = formatCurrency;
/** @deprecated Use `formatNumber` instead. */
export const numero = formatNumber;
/** @deprecated Use `formatPercent` instead. */
export const pct = formatPercent;
/** @deprecated Use `formatDate` instead. */
export const fecha = formatDate;
/** @deprecated Use `formatShortDate` instead. */
export const fechaCorta = formatShortDate;
/** @deprecated Use `formatDateTime` instead. */
export const fechaHora = formatDateTime;
/** @deprecated Use `getDaysUntil` instead. */
export const diasHasta = getDaysUntil;
/** @deprecated Use `getInitials` instead. */
export const iniciales = getInitials;
/** @deprecated Use `matchesPhoneQuery` instead. */
export const coincideTelefono = matchesPhoneQuery;
export const matchesPhone = matchesPhoneQuery;
