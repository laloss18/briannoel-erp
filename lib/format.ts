import type { Moneda } from "@/types";

const usdFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const vesFormatter = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function usd(monto: number): string {
  return `$${usdFormatter.format(monto ?? 0)}`;
}

export function ves(monto: number): string {
  return `Bs ${vesFormatter.format(monto ?? 0)}`;
}

export function moneda(monto: number, moneda: Moneda): string {
  return moneda === "USD" ? usd(monto) : ves(monto);
}

export function numero(valor: number): string {
  return new Intl.NumberFormat("es-VE").format(valor ?? 0);
}

export function pct(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "0%";
  return `${numero(Math.round(valor))}%`;
}

export function fecha(iso: string | null | undefined): string {
  if (!iso) return "—";
  const str = iso.slice(0, 10);
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  const str = iso.slice(0, 10);
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}/${match[2]}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit" });
}

export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-VE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function diasHasta(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const hoy = new Date();
  const ms = d.getTime() - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

/** Coincide un teléfono guardado (+58412…, 0412…) con lo que escribió el usuario ("0412", "412"…). */
export function coincideTelefono(telefono: string, busqueda: string): boolean {
  const digitos = busqueda.replace(/\D/g, "");
  if (!digitos) return false;
  const tel = telefono.replace(/\D/g, "");
  if (tel.includes(digitos)) return true;
  const normalizar = (d: string) => d.replace(/^(00|58|0)/, "");
  return normalizar(tel).includes(normalizar(digitos));
}
