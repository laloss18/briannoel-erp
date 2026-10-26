import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/**
 * Primitiva de carga estructural (Skeleton) según UX_Design_Brief.md §4.9.
 * Evita saltos de layout (CLS) mientras se resuelven datos en frío.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-surface-muted/90", className)}
      {...props}
    />
  );
}

/**
 * Esqueleto de cuadrícula de tarjetas para vistas de listado (Clientes, Pedidos, Cobros).
 */
export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Cargando listado"
      className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-4 shadow-soft"
        >
          <div className="flex items-start justify-between gap-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-12 w-full rounded-xl" />
          <div className="flex items-center justify-between pt-1">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}
