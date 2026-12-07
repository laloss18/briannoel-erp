"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, Receipt, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IdChip } from "@/components/ui/id-chip";
import { Modal } from "@/components/ui/modal";
import { buildPaymentReceipt } from "@/lib/domain/receipt";
import { buildWhatsAppUrl } from "@/lib/utils/contact";
import { formatDateTime, formatVes } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import { formatOrderNumber, getShortId } from "@/lib/domain/orders";
import type { Customer, Payment, Order } from "@/types";

export interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  cobro?: Payment | null;
  payment?: Payment | null;
  cliente?: Customer | null;
  customer?: Customer | null;
  pedido?: Order | null;
  order?: Order | null;
  cobradorNombre?: string;
  collectorName?: string;
}

export type ComprobanteModalProps = ReceiptModalProps;

export function ReceiptModal({
  isOpen,
  onClose,
  cobro: cobroProp,
  payment: paymentProp,
  cliente: clienteProp,
  customer: customerProp,
  pedido: pedidoProp,
  order: orderProp,
  cobradorNombre: cobradorNombreProp,
  collectorName: collectorNameProp,
}: ReceiptModalProps) {
  const payment = paymentProp !== undefined ? paymentProp : (cobroProp ?? null);
  const customer = customerProp !== undefined ? customerProp : (clienteProp ?? null);
  const order = orderProp !== undefined ? orderProp : (pedidoProp ?? null);
  const collectorName = collectorNameProp !== undefined ? collectorNameProp : cobradorNombreProp;

  const { formatRef } = useCurrencyRef();
  const [copied, setCopied] = useState(false);

  if (!payment) return null;

  const customerName = customer?.nombre || "Cliente";
  const receiptCode = payment.numero_recibo || `REC-${getShortId(payment.id)}`;

  const receiptText = buildPaymentReceipt({
    cobro: payment,
    clienteNombre: customerName,
    pedido: order ?? null,
    cobradorNombre: collectorName,
  });

  const waHref = customer?.telefono ? buildWhatsAppUrl(customer.telefono, receiptText) : null;

  async function copyText() {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  }

  return (
    <Modal open={isOpen} title="Comprobante de Cobro" onClose={onClose} className="max-w-md">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <Receipt className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Comprobante de Cobro</p>
              <p className="text-xs text-muted">{formatDateTime(payment.fecha_cobro)}</p>
            </div>
          </div>
          <IdChip>{receiptCode}</IdChip>
        </div>

        <div className="rounded-xl border border-border/70 bg-surface-muted/60 p-4 space-y-3">
          <div className="flex items-baseline justify-between border-b border-border/50 pb-3">
            <span className="text-xs font-medium text-muted">Monto cobrado</span>
            <div className="text-right">
              <div className="text-xl font-extrabold font-mono tabular-nums text-foreground tracking-tight">
                {formatRef(payment.monto_usd)}
              </div>
              {payment.tasa_aplicada > 0 ? (
                <div className="text-xs font-semibold font-mono tabular-nums text-muted">
                  {formatVes(
                    payment.moneda === "VES"
                      ? payment.monto
                      : payment.monto_usd * payment.tasa_aplicada,
                  )}{" "}
                  · Tasa {payment.tasa_aplicada}
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Cliente:</span>
              <strong className="text-foreground font-semibold">{customerName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Pedido:</span>
              <span className="font-mono tabular-nums font-semibold">
                {order ? formatOrderNumber(order) : getShortId(payment.pedido_id)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Método:</span>
              <span className="font-semibold">{PAYMENT_METHOD_LABELS[payment.metodo_pago]}</span>
            </div>
            {payment.banco_emisor ? (
              <div className="flex justify-between">
                <span className="text-muted">Banco:</span>
                <span>{payment.banco_emisor}</span>
              </div>
            ) : null}
            {payment.numero_transaccion ? (
              <div className="flex justify-between">
                <span className="text-muted">Referencia:</span>
                <span className="font-mono">{payment.numero_transaccion}</span>
              </div>
            ) : null}
            {collectorName ? (
              <div className="flex justify-between">
                <span className="text-muted">Cobrado por:</span>
                <span>{collectorName}</span>
              </div>
            ) : null}
          </div>

          <div className="pt-2 border-t border-border/50 flex justify-between items-center">
            <span className="text-xs text-muted">Estado del cobro:</span>
            {payment.verificado ? (
              <Badge tone="success" size="sm">
                <ShieldCheck className="h-3.5 w-3.5 mr-0.5 inline-block" aria-hidden />
                Verificado
              </Badge>
            ) : (
              <Badge tone="neutral" size="sm">
                Por verificar
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Enviar por WhatsApp"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-success px-4 py-2.5 text-xs font-bold text-success-foreground transition-opacity hover:opacity-90 active:scale-[0.99]"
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
            onClick={copyText}
            aria-label="Copiar comprobante"
          >
            {copied ? (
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

export const ComprobanteModal = ReceiptModal;
