import { Card } from "@/components/ui/card";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { OrderTotals } from "@/types";

export interface OrderLiveTotalsProps {
  totales?: OrderTotals & { cantidad?: number; precioUnitario?: number };
  totals?: OrderTotals & { cantidad?: number; precioUnitario?: number };
  cantidadTotal?: number;
  totalQuantity?: number;
  precioUnitario?: number;
  unitPrice?: number;
  descuento?: number;
  discount?: number;
  ivaPct?: number;
  limiteCredito?: number;
  creditLimit?: number;
}

export function OrderLiveTotals({
  totales,
  totals,
  cantidadTotal,
  totalQuantity,
  precioUnitario,
  unitPrice,
  descuento,
  discount,
  ivaPct = 0,
  limiteCredito,
  creditLimit,
}: OrderLiveTotalsProps) {
  const activeTotals = totals ?? totales ?? { subtotal: 0, iva: 0, total: 0 };
  const activeQuantity =
    totalQuantity ??
    cantidadTotal ??
    (activeTotals as { cantidad?: number }).cantidad ??
    0;
  const activeUnitPrice =
    unitPrice ??
    precioUnitario ??
    (activeTotals as { precioUnitario?: number }).precioUnitario ??
    0;
  const activeDiscount = discount ?? descuento ?? 0;
  const activeCreditLimit = creditLimit !== undefined ? creditLimit : limiteCredito;

  const { formatearRef, formatearConEquivalente } = useCurrencyRef();
  const exceedsCreditLimit =
    activeCreditLimit !== undefined && activeTotals.total > activeCreditLimit;
  const totalEquivalent = formatearConEquivalente(activeTotals.total);

  return (
    <Card className="flex flex-col gap-3.5 p-4 sm:p-5 bg-surface-muted/60 border border-border/80 shadow-2xs rounded-2xl">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-2">
        <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted">
          Total del pedido
        </span>
        <div className="flex items-baseline gap-2 flex-wrap sm:text-right">
          <span className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight tabular-nums font-mono">
            {totalEquivalent.principal}
          </span>
          <span className="text-xs font-bold font-mono text-muted tabular-nums">
            {totalEquivalent.ves}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 text-xs border-t border-border/50 pt-2.5 text-muted">
        <div className="flex items-center justify-between">
          <span className="font-medium">Cantidad de unidades</span>
          <span className="font-bold font-mono text-foreground tabular-nums">
            {activeQuantity} {activeQuantity === 1 ? "unidad" : "unidades"}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-medium">Precio unitario</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatearRef(activeUnitPrice, 4)}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-medium">Subtotal</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatearRef(activeTotals.subtotal)}
          </span>
        </div>

        {activeDiscount > 0 ? (
          <div className="flex items-center justify-between text-warning">
            <span className="font-medium">Descuento aplicado</span>
            <span className="font-mono font-bold tabular-nums">
              − {formatearRef(activeDiscount)}
            </span>
          </div>
        ) : null}

        <div className="flex items-center justify-between">
          <span className="font-medium">IVA incluido ({ivaPct}%)</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatearRef(activeTotals.iva)}
          </span>
        </div>
      </div>

      {exceedsCreditLimit ? (
        <div className="rounded-xl bg-warning-soft/70 p-2.5 text-xs text-warning-foreground border border-warning/30 font-medium">
          ⚠️ El total supera el límite de crédito configurado para este cliente (
          <span className="font-mono tabular-nums">{formatearRef(activeCreditLimit!)}</span>).
        </div>
      ) : null}
    </Card>
  );
}

export type PedidoTotalesLiveProps = OrderLiveTotalsProps;
export const PedidoTotalesLive = OrderLiveTotals;
