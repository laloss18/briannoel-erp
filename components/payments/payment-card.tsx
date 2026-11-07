"use client";

import { memo, useState } from "react";
import {
  Banknote,
  Building2,
  Check,
  Copy,
  Receipt,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IdChip } from "@/components/ui/id-chip";
import { formatDateTime, formatNumber, formatUsd, formatVes } from "@/lib/utils/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import { getShortId } from "@/lib/domain/orders";
import { getCollectedById } from "@/lib/domain/payments";
import { cn } from "@/lib/utils/cn";
import type { Payment } from "@/types";

export interface PaymentCardProps {
  cobro?: Payment;
  payment?: Payment;
  clienteNombre?: string;
  customerName?: string;
  nombrePerfil?: ((id: string) => string) | ((id: string | null) => string);
  getProfileName?: ((id: string) => string) | ((id: string | null) => string);
  context?: "module" | "order_detail";
  orderTasaBcv?: number;
  menuItems?: CardAction[];
  puedeVerificar?: boolean;
  canVerify?: boolean;
  modoSeleccion?: boolean;
  selectionMode?: boolean;
  seleccionado?: boolean;
  selected?: boolean;
  onToggleSeleccion?: (cobro: Payment) => void;
  onToggleSelection?: (payment: Payment) => void;
  onToggleSelect?: (payment: Payment) => void;
  onAlternarVerificado?: (cobro: Payment) => void;
  onToggleVerified?: (payment: Payment) => void;
  onVerComprobante?: (cobro: Payment) => void;
  onViewReceipt?: (payment: Payment) => void;
}

export type CobroCardProps = PaymentCardProps;

function getInitials(name: string): string {
  if (!name || name === "—" || name === "Sin asignar") return "--";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getPaymentMethodIcon(method: Payment["metodo_pago"]) {
  switch (method) {
    case "pago_movil":
      return <Smartphone className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />;
    case "transferencia":
      return <Building2 className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />;
    case "efectivo_usd":
    case "efectivo_bs":
    case "zelle":
    default:
      return <Banknote className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />;
  }
}

export const PaymentCard = memo(function PaymentCard({
  cobro,
  payment: paymentProp,
  clienteNombre,
  customerName: customerNameProp,
  nombrePerfil,
  getProfileName: getProfileNameProp,
  context = "module",
  orderTasaBcv,
  menuItems = [],
  puedeVerificar,
  canVerify: canVerifyProp = false,
  modoSeleccion,
  selectionMode: selectionModeProp = false,
  seleccionado,
  selected: selectedProp = false,
  onToggleSeleccion,
  onToggleSelection: onToggleSelectionProp,
  onToggleSelect,
  onAlternarVerificado,
  onToggleVerified: onToggleVerifiedProp,
  onVerComprobante,
  onViewReceipt: onViewReceiptProp,
}: PaymentCardProps) {
  const [copiedRef, setCopiedRef] = useState(false);
  const payment = paymentProp ?? cobro!;
  const customerName = customerNameProp ?? clienteNombre ?? "";
  const getProfileName = (id: string | null): string => {
    if (!id) return "Sin asignar";
    const resolver = getProfileNameProp ?? nombrePerfil;
    if (resolver) {
      const resolved = resolver(id);
      if (resolved && !/^[0-9a-f-]{36}$/i.test(resolved) && resolved !== id) {
        return resolved;
      }
    }
    return "Sin asignar";
  };
  const canVerify = canVerifyProp || Boolean(puedeVerificar);
  const selectionMode = selectionModeProp || Boolean(modoSeleccion);
  const isSelected = selectedProp || Boolean(seleccionado);
  const onToggleSelection = onToggleSelect ?? onToggleSelectionProp ?? onToggleSeleccion;
  const onToggleVerified = onToggleVerifiedProp ?? onAlternarVerificado;
  const onViewReceipt = onViewReceiptProp ?? onVerComprobante;

  if (!payment) return null;

  const collectorUserId = getCollectedById(payment);
  const collectorName = getProfileName(collectorUserId);
  const registrarUserId = payment.registrado_por;
  const hasDifferentRegistrar = Boolean(registrarUserId && registrarUserId !== collectorUserId);
  const registrarName = hasDifferentRegistrar ? getProfileName(registrarUserId) : "";
  const receiptText = payment.numero_recibo || `REC-${getShortId(payment.id)}`;

  const isVes = payment.moneda === "VES";
  const vesAmount = isVes
    ? payment.monto > 0
      ? payment.monto
      : payment.tasa_aplicada > 0
        ? payment.monto_usd * payment.tasa_aplicada
        : 0
    : 0;
  const historicalRate =
    payment.tasa_aplicada > 0
      ? payment.tasa_aplicada
      : orderTasaBcv && orderTasaBcv > 0
        ? orderTasaBcv
        : 0;

  const handleCopyRef = async (e: React.MouseEvent, refText: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(refText);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // fallback
    }
  };

  return (
    <Card
      onClick={selectionMode && onToggleSelection ? () => onToggleSelection(payment) : undefined}
      className={cn(
        "cv-card group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985] rounded-2xl",
        selectionMode && "cursor-pointer select-none",
        isSelected && "border-primary/70 bg-primary-soft/10 ring-2 ring-primary/40 shadow-sm",
      )}
    >
      {context === "order_detail" ? (
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span className="font-mono text-xs font-black text-primary bg-primary-soft px-2 py-0.5 rounded-md border border-primary/30 tracking-wide">
              {receiptText}
            </span>
            <span>·</span>
            <span className="font-medium">{formatDateTime(payment.fecha_cobro)}</span>
          </div>
          <div className="flex items-center gap-2">
            {payment.verificado ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Verificado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                Sin verificar
              </span>
            )}
            {payment.editado_en ? <Badge tone="warning">Editado</Badge> : null}
            {menuItems.length > 0 && !selectionMode ? (
              <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {selectionMode && (
              <button
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                aria-label={`Seleccionar cobro de ${customerName}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelection?.(payment);
                }}
                className="flex h-11 w-11 shrink-0 -ml-2 -mt-1 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150",
                    isSelected
                      ? "bg-primary border-primary text-white scale-105"
                      : "border-border-strong bg-surface hover:border-primary",
                  )}
                >
                  {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden />}
                </span>
              </button>
            )}

            <div className="flex flex-col min-w-0 flex-1">
              <span className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em]">
                {customerName}
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted mt-1">
                <span className="font-mono text-xs font-black text-primary bg-primary-soft px-2 py-0.5 rounded-md border border-primary/30 tracking-wide">
                  {receiptText}
                </span>
                <span>·</span>
                <span className="text-muted">Pedido</span>
                <IdChip>{getShortId(payment.pedido_id)}</IdChip>
                <span>·</span>
                <span className="font-medium">{formatDateTime(payment.fecha_cobro)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {payment.verificado ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Verificado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Sin verificar
              </span>
            )}
            {payment.editado_en ? <Badge tone="warning">Editado</Badge> : null}
            {menuItems.length > 0 && !selectionMode ? (
              <CardMenu items={menuItems} className="-mr-1 shrink-0" />
            ) : null}
          </div>
        </div>
      )}

      {/* Financial & Collector Row (Fintech Clean Surface) */}
      <div className="rounded-xl bg-surface-muted/50 dark:bg-card/40 p-3 sm:p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">
            Monto del cobro
          </span>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-black text-foreground tracking-tight font-mono">
              {formatUsd(payment.monto_usd)}
            </span>
            <span className="text-xs font-bold text-muted">USD</span>
            {isVes && vesAmount > 0 ? (
              <span className="text-xs sm:text-sm font-semibold text-muted ml-1 font-mono">
                ({formatVes(vesAmount)})
              </span>
            ) : null}
          </div>
          {isVes && historicalRate > 0 ? (
            <span className="text-xs text-muted/80 font-medium">
              Tasa: {formatNumber(historicalRate)} Bs/$
            </span>
          ) : !isVes && historicalRate > 0 ? (
            <span className="text-xs text-muted/80 font-medium">
              Tasa del día: {formatNumber(historicalRate)} Bs/$
            </span>
          ) : null}
        </div>

        {/* Collector Info Pill (Flat, no extra box) */}
        <div className="flex items-center gap-2 rounded-xl bg-surface/80 dark:bg-surface/40 px-2.5 py-1.5 shrink-0 max-w-[150px] sm:max-w-[170px]">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-black text-xs">
            {getInitials(collectorName)}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-muted leading-tight">Cobrado por</span>
            <span
              className="text-xs font-bold text-foreground leading-tight truncate"
              title={collectorName}
            >
              {collectorName}
            </span>
            {hasDifferentRegistrar && registrarName ? (
              <span className="text-xs text-muted/70 leading-tight truncate" title={`Registró: ${registrarName}`}>
                Reg: {registrarName}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Transaction Details Pill Row with Copy Button */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted/60 px-2 py-1 text-xs font-semibold text-foreground">
            {getPaymentMethodIcon(payment.metodo_pago)}
            <span>{PAYMENT_METHOD_LABELS[payment.metodo_pago]}</span>
          </div>
          {payment.banco_emisor ? (
            <span className="text-xs font-semibold text-foreground">
              {payment.banco_emisor}
            </span>
          ) : null}
          {payment.numero_transaccion ? (
            <>
              <span className="text-muted/60">·</span>
              <span className="font-mono text-xs font-bold text-foreground">
                Ref: {payment.numero_transaccion}
              </span>
            </>
          ) : null}
        </div>

        {payment.numero_transaccion ? (
          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={(e) => void handleCopyRef(e, payment.numero_transaccion!)}
            className="inline-flex items-center justify-center h-8 w-8 p-0 rounded-lg text-muted hover:text-foreground shrink-0"
            title={copiedRef ? "¡Copiado!" : "Copiar referencia"}
            aria-label={
              copiedRef
                ? "Referencia copiada al portapapeles"
                : `Copiar referencia ${payment.numero_transaccion}`
            }
          >
            {copiedRef ? (
              <Check className="h-3.5 w-3.5 text-success stroke-[2.5]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </Button>
        ) : null}
      </div>

      {/* Actions Row */}
      {(onViewReceipt || (canVerify && onToggleVerified)) && (
        <div className="flex items-center gap-2 pt-0.5">
          {onViewReceipt ? (
            <Button
              variant="secondary"
              size="sm"
              className="flex-1 min-h-11 px-3 text-xs font-semibold gap-1.5 border border-border/80 bg-surface hover:bg-surface-muted"
              onClick={() => onViewReceipt(payment)}
              aria-label={`Ver comprobante de cobro de ${customerName}`}
            >
              <Receipt className="h-3.5 w-3.5 text-primary" aria-hidden />
              <span>Comprobante</span>
            </Button>
          ) : null}

          {canVerify && onToggleVerified ? (
            <Button
              variant={payment.verificado ? "secondary" : "primary"}
              size="sm"
              className={cn(
                "flex-1 min-h-11 px-3.5 text-xs font-bold gap-1.5",
                !payment.verificado && "bg-primary hover:bg-primary/90 text-white shadow-xs",
              )}
              aria-label={
                payment.verificado
                  ? customerName
                    ? `Sin verificar cobro de ${customerName}`
                    : "Sin verificar pago"
                  : customerName
                    ? `Verificar cobro de ${customerName}`
                    : "Verificar pago"
              }
              onClick={() => onToggleVerified(payment)}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              <span>{payment.verificado ? "Sin Verificar" : "Verificar Pago"}</span>
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
});

export const CobroCard = PaymentCard;
