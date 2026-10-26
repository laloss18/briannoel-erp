import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fecha, usd, ves } from "@/lib/format";
import { idCorto } from "@/lib/pedidos";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import type { Cobro } from "@/types";

export interface PagoRecibidoCardProps {
  cobro: Cobro;
}

export function PagoRecibidoCard({ cobro }: PagoRecibidoCardProps) {
  const reciboTexto = cobro.numero_recibo || `REC-${idCorto(cobro.id)}`;
  const tieneEquivalenteBs =
    cobro.moneda === "VES" && cobro.monto > 0
      ? ves(cobro.monto)
      : cobro.tasa_aplicada > 0
      ? ves(cobro.monto_usd * cobro.tasa_aplicada)
      : null;

  return (
    <Card className="flex flex-col gap-2.5 p-3.5 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]">
      {/* Fila 1: Fecha y Recibo a la izquierda + Monto en USD (y Bs) a la derecha */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-muted tracking-tight">
            {fecha(cobro.fecha_cobro)}
          </span>
          <span className="font-mono text-[11px] font-bold text-primary bg-primary-soft/80 px-2 py-0.5 rounded-md border border-primary/20">
            {reciboTexto}
          </span>
        </div>
        <div className="flex flex-col items-end shrink-0">
          <span className="text-base font-extrabold text-success tracking-tight">
            {usd(cobro.monto_usd)}
          </span>
          {tieneEquivalenteBs ? (
            <span className="text-[11px] font-medium text-muted">
              ({tieneEquivalenteBs})
            </span>
          ) : null}
        </div>
      </div>

      {/* Fila 2: Método de pago como chip + Enlace directo al identificador + Verificación */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-border/50">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge tone="primary" size="sm">
            {METODO_PAGO_LABELS[cobro.metodo_pago]}
          </Badge>
          <Link
            href={`/pedidos/${cobro.pedido_id}`}
            className="font-mono text-[11px] font-bold text-primary bg-surface-muted px-2 py-0.5 rounded border border-border/60 hover:border-primary/40 transition-colors"
          >
            {idCorto(cobro.pedido_id)}
          </Link>
        </div>

        <Badge tone={cobro.verificado ? "success" : "neutral"} size="sm">
          {cobro.verificado ? "Verificado" : "Sin verificar"}
        </Badge>
      </div>
    </Card>
  );
}
