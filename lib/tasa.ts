const CLAVE_LOCAL = "briannoel.tasa_bcv";

interface FuenteTasa {
  url: string;
  extraer: (datos: unknown) => number | null;
}

const FUENTES: FuenteTasa[] = [
  {
    url: "https://ve.dolarapi.com/v1/dolares/oficial",
    extraer: (datos) => extraerDolarapi(datos),
  },
  {
    url: "https://ve.dolarapi.com/v1/dolares/bcv",
    extraer: (datos) => extraerDolarapi(datos),
  },
  {
    url: "https://pydolarve.org/api/v1/dollar?monitor=bcv",
    extraer: (datos) => {
      const d = datos as { monitor?: { price?: string | number } } | null;
      const v = Number(d?.monitor?.price);
      return Number.isFinite(v) && v > 0 ? v : null;
    },
  },
];

/** dolarapi cambió `promedio` a número y `venta` puede venir en null. */
function extraerDolarapi(datos: unknown): number | null {
  const d = datos as {
    venta?: number | null;
    promedio?: number | { venta?: number } | null;
  } | null;
  if (typeof d?.venta === "number" && d.venta > 0) return d.venta;
  const prom = typeof d?.promedio === "number" ? d.promedio : d?.promedio?.venta;
  return typeof prom === "number" && prom > 0 ? prom : null;
}

export type FuenteTasaBcv = "internet" | "guardada" | "manual";

export function obtenerTasaLocal(): number | null {
  if (typeof window === "undefined") return null;
  const v = Number(window.localStorage.getItem(CLAVE_LOCAL));
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function guardarTasaLocal(tasa: number): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CLAVE_LOCAL, String(tasa));
}

/** Intenta obtener la tasa BCV desde APIs públicas. Devuelve null si no hay internet. */
export async function obtenerTasaBcv(): Promise<number | null> {
  for (const fuente of FUENTES) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const respuesta = await fetch(fuente.url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timeout);
      if (!respuesta.ok) continue;
      const datos: unknown = await respuesta.json();
      const tasa = fuente.extraer(datos);
      if (tasa) {
        guardarTasaLocal(tasa);
        return tasa;
      }
    } catch {
      // Sin internet o fuente caída: intentar la siguiente.
    }
  }
  return null;
}
