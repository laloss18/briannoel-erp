"use client";

import Link from "next/link";
import { CheckCircle2, CreditCard, PackageCheck } from "lucide-react";
import { CardActions, CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { numero, fecha, usd } from "@/lib/format";
import {
  DEUDA_ESTADO_LABELS,
  DEUDA_ESTADO_TONE,
  TIPO_VENTA_TONE,
} from "@/lib/labels";
import { esCobrable, idCorto } from "@/lib/pedidos";
import type { Pedido } from "@/types";
import { saldoPendienteUsd } from "@/types";

export interface PedidoCardActions {
  onAprobar?: (pedido: Pedido) => void;
  onEntregar?: (pedido: Pedido) => void;
  onCobrar?: (pedido: Pedido) => void;
  procesando?: boolean;
}

export interface PedidoCardProps extends PedidoCardActions {
  pedido: Pedido;
  clienteNombre: string;
  verMontos: boolean;
  /** Acciones secundarias del menú contextual (⋯). */
  menuItems?: CardAction[];
}

export function PedidoCard({
  pedido,
  clienteNombre,
  verMontos,
  onAprobar,
  onEntregar,
  onCobrar,
  procesando = false,
  menuItems = [],
}: PedidoCardProps) {
  const saldo = saldoPendienteUsd(pedido);
  const entregado =
    Boolean(pedido.fecha_entrega) ||
    ["entregado", "pagado_parcial", "pagado_total", "devuelto"].includes(pedido.estado);
  const puedeCobrar = Boolean(onCobrar && saldo > 0 && esCobrable(pedido.estado));
  const href = `/pedidos/${pedido.id}`;
  const hayAcciones = Boolean(onAprobar || onEntregar || puedeCobrar);

  const esPagadoTotal = pedido.estado === "pagado_total" || pedido.deuda_estado === "pagado";
  const esPagadoParcial = pedido.estado === "pagado_parcial" || pedido.deuda_estado === "pagando";

  return (
    <Card className="group flex flex-col justify-between gap-3.5 p-4 sm:p-5 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col min-w-0 flex-1">
            <Link
              href={href}
              className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em] hover:text-primary transition-colors"
            >
              {clienteNombre}
            </Link>
            <div className="flex items-center gap-2 text-xs text-muted mt-1">
              <span className="font-mono text-[11px] font-bold text-foreground/90 bg-surface-muted px-2 py-0.5 rounded border border-border/60">
                {idCorto(pedido.id)}
              </span>
              <span>·</span>
              <span className="font-medium">
                {pedido.fecha_entrega
                  ? `Entregado ${fecha(pedido.fecha_entrega)}`
                  : `Pedido ${fecha(pedido.fecha_pedido)}`}
              </span>
            </div>
          </div>
          <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
        </div>

        <Link href={href} className="flex flex-col gap-2.5">
          {/* Fila intermedia: Chips de Tipo de venta, Ciclo (Pedido/Entregado) y Cobro */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Ciclo físico destacado: si es Pedido captado/por entregar o ya Entregado */}
            <Badge tone={entregado ? "success" : "info"}>
              {entregado ? "Entregado" : "Por entregar"}
            </Badge>
            {/* Tipo de venta */}
            <Badge tone={TIPO_VENTA_TONE[pedido.tipo_venta]}>
              {pedido.tipo_venta === "credito" ? "Crédito" : "Contado"}
            </Badge>

            {/* Estado financiero de deuda */}
            {esPagadoTotal ? (
              <Badge tone="success">Pagado</Badge>
            ) : esPagadoParcial ? (
              <Badge tone="warning">Pagado parcial</Badge>
            ) : (
              <Badge tone={DEUDA_ESTADO_TONE[pedido.deuda_estado]}>
                {pedido.deuda_estado === "vencido"
                  ? "Vencido en mora"
                  : DEUDA_ESTADO_LABELS[pedido.deuda_estado]}
              </Badge>
            )}
          </div>

          {/* Bloque cuantitativo y financiero claramente diferenciados */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-surface-muted/70 p-2.5 sm:px-3 sm:py-2.5 text-xs">
            {/* Volumen físico separado a la izquierda */}
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-surface border border-border/70 px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs">
              <span className="text-muted font-normal text-[11px]">Volumen:</span>
              <span className="font-bold">{numero(pedido.cantidad)} cajas</span>
            </div>

            {/* Balances financieros a la derecha */}
            {verMontos ? (
              <div className="flex items-baseline gap-2.5 ml-auto">
                <span className="text-xs font-medium text-muted">
                  Total: <strong className="text-foreground font-bold">{usd(pedido.monto_total_usd)}</strong>
                </span>
                {saldo > 0 ? (
                  <span
                    className={
                      pedido.deuda_estado === "vencido"
                        ? "font-bold text-danger text-xs"
                        : "font-semibold text-warning text-xs"
                    }
                  >
                    Por cobrar: <strong className="font-bold">{usd(saldo)}</strong>
                  </span>
                ) : (
                  <span className="font-bold text-success text-xs">✓ Al día</span>
                )}
              </div>
            ) : null}
          </div>
        </Link>
      </div>

      {hayAcciones ? (
        <CardActions className="pt-2 border-t border-border/50 sm:flex-row gap-2">
          {onAprobar && pedido.estado === "captado" ? (
            <Button
              variant="success"
              size="md"
              fullWidth
              className="min-h-[48px] text-xs font-bold gap-2 sm:flex-1"
              disabled={procesando}
              onClick={() => onAprobar(pedido)}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Aprobar pedido
            </Button>
          ) : null}
          {onEntregar && pedido.estado === "evaluado" ? (
            <Button
              size="md"
              fullWidth
              className="min-h-[48px] text-xs font-bold gap-2 sm:flex-1"
              disabled={procesando}
              onClick={() => onEntregar(pedido)}
            >
              <PackageCheck className="h-4 w-4" aria-hidden />
              Marcar como entregado
            </Button>
          ) : null}
          {puedeCobrar ? (
            <Button
              size="md"
              fullWidth
              className="min-h-[48px] text-xs font-bold gap-2 sm:flex-1"
              disabled={procesando}
              onClick={() => onCobrar?.(pedido)}
            >
              <CreditCard className="h-4 w-4" aria-hidden />
              Cobrar {verMontos ? usd(saldo) : ""}
            </Button>
          ) : null}
        </CardActions>
      ) : null}
    </Card>
  );
}
