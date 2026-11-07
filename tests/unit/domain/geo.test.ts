import { describe, expect, it } from "vitest";
import {
  buildGeoHierarchyTree,
  findInGeoTree,
  collectZoneIds,
} from "@/lib/domain/geo";
import type { Municipality, State, Zone } from "@/types";

const mockStates: State[] = [
  { id: "e1", nombre: "Miranda", created_at: "", updated_at: "" },
  { id: "e2", nombre: "Distrito Capital", created_at: "", updated_at: "" },
];

const mockMunicipalities: Municipality[] = [
  { id: "m1", estado_id: "e1", nombre: "Sucre", created_at: "", updated_at: "" },
  { id: "m2", estado_id: "e1", nombre: "Baruta", created_at: "", updated_at: "" },
  { id: "m3", estado_id: "e2", nombre: "Libertador", created_at: "", updated_at: "" },
];

const mockZones: Zone[] = [
  { id: "z1", municipio_id: "m1", nombre: "Petare", descripcion: null, created_at: "", updated_at: "" },
  { id: "z2", municipio_id: "m1", nombre: "La California", descripcion: null, created_at: "", updated_at: "" },
  { id: "z3", municipio_id: "m2", nombre: "Las Mercedes", descripcion: null, created_at: "", updated_at: "" },
  { id: "z4", municipio_id: "m3", nombre: "Catia", descripcion: null, created_at: "", updated_at: "" },
];

describe("Geo Hierarchy Tree & Recursion", () => {
  it("builds a 3-tier hierarchy tree from flat arrays", () => {
    const tree = buildGeoHierarchyTree(mockStates, mockMunicipalities, mockZones);

    expect(tree).toHaveLength(2);
    expect(tree[0].name).toBe("Miranda");
    expect(tree[0].children).toHaveLength(2);
    expect(tree[0].children?.[0].name).toBe("Sucre");
    expect(tree[0].children?.[0].children).toHaveLength(2);
  });

  it("finds nodes recursively at any depth in the tree", () => {
    const tree = buildGeoHierarchyTree(mockStates, mockMunicipalities, mockZones);

    const foundZone = findInGeoTree(tree, (node) => node.name === "Las Mercedes");
    expect(foundZone).not.toBeNull();
    expect(foundZone?.id).toBe("z3");
    expect(foundZone?.type).toBe("zone");

    const foundMun = findInGeoTree(tree, (node) => node.id === "m3");
    expect(foundMun).not.toBeNull();
    expect(foundMun?.name).toBe("Libertador");

    const missing = findInGeoTree(tree, (node) => node.name === "Nonexistent");
    expect(missing).toBeNull();
  });

  it("recursively collects all child zone IDs for a state or municipality node", () => {
    const tree = buildGeoHierarchyTree(mockStates, mockMunicipalities, mockZones);
    const mirandaNode = tree.find((s) => s.id === "e1");
    expect(mirandaNode).toBeDefined();

    const mirandaZoneIds = collectZoneIds(mirandaNode!);
    expect(mirandaZoneIds).toEqual(["z1", "z2", "z3"]);

    const sucreNode = (mirandaNode?.children ?? []).find((m) => m.id === "m1");
    expect(sucreNode).toBeDefined();
    const sucreZoneIds = collectZoneIds(sucreNode!);
    expect(sucreZoneIds).toEqual(["z1", "z2"]);
  });
});
