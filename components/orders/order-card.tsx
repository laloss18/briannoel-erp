"use client";

import { memo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Package,
  PackageCheck,
  User,
} from "lucide-react";
import { CardActions, type CardAction } from "@/components/ui/action-menu";
import { OrderCardMenu } from "@/components/orders/order-card-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ContactActions } from "@/components/ui/contact-actions";
import { IdChip } from "@/components/ui/id-chip";
import {
  formatShortId,
  getDaysOverdue,
  getDeliveryStage,
  isCollectibleOrder,
} from "@/lib/domain/orders";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatDateTime, formatNumber } from "@/lib/utils/format";
import { SALE_TYPE_TONES } from "@/lib/utils/labels";
import { getPendingBalanceUsd, type Order } from "@/types";

export interface OrderCardActions {
  onAprobar?: (order: Order) => void;
  onApprove?: (order: Order) => void;
  onEntregar?: (order: Order) => void;
  onDeliver?: (order: Order) => void;
  onCobrar?: (order: Order) => void;
  onCollect?: (order: Order) => void;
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
}

function getInitials(name: string): string {
  if (!name || name === "—" || name === "Sin asignar") return "--";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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
  cobradorNombre: cobradorNombreProp,
  collectorName: collectorNameProp,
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
  const procesando = Boolean(processingProp || procesandoProp);
  const modoSeleccion = Boolean(selectionModeProp || modoSeleccionProp);
  const seleccionable = Boolean(selectableProp || seleccionableProp);
  const seleccionado = Boolean(selectedProp || seleccionadoProp);
  const onToggleSeleccion = onToggleSelect ?? onToggleSeleccionProp;
  const cobradorNombre = collectorNameProp !== undefined ? collectorNameProp : cobradorNombreProp;

  const balance = getPendingBalanceUsd(pedido);
  const canCollect = Boolean(onCobrar && balance > 0 && isCollectibleOrder(pedido.estado));
  const href = `/pedidos/${pedido.id}`;
  const hasActions = !modoSeleccion && Boolean(onAprobar || onEntregar || canCollect);

  const isFullyPaid =
    balance <= 0.009 &&
    (pedido.monto_pagado_usd > 0 || pedido.monto_total_usd === 0 || (pedido.saldo_condonado_usd ?? 0) > 0);
  const stage = getDeliveryStage(pedido.estado);
  const { formatearRef } = useCurrencyRef();
  const router = useRouter();
  const overdueDays = getDaysOverdue(pedido);
  const referenceDate = pedido.fecha_entrega || pedido.fecha_pedido;
  const hasCollector = Boolean(
    cobradorNombre &&
      cobradorNombre !== "Sin asignar" &&
      cobradorNombre !== "—" &&
      !/^[0-9a-f-]{36}$/i.test(cobradorNombre),
  );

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
        seleccionado && "border-primary/70 bg-primary-soft/10 ring-2 ring-primary/40 shadow-sm",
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
                      ? "bg-primary border-primary text-white scale-105"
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
                  <span className="text-base sm:text-lg font-bold text-foreground tracking-tight leading-snug">
                    {clienteNombre}
                  </span>
                ) : (
                  <Link
                    href={href}
                    className="text-base sm:text-lg font-bold text-foreground tracking-tight leading-snug hover:text-primary transition-colors"
                  >
                    {clienteNombre}
                  </Link>
                )}

                {!modoSeleccion && (
                  <OrderCardMenu
                    order={pedido}
                    menuItems={menuItems}
                    className="-mr-1 -mt-1 shrink-0"
                  />
                )}
              </div>

              {/* All chips in a single unified fluid row, directly under customer name */}
              <div className="flex items-center gap-1.5 text-xs flex-wrap mt-1">
                <IdChip tone="primary">
                  {formatShortId(pedido.id)}
                </IdChip>

                <Badge data-testid="order-status-badge" tone={stage.tone}>
                  {stage.label}
                </Badge>

                <Badge tone={SALE_TYPE_TONES[pedido.tipo_venta]}>
                  {pedido.tipo_venta === "credito" ? "Crédito" : "Contado"}
                </Badge>

                <span className="font-medium text-muted text-xs">
                  {formatDateTime(referenceDate)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {!modoSeleccion && (
          <ContactActions
            nombre={clienteNombre}
            telefono={clienteTelefono}
            latitud={clienteLatitud}
            longitud={clienteLongitud}
          />
        )}

        {/* Financial Area: Enfoque #1 - Minimalismo Puro & Fluidez Tipográfica (Zero Box-Nesting) */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-border/50 text-xs">
          {/* Row 1: Collector & Due Date on the LEFT, Box count vertical on the RIGHT */}
          <div className="flex items-center justify-between gap-2.5">
            {/* Columna Izquierda: Dividida en 2 filas con 3 columnas alineadas (Icono + Etiqueta + Dato) */}
            <div
              data-testid="order-collector-banner"
              className="grid grid-cols-[auto_auto_1fr] items-center gap-x-2 gap-y-1 text-xs min-w-0 flex-1"
            >
              {/* Fila 1: Fecha de vencimiento o Estado */}
              {pedido.fecha_vencimiento && balance > 0.009 ? (
                <>
                  <div className="flex h-4 w-4 shrink-0 items-center justify-center text-muted">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </div>
                  <span className="text-muted font-medium text-xs whitespace-nowrap">Vence:</span>
                  <div className="text-left">
                    <span
                      className={cn(
                        "text-xs font-bold font-mono",
                        pedido.deuda_estado === "vencido"
                          ? "text-danger"
                          : "text-amber-800 dark:text-amber-300",
                      )}
                    >
                      {formatDate(pedido.fecha_vencimiento)}
                    </span>
                  </div>
                </>
              ) : isFullyPaid ? (
                <>
                  <div className="flex h-4 w-4 shrink-0 items-center justify-center text-success">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </div>
                  <span className="text-muted font-medium text-xs whitespace-nowrap">Estado:</span>
                  <div className="text-left">
                    <span className="text-xs font-bold text-success">Al día</span>
                  </div>
                </>
              ) : null}

              {/* Fila 2: Cobrador */}
              <div
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded text-xs font-black",
                  hasCollector
                    ? "bg-primary/10 text-primary"
                    : "bg-surface-muted text-muted/60 border border-border/60",
                )}
              >
                {hasCollector ? (
                  getInitials(cobradorNombre!)
                ) : (
                  <User className="h-2.5 w-2.5 text-muted/60" aria-hidden="true" />
                )}
              </div>
              <span className="text-muted font-medium text-xs whitespace-nowrap">Cobrador:</span>
              <div className="text-left min-w-0">
                <span
                  className={cn(
                    "text-xs truncate block",
                    hasCollector ? "font-bold text-foreground" : "font-normal text-muted italic",
                  )}
                  title={hasCollector ? cobradorNombre! : "Sin asignar"}
                >
                  {hasCollector ? cobradorNombre : "Sin asignar"}
                </span>
              </div>
            </div>

            {/* Columna Derecha: Cantidad de unidades del pedido (cajas) estructurado verticalmente para ahorrar ancho horizontal */}
            <div className="flex flex-col items-center justify-center rounded-xl bg-primary-soft/40 dark:bg-primary-soft/20 px-2.5 py-1.5 shrink-0 text-center min-w-[58px]">
              <Package className="h-4 w-4 text-primary shrink-0 mb-0.5" aria-hidden="true" />
              <span className="text-xs font-bold text-foreground font-mono leading-tight whitespace-nowrap">
                {formatNumber(pedido.cantidad)} {pedido.cantidad === 1 ? "caja" : "cajas"}
              </span>
            </div>
          </div>

          {/* Row 2: Enfoque #2 - Resumen Financiero Segmentado con Micro-Barra de Amortización */}
          {verMontos ? (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-border/30 text-xs">
              {/* 3 Columnas Lineales con Separadores Delicados */}
              <div className="grid grid-cols-3 divide-x divide-border/30 text-center items-center py-0.5">
                {/* Columna 1: Total */}
                <div className="flex flex-col items-start min-w-0 pr-2 text-left">
                  <span className="text-xs uppercase font-medium text-muted tracking-wider">
                    Total
                  </span>
                  <span className="font-bold text-foreground text-sm sm:text-base font-mono mt-0.5">
                    {formatearRef(pedido.monto_total_usd)}
                  </span>
                </div>

                {/* Columna 2: Pagado con porcentaje */}
                <div className="flex flex-col items-center min-w-0 px-2 text-center">
                  <div className="flex items-center gap-1">
                    <span className="text-xs uppercase font-medium text-muted tracking-wider">
                      Pagado
                    </span>
                    {pedido.monto_total_usd > 0 && pedido.monto_pagado_usd > 0 && (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {Math.round((pedido.monto_pagado_usd / pedido.monto_total_usd) * 100)}%
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "font-bold text-sm sm:text-base font-mono mt-0.5",
                      pedido.monto_pagado_usd > 0
                        ? "text-emerald-600 dark:text-emerald-400 font-extrabold"
                        : "text-muted/70",
                    )}
                  >
                    {formatearRef(pedido.monto_pagado_usd || 0)}
                  </span>
                </div>

                {/* Columna 3: Saldo por cobrar */}
                <div className="flex flex-col items-end min-w-0 pl-2 text-right">
                  <span
                    className={cn(
                      "text-xs uppercase font-bold tracking-wider",
                      balance <= 0.009
                        ? "text-emerald-600 dark:text-emerald-400"
                        : pedido.deuda_estado === "vencido"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-amber-800 dark:text-amber-400",
                    )}
                  >
                    Saldo
                  </span>
                  <span
                    className={cn(
                      "font-black text-sm sm:text-base font-mono tracking-tight mt-0.5",
                      balance <= 0.009
                        ? "text-emerald-600 dark:text-emerald-400"
                        : pedido.deuda_estado === "vencido"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-amber-700 dark:text-amber-300",
                    )}
                  >
                    {formatearRef(balance > 0.009 ? balance : 0)}
                  </span>
                </div>
              </div>

              {/* Micro-Barra de Amortización: Visualiza la proporción de cobro de un vistazo */}
              <div className="h-1.5 w-full bg-border/40 dark:bg-border/60 rounded-full overflow-hidden flex mt-0.5">
                <div
                  className={cn(
                    "h-full transition-all duration-300 rounded-full",
                    balance <= 0.009
                      ? "bg-emerald-500 w-full"
                      : pedido.monto_pagado_usd > 0
                        ? "bg-emerald-500"
                        : "bg-transparent",
                  )}
                  style={{
                    width:
                      balance <= 0.009
                        ? "100%"
                        : pedido.monto_total_usd > 0
                          ? `${Math.min(100, Math.max(0, (pedido.monto_pagado_usd / pedido.monto_total_usd) * 100))}%`
                          : "0%",
                  }}
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Critical Status Banners Only (Paid / Overdue / Write-off) */}
        {pedido.saldo_condonado_usd && pedido.saldo_condonado_usd > 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-surface-muted/80 px-3 py-2 text-xs font-semibold text-muted">
            <span>Cerrado con condonación ({formatearRef(pedido.saldo_condonado_usd)})</span>
          </div>
        ) : isFullyPaid ? (
          <div
            data-testid="order-paid-banner"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-400"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <span>Pagado</span>
          </div>
        ) : pedido.deuda_estado === "vencido" ? (
          <div className="flex items-center justify-between rounded-xl border border-danger/30 bg-danger-soft/70 px-3 py-2 text-xs font-bold text-danger">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              <span>
                Vencido hace {overdueDays} {overdueDays === 1 ? "día" : "días"}
              </span>
            </div>
            {pedido.fecha_vencimiento ? (
              <span className="font-mono text-xs opacity-80">
                (Venció {formatDate(pedido.fecha_vencimiento)})
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {hasActions ? (
        <CardActions data-testid="order-actions" className="pt-2 border-t border-border/50 sm:flex-row gap-2">
          {onAprobar && pedido.estado === "captado" ? (
            <Button
              variant="success"
              size="md"
              fullWidth
              className="min-h-12 text-xs font-bold gap-2 sm:flex-1"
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
              className="min-h-12 text-xs font-bold gap-2 sm:flex-1"
              disabled={procesando}
              onClick={() => onEntregar(pedido)}
            >
              <PackageCheck className="h-4 w-4" aria-hidden />
              Marcar como entregado
            </Button>
          ) : null}
          {canCollect ? (
            <Button
              size="md"
              fullWidth
              className="min-h-12 text-xs font-bold gap-2 sm:flex-1"
              disabled={procesando}
              onClick={() => onCobrar?.(pedido)}
            >
              <CreditCard className="h-4 w-4" aria-hidden />
              Cobrar {verMontos ? formatearRef(balance) : ""}
            </Button>
          ) : null}
        </CardActions>
      ) : null}
    </Card>
  );
});

export type PedidoCardActions = OrderCardActions;
export type PedidoCardProps = OrderCardProps;
export const PedidoCard = OrderCard;
