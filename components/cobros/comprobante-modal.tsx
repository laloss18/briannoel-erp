"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, Receipt, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IdChip } from "@/components/ui/id-chip";
import { Modal } from "@/components/ui/modal";
import { construirComprobante } from "@/lib/comprobante";
import { urlWhatsApp } from "@/lib/contacto";
import { fechaHora, usd, ves } from "@/lib/format";
import { METODO_PAGO_LABELS } from "@/lib/labels";
import { idCorto } from "@/lib/pedidos";
import type { Cliente, Cobro, Pedido } from "@/types";

export interface ComprobanteModalProps {
  isOpen: boolean;
  onClose: () => void;
  cobro: Cobro | null;
  cliente?: Cliente | null;
  pedido?: Pedido | null;
  cobradorNombre?: string;
}

export function ComprobanteModal({
  isOpen,
  onClose,
  cobro,
  cliente,
  pedido,
  cobradorNombre,
}: ComprobanteModalProps) {
  const [copiado, setCopiado] = useState(false);

  if (!cobro) return null;

  const clienteNombre = cliente?.nombre || "Cliente";
  const reciboCodigo = cobro.numero_recibo || `REC-${idCorto(cobro.id)}`;

  const textoComprobante = construirComprobante({
    cobro,
    clienteNombre,
    pedido: pedido ?? null,
    cobradorNombre,
  });

  const waHref = cliente?.telefono ? urlWhatsApp(cliente.telefono, textoComprobante) : null;

  async function copiarTexto() {
    try {
      await navigator.clipboard.writeText(textoComprobante);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Fallback si no está disponible el clipboard
    }
  }

  return (
    <Modal open={isOpen} titulo="Comprobante de Cobro" onClose={onClose} className="max-w-md">
      <div className="flex flex-col gap-4">
        {/* Cabecera del recibo */}
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <Receipt className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Comprobante de Cobro</p>
              <p className="text-xs text-muted">{fechaHora(cobro.fecha_cobro)}</p>
            </div>
          </div>
          <IdChip>{reciboCodigo}</IdChip>
        </div>

        {/* Tarjeta con los detalles financieros */}
        <div className="rounded-xl border border-border/70 bg-surface-muted/60 p-4 space-y-3">
          {/* Montos destacados */}
          <div className="flex items-baseline justify-between border-b border-border/50 pb-3">
            <span className="text-xs font-medium text-muted">Monto cobrado</span>
            <div className="text-right">
              <div className="text-xl font-extrabold text-foreground tracking-tight">
                {usd(cobro.monto_usd)}
              </div>
              {cobro.tasa_aplicada > 0 ? (
                <div className="text-xs font-semibold text-muted">
                  {ves(cobro.moneda === "VES" ? cobro.monto : cobro.monto_usd * cobro.tasa_aplicada)} · Tasa {cobro.tasa_aplicada}
                </div>
              ) : null}
            </div>
          </div>

          {/* Datos del cliente y pedido */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Cliente:</span>
              <strong className="text-foreground font-semibold">{clienteNombre}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Pedido:</span>
              <span className="font-mono font-semibold">{idCorto(cobro.pedido_id)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Método:</span>
              <span className="font-semibold">{METODO_PAGO_LABELS[cobro.metodo_pago]}</span>
            </div>
            {cobro.banco_emisor ? (
              <div className="flex justify-between">
                <span className="text-muted">Banco:</span>
                <span>{cobro.banco_emisor}</span>
              </div>
            ) : null}
            {cobro.numero_transaccion ? (
              <div className="flex justify-between">
                <span className="text-muted">Referencia:</span>
                <span className="font-mono">{cobro.numero_transaccion}</span>
              </div>
            ) : null}
            {cobradorNombre ? (
              <div className="flex justify-between">
                <span className="text-muted">Cobrado por:</span>
                <span>{cobradorNombre}</span>
              </div>
            ) : null}
          </div>

          {/* Estado de verificación */}
          <div className="pt-2 border-t border-border/50 flex justify-between items-center">
            <span className="text-xs text-muted">Estado del cobro:</span>
            {cobro.verificado ? (
              <Badge tone="success" size="sm">
                <ShieldCheck className="h-3.5 w-3.5 mr-0.5 inline-block" aria-hidden />
                Verificado
              </Badge>
            ) : (
              <Badge tone="neutral" size="sm">
                Pendiente de verificación
              </Badge>
            )}
          </div>
        </div>

        {/* Acciones del comprobante */}
        <div className="flex flex-col gap-2 pt-1">
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Enviar por WhatsApp"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-success px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Enviar por WhatsApp</span>
            </a>
          ) : null}

          <Button
            variant="secondary"
            size="md"
            fullWidth
            className="min-h-12 text-xs font-bold gap-2"
            onClick={copiarTexto}
            aria-label="Copiar comprobante"
          >
            {copiado ? (
              <>
                <Check className="h-4 w-4 text-success" aria-hidden="true" />
                <span>¡Copiado al portapapeles!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copiar comprobante</span>
              </>
            )}
          </Button>

          <Button
            variant="ghost"
            size="md"
            fullWidth
            className="min-h-11 text-xs font-semibold text-muted"
            onClick={onClose}
          >
            Cerrar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
