import type { Municipality, State, Zone } from "@/types";

/**
 * In-memory O(1) geographic lookup index for resolving
 * Zone -> Municipality -> State across listings and KPI aggregations.
 */
export interface GeoLookupIndex {
  zonasMap: Map<string, Zone>;
  municipiosMap: Map<string, Municipality>;
  estadosMap: Map<string, State>;
  zonaPorId: (zoneId: string | null | undefined) => Zone | null;
  getZoneById: (zoneId: string | null | undefined) => Zone | null;
  municipioDeZona: (zone: Zone | null | undefined) => Municipality | null;
  getMunicipalityForZone: (zone: Zone | null | undefined) => Municipality | null;
  estadoDeZona: (zone: Zone | null | undefined) => State | null;
  getStateForZone: (zone: Zone | null | undefined) => State | null;
}

export function createGeoLookupIndex(
  zones: Zone[],
  municipalities: Municipality[],
  states: State[],
): GeoLookupIndex {
  const zonasMap = new Map(zones.map((z) => [z.id, z]));
  const municipiosMap = new Map(municipalities.map((m) => [m.id, m]));
  const estadosMap = new Map(states.map((s) => [s.id, s]));

  const zonaPorId = (zoneId: string | null | undefined): Zone | null =>
    zoneId ? (zonasMap.get(zoneId) ?? null) : null;

  const municipioDeZona = (zone: Zone | null | undefined): Municipality | null =>
    zone?.municipio_id ? (municipiosMap.get(zone.municipio_id) ?? null) : null;

  const estadoDeZona = (zone: Zone | null | undefined): State | null => {
    const municipality = municipioDeZona(zone);
    return municipality ? (estadosMap.get(municipality.estado_id) ?? null) : null;
  };

  return {
    zonasMap,
    municipiosMap,
    estadosMap,
    zonaPorId,
    getZoneById: zonaPorId,
    municipioDeZona,
    getMunicipalityForZone: municipioDeZona,
    estadoDeZona,
    getStateForZone: estadoDeZona,
  };
}

export function getMunicipalityForZone(
  zone: Zone | null | undefined,
  municipalities: Municipality[],
): Municipality | null {
  if (!zone?.municipio_id) return null;
  return municipalities.find((m) => m.id === zone.municipio_id) ?? null;
}

export function getStateForZone(
  zone: Zone | null | undefined,
  municipalities: Municipality[],
  states: State[],
): State | null {
  const municipality = getMunicipalityForZone(zone, municipalities);
  if (!municipality) return null;
  return states.find((s) => s.id === municipality.estado_id) ?? null;
}

export function getMunicipalitiesByState(
  municipalities: Municipality[],
  stateId: string,
): Municipality[] {
  return municipalities.filter((m) => m.estado_id === stateId);
}

export function getZonesByMunicipality(zones: Zone[], municipalityId: string): Zone[] {
  return zones.filter((z) => z.municipio_id === municipalityId);
}

/** Full location breadcrumb string: `"Zone · Municipality · State"`. */
export function formatZonePath(
  zone: Zone | null | undefined,
  municipalities: Municipality[],
  states: State[],
): string {
  if (!zone) return "Sin zona";
  const municipality = getMunicipalityForZone(zone, municipalities);
  const state = municipality ? states.find((s) => s.id === municipality.estado_id) : null;
  return [zone.nombre, municipality?.nombre, state?.nombre].filter(Boolean).join(" · ");
}

export interface GeoTreeNode {
  id: string;
  name: string;
  type: "state" | "municipality" | "zone";
  children?: GeoTreeNode[];
}

/**
 * Builds a hierarchical tree: State -> Municipalities -> Zones.
 */
export function buildGeoHierarchyTree(
  states: State[],
  municipalities: Municipality[],
  zones: Zone[],
): GeoTreeNode[] {
  const zonesByMun = new Map<string, Zone[]>();
  for (const zone of zones) {
    if (!zone.municipio_id) continue;
    const list = zonesByMun.get(zone.municipio_id) ?? [];
    list.push(zone);
    zonesByMun.set(zone.municipio_id, list);
  }

  const munsByState = new Map<string, Municipality[]>();
  for (const mun of municipalities) {
    const list = munsByState.get(mun.estado_id) ?? [];
    list.push(mun);
    munsByState.set(mun.estado_id, list);
  }

  return states.map((state) => ({
    id: state.id,
    name: state.nombre,
    type: "state" as const,
    children: (munsByState.get(state.id) ?? []).map((mun) => ({
      id: mun.id,
      name: mun.nombre,
      type: "municipality" as const,
      children: (zonesByMun.get(mun.id) ?? []).map((zone) => ({
        id: zone.id,
        name: zone.nombre,
        type: "zone" as const,
      })),
    })),
  }));
}

/**
 * Recursively searches a GeoTreeNode hierarchy for a node matching the predicate.
 */
export function findInGeoTree(
  nodes: GeoTreeNode[],
  predicate: (node: GeoTreeNode) => boolean,
): GeoTreeNode | null {
  for (const node of nodes) {
    if (predicate(node)) return node;
    if (node.children && node.children.length > 0) {
      const match = findInGeoTree(node.children, predicate);
      if (match) return match;
    }
  }
  return null;
}

/**
 * Recursively gathers all leaf zone IDs under any tree node (State, Municipality, or Zone).
 */
export function collectZoneIds(node: GeoTreeNode): string[] {
  if (node.type === "zone") return [node.id];
  if (!node.children || node.children.length === 0) return [];
  return node.children.flatMap((child) => collectZoneIds(child));
}

export type IndiceGeografico = GeoLookupIndex;
export const crearIndiceGeografico = createGeoLookupIndex;
export const createGeoIndex = createGeoLookupIndex;
export const municipioDe = getMunicipalityForZone;
export const estadoDe = getStateForZone;
export const municipiosDeEstado = getMunicipalitiesByState;
export const zonasDeMunicipio = getZonesByMunicipality;
export const rutaZona = formatZonePath;
