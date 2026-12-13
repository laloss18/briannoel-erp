"use client";

import { memo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  CreditCard,
  Edit,
  Gift,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { OrderCardMenu } from "@/components/orders/order-card-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ContactDropdown } from "@/components/ui/contact-dropdown";
import { IdChip } from "@/components/ui/id-chip";
import {
  formatOrderNumber,
  getDeliveryStage,
  isCollectibleOrder,
  isTerminalOrder,
} from "@/lib/domain/orders";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { getPendingBalanceUsd, type Order } from "@/types";

export interface OrderCardActions {
  onAprobar?: (order: Order) => void;
  onApprove?: (order: Order) => void;
  onEntregar?: (order: Order) => void;
  onDeliver?: (order: Order) => void;
  onCobrar?: (order: Order) => void;
  onCollect?: (order: Order) => void;
  onEditar?: (order: Order) => void;
  onEdit?: (order: Order) => void;
  onDevolucion?: (order: Order) => void;
  onReturn?: (order: Order) => void;
  procesando?: boolean;
  processing?: boolean;
}

export interface OrderCardProps extends OrderCardActions {
  pedido?: Order;
  order?: Order;
  clienteNombre?: string;
  customerName?: string;
  clienteTelefono?: string | null;
  customerPhone?: string | null;
  clienteLatitud?: number | null;
  customerLatitude?: number | null;
  clienteLongitud?: number | null;
  customerLongitude?: number | null;
  verMontos?: boolean;
  showAmounts?: boolean;
  menuItems?: CardAction[];
  modoSeleccion?: boolean;
  selectionMode?: boolean;
  seleccionable?: boolean;
  selectable?: boolean;
  seleccionado?: boolean;
  selected?: boolean;
  onToggleSeleccion?: (order: Order) => void;
  onToggleSelect?: (order: Order) => void;
  cobradorNombre?: string | null;
  collectorName?: string | null;
  hideContactSlot?: boolean;
}

export const OrderCard = memo(function OrderCard({
  pedido: pedidoProp,
  order: orderProp,
  clienteNombre: clienteNombreProp,
  customerName: customerNameProp,
  clienteTelefono: clienteTelefonoProp,
  customerPhone: customerPhoneProp,
  clienteLatitud: clienteLatitudProp,
  customerLatitude: customerLatitudeProp,
  clienteLongitud: clienteLongitudProp,
  customerLongitude: customerLongitudeProp,
  verMontos: verMontosProp,
  showAmounts: showAmountsProp,
  onAprobar: onAprobarProp,
  onApprove,
  onEntregar: onEntregarProp,
  onDeliver,
  onCobrar: onCobrarProp,
  onCollect,
  onEditar: onEditarProp,
  onEdit,
  onDevolucion: onDevolucionProp,
  onReturn,
  procesando: procesandoProp = false,
  processing: processingProp = false,
  menuItems = [],
  modoSeleccion: modoSeleccionProp = false,
  selectionMode: selectionModeProp = false,
  seleccionable: seleccionableProp = false,
  selectable: selectableProp = false,
  seleccionado: seleccionadoProp = false,
  selected: selectedProp = false,
  onToggleSeleccion: onToggleSeleccionProp,
  onToggleSelect,
  hideContactSlot = false,
}: OrderCardProps) {
  const pedido = orderProp ?? pedidoProp!;
  const clienteNombre = customerNameProp ?? clienteNombreProp ?? "";
  const clienteTelefono = customerPhoneProp !== undefined ? customerPhoneProp : clienteTelefonoProp;
  const clienteLatitud = customerLatitudeProp !== undefined ? customerLatitudeProp : clienteLatitudProp;
  const clienteLongitud = customerLongitudeProp !== undefined ? customerLongitudeProp : clienteLongitudProp;
  const verMontos = showAmountsProp !== undefined ? showAmountsProp : Boolean(verMontosProp);
  const onAprobar = onApprove ?? onAprobarProp;
  const onEntregar = onDeliver ?? onEntregarProp;
  const onCobrar = onCollect ?? onCobrarProp;
  const onEditar = onEdit ?? onEditarProp;
  const onDevolucion = onReturn ?? onDevolucionProp;
  const procesando = Boolean(processingProp || procesandoProp);
  const modoSeleccion = Boolean(selectionModeProp || modoSeleccionProp);
  const seleccionable = Boolean(selectableProp || seleccionableProp);
  const seleccionado = Boolean(selectedProp || seleccionadoProp);
  const onToggleSeleccion = onToggleSelect ?? onToggleSeleccionProp;

  const balance = getPendingBalanceUsd(pedido);
  const isTerminal = isTerminalOrder(pedido.estado);
  const canShowEditDirect = Boolean(onEditar && !isTerminal);
  const canShowReturnDirect = Boolean(
    onDevolucion && (pedido.estado === "entregado" || pedido.estado === "cerrado"),
  );
  const canApproveAction = Boolean(onAprobar && pedido.estado === "captado");
  const canDeliverAction = Boolean(onEntregar && pedido.estado === "evaluado");
  const canCollect = Boolean(onCobrar && balance > 0 && isCollectibleOrder(pedido.estado));
  const href = `/pedidos/${pedido.id}`;
  const hasPrimaryAction = canApproveAction || canDeliverAction || canCollect;
  const hasActions = !modoSeleccion && Boolean(onAprobar || onEntregar || canCollect);

  const isFullyPaid =
    balance <= 0.009 &&
    (pedido.monto_pagado_usd > 0 || pedido.monto_total_usd === 0 || (pedido.saldo_condonado_usd ?? 0) > 0);
  const stage = getDeliveryStage(pedido.estado);
  const { formatearRef } = useCurrencyRef();
  const router = useRouter();
  const hasContact = !hideContactSlot && Boolean(clienteTelefono || (clienteLatitud && clienteLongitud));

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (modoSeleccion) {
      if (seleccionable && onToggleSeleccion) {
        onToggleSeleccion(pedido);
      }
      return;
    }

    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        "button, a, input, select, textarea, [role='button'], [role='checkbox'], [data-card-menu]",
      )
    ) {
      return;
    }

    router.push(href);
  };

  return (
    <Card
      data-testid="order-card"
      onClick={handleCardClick}
      className={cn(
        "cv-card group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985] rounded-2xl cursor-pointer",
        modoSeleccion && seleccionable && "select-none",
        modoSeleccion && !seleccionable && "opacity-60 cursor-not-allowed",
        seleccionado && "border-primary/70 bg-primary-soft/10 ring-2 ring-primary/40",
      )}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {modoSeleccion && (
              <button
                type="button"
                role="checkbox"
                aria-checked={seleccionado}
                disabled={!seleccionable}
                aria-label={
                  seleccionable
                    ? `Seleccionar pedido de ${clienteNombre}`
                    : `Pedido no seleccionable (solo deudas vencidas)`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (seleccionable) onToggleSeleccion?.(pedido);
                }}
                className={cn(
                  "flex h-11 w-11 shrink-0 -ml-2 -mt-1 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  !seleccionable && "opacity-30 cursor-not-allowed",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150",
                    seleccionado
                      ? "bg-primary border-primary text-primary-foreground scale-105"
                      : "border-border-strong bg-surface hover:border-primary",
                  )}
                >
                  {seleccionado && <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden />}
                </span>
              </button>
            )}

            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                {modoSeleccion ? (
                  <span className="text-sm sm:text-base font-bold text-foreground tracking-[-0.01em] leading-snug">
                    {clienteNombre}
                  </span>
                ) : (
                  <Link
                    href={href}
                    className="text-sm sm:text-base font-bold text-foreground tracking-[-0.01em] leading-snug hover:text-primary transition-colors"
                  >
                    {clienteNombre}
                  </Link>
                )}

                {!modoSeleccion && (
                  <div className="flex items-center gap-0.5 -mr-1 -mt-0.5 shrink-0">
                    {canShowEditDirect && (
                      <button
                        type="button"
                        aria-label={`Editar pedido ${formatOrderNumber(pedido)}`}
                        title="Editar pedido"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditar?.(pedido);
                        }}
                        className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
                      >
                        <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {canShowReturnDirect && (
                      <button
                        type="button"
                        aria-label={`Registrar devolución pedido ${formatOrderNumber(pedido)}`}
                        title="Registrar devolución"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDevolucion?.(pedido);
                        }}
                        className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-primary hover:bg-surface-muted transition-colors cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    <OrderCardMenu
                      order={pedido}
                      menuItems={menuItems}
                      className="h-8 w-8 min-h-0 min-w-0 rounded-lg relative after:absolute after:-inset-1.5 after:content-['']"
                    />
                  </div>
                )}
              </div>

              {/* Row 1: Homogeneous status badges */}
              <div className="flex items-center gap-1.5 text-xs flex-wrap mt-1">
                <IdChip tone="primary" className="font-mono tabular-nums">
                  {formatOrderNumber(pedido)}
                </IdChip>

                <Badge data-testid="order-status-badge" tone={stage.tone}>
                  {stage.label}
                </Badge>

                {pedido.con_premio ? (() => {
                  const isPrizeReady =
                    (pedido.estado === "entregado" || pedido.estado === "cerrado") &&
                    (pedido.deuda_estado === "pagado" || Boolean(pedido.premio_concesion)) &&
                    pedido.descuento_usd <= 0 &&
                    pedido.recargo_mora_usd <= 0;
                  const prizeName = pedido.premio_solicitado_nombre || "Con premio";
                  return (
                    <span
                      data-testid="order-requested-prize-chip"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold",
                        isPrizeReady
                          ? "bg-success-soft border-success-border text-success"
                          : "bg-primary-soft border-primary-border text-primary",
                      )}
                    >
                      <Gift className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {isPrizeReady ? `Elegible · ${prizeName}` : prizeName}
                      </span>
                    </span>
                  );
                })() : null}
              </div>

              {/* Row 2: Dedicated metadata line (Sale type & units) — separated from badges */}
              <p className="mt-1 text-xs font-medium text-muted leading-snug">
                {pedido.tipo_venta === "credito" ? "Crédito" : "Contado"} ·{" "}
                <span className="font-mono tabular-nums text-foreground/85">
                  {formatNumber(pedido.cantidad)} {pedido.cantidad === 1 ? "unidad" : "unidades"}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Clean Financial & Dates Cluster (No icons, no bright traffic-light colors, high operational signal) */}
        <div
          data-testid="order-collector-banner"
          className="grid grid-cols-2 gap-3 sm:flex sm:items-start sm:gap-10 pt-2.5 pb-1 border-t border-border/50 text-xs items-start"
        >
          {/* Left Column: Route Dates (Strict Label over Label, Data over Data alignment) */}
          <div className="grid grid-cols-[auto_1fr] items-baseline gap-x-2 gap-y-1 min-w-0">
            <span className="text-muted font-medium text-xs">Entrega:</span>
            <span className="font-semibold text-foreground font-mono tabular-nums text-xs whitespace-nowrap">
              {pedido.fecha_entrega ? formatDate(pedido.fecha_entrega) : "Sin entregar"}
            </span>

            <span className="text-muted font-medium text-xs">Vence:</span>
            <span
              className={cn(
                "font-semibold font-mono tabular-nums text-xs whitespace-nowrap",
                pedido.deuda_estado === "vencido"
                  ? "text-danger font-bold"
                  : isFullyPaid
                  ? "text-success"
                  : "text-foreground",
              )}
            >
              {pedido.fecha_vencimiento
                ? formatDate(pedido.fecha_vencimiento)
                : pedido.deuda_estado === "vencido"
                ? "Vencido"
                : isFullyPaid
                ? "Al día"
                : "Por definir"}
            </span>
          </div>

          {/* Right Column: Route Financials (Strict Label over Label, Data over Data alignment) */}
          <div className="min-w-0 flex justify-end sm:justify-start">
            {verMontos ? (
              <div className="grid grid-cols-[auto_auto] items-baseline gap-x-2 gap-y-1 text-right">
                <span className="text-muted font-medium text-xs text-right">Total:</span>
                <span className="font-semibold text-foreground font-mono tabular-nums text-xs text-right">
                  {formatearRef(pedido.monto_total_usd)}
                </span>

                <span className="text-muted font-medium text-xs text-right">Saldo:</span>
                <div className="flex items-baseline justify-end gap-1">
                  <span
                    className={cn(
                      "font-mono tabular-nums text-xs text-right",
                      isFullyPaid
                        ? "text-success font-bold"
                        : pedido.deuda_estado === "vencido"
                        ? "text-danger font-bold"
                        : pedido.deuda_estado === "pagando"
                        ? "text-warning font-bold"
                        : "text-foreground font-bold",
                    )}
                  >
                    {formatearRef(balance > 0.009 ? balance : 0)}
                  </span>
                  {isFullyPaid && (
                    <span
                      data-testid="order-paid-banner"
                      className="sr-only"
                    >
                      Pagado
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-[auto_auto] items-baseline gap-x-2 gap-y-1 text-right">
                <span className="text-muted font-medium text-xs text-right">Estado:</span>
                <span
                  className={cn(
                    "font-bold capitalize text-xs text-right",
                    pedido.deuda_estado === "vencido"
                      ? "text-danger"
                      : isFullyPaid
                      ? "text-success"
                      : "text-foreground",
                  )}
                >
                  {pedido.deuda_estado}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Critical Exception Banner: Write-offs only */}
        {pedido.saldo_condonado_usd && pedido.saldo_condonado_usd > 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-surface-muted/80 px-3 py-1.5 text-xs font-semibold text-muted">
            <span>
              Cerrado con condonación (
              <span className="font-mono tabular-nums">
                {formatearRef(pedido.saldo_condonado_usd)}
              </span>
              )
            </span>
          </div>
        ) : null}
      </div>

      {/* Bottom Actions Row: 1/3 Contact Dropdown + 2/3 Primary Action (or full-width Primary Action when hideContactSlot) */}
      {!modoSeleccion && (hideContactSlot ? hasPrimaryAction : hasActions || hasContact) ? (
        <div data-testid="order-actions" className="pt-2 border-t border-border/50">
          {hideContactSlot ? (
            <div className="flex items-stretch w-full">
              {canApproveAction ? (
                <Button
                  variant="success"
                  size="sm"
                  fullWidth
                  className="relative h-10 min-h-0 rounded-xl text-xs font-semibold gap-1.5 w-full shadow-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                  disabled={procesando}
                  onClick={() => onAprobar?.(pedido)}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                  <span>Aprobar</span>
                </Button>
              ) : canDeliverAction ? (
                <Button
                  size="sm"
                  fullWidth
                  className="relative h-10 min-h-0 rounded-xl text-xs font-semibold gap-1.5 w-full shadow-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                  disabled={procesando}
                  onClick={() => onEntregar?.(pedido)}
                >
                  <PackageCheck className="h-4 w-4" aria-hidden />
                  <span>Entregar</span>
                </Button>
              ) : canCollect ? (
                <Button
                  size="sm"
                  fullWidth
                  className="relative h-10 min-h-0 rounded-xl text-xs font-semibold gap-1.5 w-full shadow-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                  disabled={procesando}
                  onClick={() => onCobrar?.(pedido)}
                >
                  <CreditCard className="h-4 w-4" aria-hidden />
                  <span className="truncate">Cobrar {verMontos ? formatearRef(balance) : ""}</span>
                </Button>
              ) : null}
            </div>
          ) : hasActions ? (
            <div className="grid grid-cols-3 gap-2 items-stretch w-full">
              {/* Left 1/3: Contact Dropdown Cluster */}
              <div className="col-span-1 min-w-0">
                {hasContact ? (
                  <ContactDropdown
                    nombre={clienteNombre}
                    telefono={clienteTelefono}
                    latitud={clienteLatitud}
                    longitud={clienteLongitud}
                  />
                ) : (
                  <div className="h-10 flex items-center justify-center rounded-xl border border-dashed border-border/60 text-muted/60 text-xs select-none">
                    Sin contacto
                  </div>
                )}
              </div>

              {/* Right 2/3: Primary Action Button */}
              <div className="col-span-2 min-w-0 flex items-stretch">
                {onAprobar && pedido.estado === "captado" ? (
                  <Button
                    variant="success"
                    size="sm"
                    fullWidth
                    className="relative h-10 min-h-0 rounded-xl text-xs font-semibold gap-1.5 w-full shadow-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                    disabled={procesando}
                    onClick={() => onAprobar(pedido)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                    <span>Aprobar</span>
                  </Button>
                ) : onEntregar && pedido.estado === "evaluado" ? (
                  <Button
                    size="sm"
                    fullWidth
                    className="relative h-10 min-h-0 rounded-xl text-xs font-semibold gap-1.5 w-full shadow-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                    disabled={procesando}
                    onClick={() => onEntregar(pedido)}
                  >
                    <PackageCheck className="h-4 w-4" aria-hidden />
                    <span>Entregar</span>
                  </Button>
                ) : canCollect ? (
                  <Button
                    size="sm"
                    fullWidth
                    className="relative h-10 min-h-0 rounded-xl text-xs font-semibold gap-1.5 w-full shadow-none after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                    disabled={procesando}
                    onClick={() => onCobrar?.(pedido)}
                  >
                    <CreditCard className="h-4 w-4" aria-hidden />
                    <span className="truncate">Cobrar {verMontos ? formatearRef(balance) : ""}</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : hasContact ? (
            <ContactDropdown
              nombre={clienteNombre}
              telefono={clienteTelefono}
              latitud={clienteLatitud}
              longitud={clienteLongitud}
              fullWidth
            />
          ) : null}
        </div>
      ) : null}
    </Card>
  );
});

export type PedidoCardActions = OrderCardActions;
export type PedidoCardProps = OrderCardProps;
export const PedidoCard = OrderCard;
