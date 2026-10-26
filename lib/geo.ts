import type { Estado, Municipio, Zona } from "@/types";

/**
 * Índice geográfico en memoria con complejidad O(1) para resolver
 * rápidamente Zona → Municipio → Estado en listados y agregaciones de KPIs.
 */
export interface IndiceGeografico {
  zonasMap: Map<string, Zona>;
  municipiosMap: Map<string, Municipio>;
  estadosMap: Map<string, Estado>;
  zonaPorId: (zonaId: string | null | undefined) => Zona | null;
  municipioDeZona: (zona: Zona | null | undefined) => Municipio | null;
  estadoDeZona: (zona: Zona | null | undefined) => Estado | null;
}

export function crearIndiceGeografico(
  zonas: Zona[],
  municipios: Municipio[],
  estados: Estado[],
): IndiceGeografico {
  const zonasMap = new Map(zonas.map((z) => [z.id, z]));
  const municipiosMap = new Map(municipios.map((m) => [m.id, m]));
  const estadosMap = new Map(estados.map((e) => [e.id, e]));

  const zonaPorId = (zonaId: string | null | undefined): Zona | null =>
    zonaId ? (zonasMap.get(zonaId) ?? null) : null;

  const municipioDeZona = (zona: Zona | null | undefined): Municipio | null =>
    zona?.municipio_id ? (municipiosMap.get(zona.municipio_id) ?? null) : null;

  const estadoDeZona = (zona: Zona | null | undefined): Estado | null => {
    const mun = municipioDeZona(zona);
    return mun ? (estadosMap.get(mun.estado_id) ?? null) : null;
  };

  return {
    zonasMap,
    municipiosMap,
    estadosMap,
    zonaPorId,
    municipioDeZona,
    estadoDeZona,
  };
}

export function municipioDe(
  zona: Zona | null | undefined,
  municipios: Municipio[],
): Municipio | null {
  if (!zona?.municipio_id) return null;
  return municipios.find((m) => m.id === zona.municipio_id) ?? null;
}

export function estadoDe(
  zona: Zona | null | undefined,
  municipios: Municipio[],
  estados: Estado[],
): Estado | null {
  const municipio = municipioDe(zona, municipios);
  if (!municipio) return null;
  return estados.find((e) => e.id === municipio.estado_id) ?? null;
}

export function municipiosDeEstado(municipios: Municipio[], estadoId: string): Municipio[] {
  return municipios.filter((m) => m.estado_id === estadoId);
}

export function zonasDeMunicipio(zonas: Zona[], municipioId: string): Zona[] {
  return zonas.filter((z) => z.municipio_id === municipioId);
}

/** Texto completo de ubicación: "Zona · Municipio · Estado". */
export function rutaZona(
  zona: Zona | null | undefined,
  municipios: Municipio[],
  estados: Estado[],
): string {
  if (!zona) return "Sin zona";
  const municipio = municipioDe(zona, municipios);
  const estado = municipio ? estados.find((e) => e.id === municipio.estado_id) : null;
  return [zona.nombre, municipio?.nombre, estado?.nombre].filter(Boolean).join(" · ");
}
