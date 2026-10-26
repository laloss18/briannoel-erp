"use client";

import { ShieldCheck } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fechaHora, usd, ves } from "@/lib/format";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import { idCorto } from "@/lib/pedidos";
import { cobradoPorId } from "@/lib/cobros";
import type { Cobro } from "@/types";

export interface CobroCardProps {
  cobro: Cobro;
  clienteNombre: string;
  nombrePerfil: (id: string) => string;
  menuItems?: CardAction[];
  puedeVerificar?: boolean;
  onAlternarVerificado?: (cobro: Cobro) => void;
}

export function CobroCard({
  cobro,
  clienteNombre,
  nombrePerfil,
  menuItems = [],
  puedeVerificar = false,
  onAlternarVerificado,
}: CobroCardProps) {
  const cobradorNombre = nombrePerfil(cobradoPorId(cobro));
  const reciboTexto = cobro.numero_recibo || `REC-${idCorto(cobro.id)}`;

  return (
    <Card className="group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]">
      {/* Fila 1: Cliente prominente + Menú contextual */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex flex-col min-w-0 flex-1">
          <span className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em]">
            {clienteNombre}
          </span>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted mt-0.5">
            <span className="font-mono text-[11px] font-semibold text-foreground/80 bg-surface-muted px-1.5 py-0.5 rounded border border-border/50">
              {reciboTexto}
            </span>
            <span>·</span>
            <span>{fechaHora(cobro.fecha_cobro)}</span>
            <span>·</span>
            <span className="font-mono text-[11px] font-bold text-foreground/80 bg-surface-muted px-1.5 py-0.5 rounded border border-border/50">
              {idCorto(cobro.pedido_id)}
            </span>
          </div>
        </div>
        {menuItems.length > 0 ? (
          <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
        ) : null}
      </div>

      {/* Bloque central: Monto dominante y método */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-surface-muted/70 px-3 py-2.5 text-xs">
        <div className="flex items-baseline gap-2">
          <span className="text-lg sm:text-xl font-extrabold text-foreground tracking-[-0.02em]">
            {usd(cobro.monto_usd)}
          </span>
          {cobro.moneda === "VES" && cobro.monto > 0 ? (
            <span className="text-muted font-medium text-xs">({ves(cobro.monto)})</span>
          ) : cobro.tasa_aplicada > 0 ? (
            <span className="text-muted font-medium text-xs">({ves(cobro.monto_usd * cobro.tasa_aplicada)})</span>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <Badge tone="primary">
            {METODO_PAGO_LABELS[cobro.metodo_pago]}
          </Badge>
          <span className="text-muted truncate max-w-[140px] text-right text-[11px]">
            Por <strong className="text-foreground/90 font-medium">{cobradorNombre}</strong>
          </span>
        </div>
      </div>

      {/* Pie: Badges de verificación + Acción rápida */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {cobro.verificado ? (
            <Badge tone="success">
              <ShieldCheck className="h-3.5 w-3.5 mr-0.5 inline-block" aria-hidden />
              Verificado
            </Badge>
          ) : (
            <Badge tone="neutral">Sin verificar</Badge>
          )}
          {cobro.editado_en ? <Badge tone="warning">Editado</Badge> : null}
        </div>

        {puedeVerificar && onAlternarVerificado ? (
          <Button
            variant={cobro.verificado ? "secondary" : "success"}
            size="sm"
            className="min-h-[44px] px-3.5 text-xs font-bold ml-auto"
            aria-label={
              cobro.verificado
                ? `Sin verificar cobro de ${clienteNombre}`
                : `Verificar cobro de ${clienteNombre}`
            }
            onClick={() => onAlternarVerificado(cobro)}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            {cobro.verificado ? "Sin Verificar" : "Verificar"}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
