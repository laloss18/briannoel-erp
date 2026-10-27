import { describe, it, expect, beforeEach } from "vitest";
import { MockDataProvider } from "./mock-provider";

describe("MockDataProvider - verificarCobrosLote", () => {
  let provider: MockDataProvider;

  beforeEach(() => {
    provider = new MockDataProvider();
  });

  it("actualiza múltiples cobros en bloque y retorna la cantidad modificada", async () => {
    const cobrosIniciales = await provider.listCobros();
    expect(cobrosIniciales.length).toBeGreaterThan(1);

    const idsParaVerificar = [cobrosIniciales[0].id, cobrosIniciales[1].id];
    const actualizados = await provider.verificarCobrosLote(idsParaVerificar, true, "user-admin-1");

    expect(actualizados).toBe(2);

    const cobrosActualizados = await provider.listCobros();
    const c1 = cobrosActualizados.find((c) => c.id === idsParaVerificar[0]);
    const c2 = cobrosActualizados.find((c) => c.id === idsParaVerificar[1]);

    expect(c1?.verificado).toBe(true);
    expect(c1?.verificado_por).toBe("user-admin-1");
    expect(c1?.verificado_at).not.toBeNull();

    expect(c2?.verificado).toBe(true);
    expect(c2?.verificado_por).toBe("user-admin-1");
    expect(c2?.verificado_at).not.toBeNull();
  });

  it("retorna 0 si la lista de ids está vacía", async () => {
    const actualizados = await provider.verificarCobrosLote([], true, "user-admin-1");
    expect(actualizados).toBe(0);
  });
});
