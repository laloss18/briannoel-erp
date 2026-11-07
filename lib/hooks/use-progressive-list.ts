"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface ProgressiveListResult<T> {
  visibleItems: T[];
  hasMore: boolean;
  remainingCount: number;
  totalCount: number;
  loadMore: () => void;
  sentinelRef: (node: HTMLElement | null) => void;
}

/**
 * Hook de ventana progresiva para listas extensas (ej. 988 cobros o cientos de pedidos).
 * Monta inicialmente `pageSize` tarjetas (30 por defecto) y carga lotes adicionales
 * automáticamente mediante `IntersectionObserver` al acercarse al final del scroll,
 * conservando el 100% de `items` en memoria para totales y selección en lote.
 */
export function useProgressiveList<T>(
  items: T[],
  pageSize = 30,
): ProgressiveListResult<T> {
  const [windowState, setWindowState] = useState<{
    itemsRef: T[];
    limit: number;
  }>({
    itemsRef: items,
    limit: pageSize,
  });

  // Si la referencia del arreglo filtrado cambia, el límite efectivo se reinicia a pageSize sin disparar useEffect extra
  const effectiveLimit =
    windowState.itemsRef === items ? windowState.limit : pageSize;

  const totalCount = items.length;
  const hasMore = effectiveLimit < totalCount;
  const remainingCount = Math.max(0, totalCount - effectiveLimit);

  const visibleItems = useMemo(
    () => (hasMore ? items.slice(0, effectiveLimit) : items),
    [items, hasMore, effectiveLimit],
  );

  const loadMore = useCallback(() => {
    setWindowState((prev) => {
      const currentLimit = prev.itemsRef === items ? prev.limit : pageSize;
      const nextLimit = Math.min(items.length, currentLimit + pageSize);
      return {
        itemsRef: items,
        limit: nextLimit,
      };
    });
  }, [items, pageSize]);

  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);

  const sentinelRef = useCallback(
    (node: HTMLElement | null) => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }

      if (
        !node ||
        !hasMore ||
        typeof window === "undefined" ||
        typeof window.IntersectionObserver === "undefined"
      ) {
        return;
      }

      observerRef.current = new window.IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry && entry.isIntersecting) {
            loadMore();
          }
        },
        { rootMargin: "320px" },
      );

      observerRef.current.observe(node);
    },
    [hasMore, loadMore],
  );

  return {
    visibleItems,
    hasMore,
    remainingCount,
    totalCount,
    loadMore,
    sentinelRef,
  };
}
