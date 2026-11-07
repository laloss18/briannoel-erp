import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useProgressiveList } from "@/lib/hooks/use-progressive-list";

describe("useProgressiveList", () => {
  it("monta inicialmente 30 elementos de una lista masiva (ej. 988 cobros) y carga en lotes de 30", () => {
    const items = Array.from({ length: 988 }, (_, i) => ({ id: `c-${i + 1}` }));

    const { result } = renderHook(() => useProgressiveList(items, 30));

    expect(result.current.visibleItems).toHaveLength(30);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.remainingCount).toBe(958);
    expect(result.current.totalCount).toBe(988);

    act(() => {
      result.current.loadMore();
    });

    expect(result.current.visibleItems).toHaveLength(60);
    expect(result.current.remainingCount).toBe(928);
  });

  it("reinicia la ventana al primer lote cuando cambia la lista filtrada", () => {
    const inicial = Array.from({ length: 120 }, (_, i) => i);
    const { result, rerender } = renderHook(
      ({ data }) => useProgressiveList(data, 30),
      { initialProps: { data: inicial } },
    );

    act(() => {
      result.current.loadMore();
      result.current.loadMore();
    });
    expect(result.current.visibleItems).toHaveLength(90);

    const filtrada = Array.from({ length: 45 }, (_, i) => i);
    rerender({ data: filtrada });

    expect(result.current.visibleItems).toHaveLength(30);
    expect(result.current.remainingCount).toBe(15);
    expect(result.current.hasMore).toBe(true);
  });
});
