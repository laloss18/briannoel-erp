import { describe, expect, it } from "vitest";
import { dataCache } from "./cache";

describe("dataCache", () => {
  it("almacena y recupera valores antes de expirar", () => {
    dataCache.set("test-key", { count: 42 }, 1000);
    expect(dataCache.get("test-key")).toEqual({ count: 42 });
  });

  it("invalida claves por prefijo correctamente", () => {
    dataCache.set("pedidos:list", [1, 2, 3]);
    dataCache.set("pedidos:detail:1", { id: "1" });
    dataCache.set("clientes:list", ["a", "b"]);

    dataCache.invalidate("pedidos");

    expect(dataCache.get("pedidos:list")).toBeNull();
    expect(dataCache.get("pedidos:detail:1")).toBeNull();
    expect(dataCache.get("clientes:list")).toEqual(["a", "b"]);
  });

  it("fetchOr recupera de caché sin llamar de nuevo a la función", async () => {
    let callCount = 0;
    const fetcher = async () => {
      callCount++;
      return "resultado";
    };

    const res1 = await dataCache.fetchOr("fetch-key", fetcher);
    const res2 = await dataCache.fetchOr("fetch-key", fetcher);

    expect(res1).toBe("resultado");
    expect(res2).toBe("resultado");
    expect(callCount).toBe(1);
  });
});
