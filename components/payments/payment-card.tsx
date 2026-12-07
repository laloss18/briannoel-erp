"use client";

import { memo, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import Link from "next/link";
import {
  Banknote,
  Building2,
  Check,
  Info,
  Receipt,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, formatNumber, formatUsd, formatVes } from "@/lib/utils/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import { formatShortId } from "@/lib/domain/orders";
import { getCollectedByUserId } from "@/lib/domain/payments";
import { showToast } from "@/components/ui/toast";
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
  orderLabel?: string;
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
  onLongPress?: (payment: Payment) => void;
  onAlternarVerificado?: (cobro: Payment) => void;
  onToggleVerified?: (payment: Payment) => void;
  onVerComprobante?: (cobro: Payment) => void;
  onViewReceipt?: (payment: Payment) => void;
}

export type CobroCardProps = PaymentCardProps;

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
  getProfileName,
  context = "module",
  orderTasaBcv,
  orderLabel,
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
  onLongPress,
  onAlternarVerificado,
  onToggleVerified: onToggleVerifiedProp,
  onVerComprobante,
  onViewReceipt: onViewReceiptProp,
}: PaymentCardProps) {
  const [copiedRef, setCopiedRef] = useState(false);
  const [showRefTooltip, setShowRefTooltip] = useState(false);
  const [showFinancialTooltip, setShowFinancialTooltip] = useState(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  useEffect(() => clearLongPress, []);
  const payment = paymentProp ?? cobro!;
  const customerName = customerNameProp ?? clienteNombre ?? "";
  const resolveProfileName = getProfileName ?? nombrePerfil;
  const collectorName = resolveProfileName
    ? resolveProfileName(getCollectedByUserId(payment))
    : "—";

  const canVerify = canVerifyProp || Boolean(puedeVerificar);
  const selectionMode = selectionModeProp || Boolean(modoSeleccion);
  const isSelected = selectedProp || Boolean(seleccionado);
  const onToggleSelection = onToggleSelect ?? onToggleSelectionProp ?? onToggleSeleccion;
  const onToggleVerified = onToggleVerifiedProp ?? onAlternarVerificado;
  const onViewReceipt = onViewReceiptProp ?? onVerComprobante;

  if (!payment) return null;

  const receiptText = payment.numero_recibo || `REC-${formatShortId(payment.id)}`;

  const isVes = payment.moneda === "VES";
  const historicalRate =
    payment.tasa_aplicada > 0
      ? payment.tasa_aplicada
      : orderTasaBcv && orderTasaBcv > 0
        ? orderTasaBcv
        : 0;
  const vesAmount = isVes
    ? payment.monto > 0
      ? payment.monto
      : historicalRate > 0
        ? payment.monto_usd * historicalRate
        : 0
    : historicalRate > 0
      ? payment.monto_usd * historicalRate
      : 0;

  const handleTapReference = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!payment.numero_transaccion) return;
    try {
      await navigator.clipboard.writeText(payment.numero_transaccion);
      setCopiedRef(true);
      showToast("Referencia copiada al portapapeles");
    } catch {
      showToast("Referencia copiada al portapapeles");
    }
    setShowRefTooltip((prev) => !prev);
    setShowFinancialTooltip(false);
    setTimeout(() => setCopiedRef(false), 2500);
  };

  const hasBottomActions = Boolean(onViewReceipt || (canVerify && onToggleVerified));

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!onLongPress || selectionMode) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;

    clearLongPress();
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTriggeredRef.current = false;

    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      pointerStartRef.current = null;
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(15);
      }
      onLongPress(payment);
    }, 450);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current) return;
    if (
      Math.hypot(
        e.clientX - pointerStartRef.current.x,
        e.clientY - pointerStartRef.current.y,
      ) > 10
    ) {
      clearLongPress();
    }
  };

  const handleCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (selectionMode && onToggleSelection) {
      onToggleSelection(payment);
    }
  };

  return (
    <Card
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
      onPointerLeave={clearLongPress}
      onContextMenu={(e) => {
        if (onLongPress && !selectionMode && !(e.target as HTMLElement).closest("button, a")) {
          e.preventDefault();
        }
      }}
      onClick={handleCardClick}
      className={cn(
        "cv-card group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985] rounded-2xl",
        onLongPress && !selectionMode && "touch-pan-y select-none",
        selectionMode && "cursor-pointer select-none",
        isSelected && "border-primary/70 bg-primary-soft/10 ring-2 ring-primary/40 shadow-card",
      )}
    >
      {/* Header: ID de cobro destacado con estado y pastilla secundaria de pedido/cliente */}
      {context === "order_detail" ? (
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base sm:text-lg font-bold font-mono tracking-tight text-foreground">
              {receiptText}
            </span>
            {payment.verificado ? (
              <Badge tone="success">Verificado</Badge>
            ) : (
              <Badge tone="warning">Sin verificar</Badge>
            )}
            {payment.editado_en ? <Badge tone="warning">Editado</Badge> : null}
          </div>
          {menuItems.length > 0 && !selectionMode ? (
            <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              {selectionMode && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  aria-label={customerName ? `Seleccionar cobro de ${customerName}` : `Seleccionar cobro ${receiptText}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelection?.(payment);
                  }}
                  className="flex h-11 w-11 shrink-0 -ml-2 -mt-1 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150",
                      isSelected
                        ? "bg-primary border-primary text-primary-foreground scale-105"
                        : "border-border-strong bg-surface hover:border-primary",
                    )}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden />}
                  </span>
                </button>
              )}

              <div className="flex flex-col min-w-0 flex-1 gap-1">
                {/* ID de Cobro + Badge Verificado */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-base sm:text-lg font-bold font-mono tracking-tight text-foreground">
                    {receiptText}
                  </span>

                  {payment.verificado ? (
                    <Badge tone="success">Verificado</Badge>
                  ) : (
                    <Badge tone="warning">Sin verificar</Badge>
                  )}
                  {payment.editado_en ? <Badge tone="warning">Editado</Badge> : null}
                </div>

                {/* Visibilidad directa de Cliente y Pedido sin requerir abrir el popover */}
                {(customerName || payment.pedido_id) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    {customerName ? (
                      <span className="font-semibold text-foreground/90">
                        {customerName}
                      </span>
                    ) : null}
                    {payment.pedido_id ? (
                      <Link
                        href={`/pedidos/${payment.pedido_id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono tabular-nums font-semibold text-primary hover:underline"
                      >
                        {orderLabel ?? `#${formatShortId(payment.pedido_id)}`}
                      </Link>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {menuItems.length > 0 && !selectionMode ? (
              <CardMenu items={menuItems} className="-mr-1 shrink-0" />
            ) : null}
          </div>
        </div>
      )}

      {/* Clean 3-Row Operational & Financial Grid */}
      <div className="flex flex-col gap-1.5 pt-2.5 pb-1 border-t border-border/50 text-xs">
        {/* Fila 1: Fecha (izq) + Monto con desglose (der) */}
        <div className="flex items-baseline justify-between gap-2.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-muted font-medium text-xs shrink-0">Fecha:</span>
            <span className="font-semibold text-foreground font-mono tabular-nums text-xs whitespace-nowrap">
              {formatDate(payment.fecha_cobro)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 justify-end whitespace-nowrap shrink-0 text-right">
            <span className="text-muted font-medium text-xs">Monto:</span>
            <div className="relative inline-flex items-center gap-1">
              <span
                className={cn(
                  "font-mono tabular-nums text-sm sm:text-base font-bold text-right whitespace-nowrap",
                  payment.verificado ? "text-success" : "text-foreground",
                )}
              >
                {formatUsd(payment.monto_usd)}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowFinancialTooltip((prev) => !prev);
                  setShowRefTooltip(false);
                }}
                className="min-h-[44px] min-w-[44px] -m-2.5 p-2.5 flex items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer active:scale-95"
                aria-expanded={showFinancialTooltip}
                aria-label="Ver desglose financiero del cobro"
                title="Ver desglose financiero"
              >
                <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </button>

              {showFinancialTooltip && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1.5 z-40 w-64 p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150 text-left"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-border/50 font-bold">
                    <span>Desglose Financiero</span>
                    <button
                      type="button"
                      onClick={() => setShowFinancialTooltip(false)}
                      className="min-h-[44px] min-w-[44px] -m-2.5 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                      aria-label="Cerrar desglose"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Monto USD:</span>
                      <span className="font-mono tabular-nums font-bold">{formatUsd(payment.monto_usd)}</span>
                    </div>
                    {historicalRate > 0 && vesAmount > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Equivalente Bs:</span>
                        <span className="font-mono tabular-nums font-bold">{formatVes(vesAmount)}</span>
                      </div>
                    ) : null}
                    {historicalRate > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Tasa aplicada:</span>
                        <span className="font-mono tabular-nums font-bold">{formatNumber(historicalRate)} Bs/$</span>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/30">
                      <span className="text-muted">Moneda registro:</span>
                      <span className="font-semibold uppercase">{payment.moneda}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Fila 2: Método (izq) + Ref alineada debajo de Monto (der) */}
        <div className="flex items-baseline justify-between gap-2.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-muted font-medium text-xs shrink-0">Método:</span>
            <span className="font-semibold text-foreground text-xs inline-flex items-center gap-1.5 min-w-0">
              {getPaymentMethodIcon(payment.metodo_pago)}
              <span className="whitespace-nowrap">{PAYMENT_METHOD_LABELS[payment.metodo_pago]}</span>
            </span>
          </div>

          {payment.numero_transaccion || payment.banco_emisor ? (
            <div className="relative flex items-baseline gap-1.5 justify-end shrink-0 text-right">
              <span className="text-muted font-medium text-xs">Ref:</span>
              {payment.numero_transaccion ? (
                <>
                  <button
                    type="button"
                    onClick={handleTapReference}
                    className={cn(
                      "inline-flex items-center justify-end gap-1 min-h-[44px] min-w-[44px] -my-2.5 -mr-2 px-2 py-2 rounded-lg text-foreground font-mono tabular-nums font-bold text-xs whitespace-nowrap transition-all cursor-pointer active:scale-95 text-right border border-transparent hover:border-border hover:bg-surface-muted",
                      copiedRef && "text-success bg-success-soft",
                    )}
                    title="Toca para copiar referencia y ver detalles"
                    aria-label={`Referencia ${payment.numero_transaccion}. Toca para copiar`}
                  >
                    <span className="underline decoration-dotted underline-offset-2 decoration-border-strong hover:decoration-primary">
                      {payment.numero_transaccion}
                    </span>
                  </button>

                  {showRefTooltip && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-full mt-1.5 z-40 w-56 p-2.5 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150 text-left"
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
                        <div className="flex items-center gap-1 text-success font-bold text-xs">
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                          <span>¡Copiado!</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowRefTooltip(false)}
                          className="min-h-[44px] min-w-[44px] -m-2.5 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                          aria-label="Cerrar detalles de referencia"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex flex-col gap-1 pt-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted">Banco:</span>
                          <span className="font-semibold text-right">{payment.banco_emisor || "Sin banco"}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted">Referencia:</span>
                          <span className="font-mono tabular-nums font-bold">{payment.numero_transaccion}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <span className="font-semibold text-foreground text-xs whitespace-nowrap">
                  {payment.banco_emisor}
                </span>
              )}
            </div>
          ) : null}
        </div>

        {/* Fila 3: Cobrador (izq) */}
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-muted font-medium text-xs shrink-0">Cobrador:</span>
          <span className="font-semibold text-foreground text-xs">
            {collectorName}
          </span>
        </div>
      </div>

      {/* Actions Row: Icon-only receipt button when verify is present; full width when alone */}
      {hasBottomActions && (
        <div className="flex items-center gap-2 pt-1.5">
          {onViewReceipt && (
            canVerify && onToggleVerified ? (
              <Button
                variant="secondary"
                size="sm"
                className="h-11 w-11 shrink-0 p-0 flex items-center justify-center rounded-xl border border-border/80 bg-surface hover:bg-surface-muted text-primary"
                onClick={() => onViewReceipt(payment)}
                aria-label={`Ver comprobante de cobro de ${customerName}`}
                title="Ver comprobante"
              >
                <Receipt className="h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                className="w-full min-h-[44px] h-11 px-3 text-xs font-semibold gap-1.5 border border-border/80 bg-surface hover:bg-surface-muted"
                onClick={() => onViewReceipt(payment)}
                aria-label={`Ver comprobante de cobro de ${customerName}`}
              >
                <Receipt className="h-4 w-4 text-primary shrink-0" aria-hidden />
                <span>Ver Comprobante</span>
              </Button>
            )
          )}

          {canVerify && onToggleVerified && (
            <Button
              variant={payment.verificado ? "secondary" : "primary"}
              size="sm"
              className={cn(
                "flex-1 min-h-[44px] h-11 px-3 text-xs font-bold gap-1.5",
                !payment.verificado && "bg-primary hover:bg-primary/90 text-primary-foreground",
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
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
              <span>
                {payment.verificado ? "Sin Verificar" : "Verificar Pago"}
              </span>
            </Button>
          )}
        </div>
      )}
    </Card>
  );
});

export const CobroCard = PaymentCard;
