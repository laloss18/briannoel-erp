"use client";

import { Check, Receipt, ShieldCheck } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IdChip } from "@/components/ui/id-chip";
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
  modoSeleccion?: boolean;
  seleccionado?: boolean;
  onToggleSeleccion?: (cobro: Cobro) => void;
  onAlternarVerificado?: (cobro: Cobro) => void;
  onVerComprobante?: (cobro: Cobro) => void;
}

export function CobroCard({
  cobro,
  clienteNombre,
  nombrePerfil,
  menuItems = [],
  puedeVerificar = false,
  modoSeleccion = false,
  seleccionado = false,
  onToggleSeleccion,
  onAlternarVerificado,
  onVerComprobante,
}: CobroCardProps) {
  const cobradorNombre = nombrePerfil(cobradoPorId(cobro));
  const reciboTexto = cobro.numero_recibo || `REC-${idCorto(cobro.id)}`;

  return (
    <Card
      onClick={modoSeleccion && onToggleSeleccion ? () => onToggleSeleccion(cobro) : undefined}
      className={`group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985] ${
        modoSeleccion ? "cursor-pointer select-none" : ""
      } ${
        seleccionado
          ? "border-primary/70 bg-primary-soft/10 ring-2 ring-primary/40 shadow-sm"
          : ""
      }`}
    >
      {/* Fila 1: Checkbox (modo selección) + Cliente prominente + Menú contextual */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {modoSeleccion && (
            <button
              type="button"
              role="checkbox"
              aria-checked={seleccionado}
              aria-label={`Seleccionar cobro de ${clienteNombre}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSeleccion?.(cobro);
              }}
              className="flex h-11 w-11 shrink-0 -ml-2 -mt-1 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150 ${
                  seleccionado
                    ? "bg-primary border-primary text-white scale-105"
                    : "border-border-strong bg-surface hover:border-primary"
                }`}
              >
                {seleccionado && <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden />}
              </span>
            </button>
          )}

          <div className="flex flex-col min-w-0 flex-1">
            <span className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em]">
              {clienteNombre}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted mt-1">
              <IdChip>{reciboTexto}</IdChip>
              <span>·</span>
              <span className="font-medium">{fechaHora(cobro.fecha_cobro)}</span>
              <span>·</span>
              <span className="text-muted">Pedido</span>
              <IdChip>{idCorto(cobro.pedido_id)}</IdChip>
            </div>
          </div>
        </div>
        {menuItems.length > 0 && !modoSeleccion ? (
          <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
        ) : null}
      </div>

      {/* Bloque central: Monto dominante y responsable */}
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
          <span className="text-muted truncate max-w-[180px] text-right text-xs">
            Por <strong className="text-foreground/90 font-medium">{cobradorNombre}</strong>
          </span>
        </div>
      </div>

      {/* Pie: Badges de método de pago y verificación + Botón de Comprobante + Acción de Verificación */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="primary">
            {METODO_PAGO_LABELS[cobro.metodo_pago]}
          </Badge>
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

        <div className="flex items-center gap-1.5 ml-auto">
          {onVerComprobante ? (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-11 px-3 text-xs font-semibold gap-1.5"
              onClick={() => onVerComprobante(cobro)}
              aria-label={`Ver comprobante de cobro de ${clienteNombre}`}
            >
              <Receipt className="h-3.5 w-3.5 text-primary" aria-hidden />
              Comprobante
            </Button>
          ) : null}

          {puedeVerificar && onAlternarVerificado ? (
            <Button
              variant={cobro.verificado ? "secondary" : "success"}
              size="sm"
              className="min-h-11 px-3.5 text-xs font-bold"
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
      </div>
    </Card>
  );
}
