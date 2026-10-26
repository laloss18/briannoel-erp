import { Card } from "@/components/ui/card";
import { usd } from "@/lib/format";
import type { TotalesPedido } from "@/types";

export interface PedidoTotalesLiveProps {
  totales: TotalesPedido;
  precioUnitario: number;
  descuento: number;
  ivaPct: number;
  limiteCredito?: number;
}

export function PedidoTotalesLive({
  totales,
  precioUnitario,
  descuento,
  ivaPct,
  limiteCredito,
}: PedidoTotalesLiveProps) {
  const superaLimite = limiteCredito !== undefined && totales.total > limiteCredito;

  return (
    <Card className="flex flex-col gap-3 p-4 bg-surface-muted/60 border border-border/80 shadow-2xs">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-muted">Total del pedido</span>
        <span className="text-2xl font-black text-foreground">{usd(totales.total)}</span>
      </div>

      <div className="flex flex-col gap-1.5 text-xs border-t border-border/50 pt-2 text-muted">
        <div className="flex items-center justify-between">
          <span>Precio unitario</span>
          <span className="font-medium text-foreground">{usd(precioUnitario)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Subtotal</span>
          <span className="font-medium text-foreground">{usd(totales.subtotal)}</span>
        </div>
        {descuento > 0 ? (
          <div className="flex items-center justify-between">
            <span>Descuento aplicado</span>
            <span className="font-medium text-foreground">− {usd(descuento)}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between">
          <span>IVA incluido ({ivaPct}%)</span>
          <span className="font-medium text-foreground">{usd(totales.iva)}</span>
        </div>
      </div>

      {superaLimite ? (
        <div className="rounded-xl bg-warning-soft/70 p-2.5 text-xs text-warning-foreground border border-warning/30">
          ⚠️ El total supera el límite de crédito configurado para este cliente ({usd(limiteCredito!)}).
        </div>
      ) : null}
    </Card>
  );
}
