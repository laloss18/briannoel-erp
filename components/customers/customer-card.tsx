"use client";

import { memo } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ContactActions } from "@/components/ui/contact-actions";
import { calculateCreditScore } from "@/lib/domain/credit-score";
import { summarizeCustomer, type CustomerPortfolioSummary } from "@/lib/domain/customers";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatNumber } from "@/lib/utils/format";
import { DEBT_STATUS_LABELS, DEBT_STATUS_TONES } from "@/lib/utils/labels";
import type { Customer, Order, Zone } from "@/types";
import { CreditScoreStars } from "./credit-score-stars";
import { PhotoThumbnail } from "./photo-thumbnail";

export interface CustomerCardProps {
  cliente?: Customer;
  customer?: Customer;
  pedidos?: Order[];
  orders?: Order[];
  resumen?: CustomerPortfolioSummary;
  summary?: CustomerPortfolioSummary;
  score?: number;
  zona?: Zone | null;
  zone?: Zone | null;
  verMontos?: boolean;
  showAmounts?: boolean;
  menuItems?: CardAction[];
}

export const CustomerCard = memo(function CustomerCard({
  cliente: clienteProp,
  customer: customerProp,
  pedidos: pedidosProp,
  orders: ordersProp,
  resumen: resumenProp,
  summary: summaryProp,
  score: scoreProp,
  zona: zonaProp,
  zone: zoneProp,
  verMontos: verMontosProp,
  showAmounts: showAmountsProp,
  menuItems = [],
}: CustomerCardProps) {
  const cliente = customerProp ?? clienteProp!;
  const pedidos = ordersProp ?? pedidosProp ?? [];
  const activeSummary = summaryProp ?? resumenProp;
  const zona = zoneProp !== undefined ? zoneProp : zonaProp;
  const verMontos = showAmountsProp !== undefined ? showAmountsProp : Boolean(verMontosProp);

  const { formatearRef } = useCurrencyRef();
  const summary = activeSummary ?? summarizeCustomer(cliente.id, pedidos);
  const score = scoreProp ?? calculateCreditScore(cliente.id, pedidos);
  const isNewCustomer = summary.pedidos === 0;

  const hasNoRecentOrders =
    cliente.activo &&
    !isNewCustomer &&
    summary.diasUltimoPedido !== null &&
    summary.diasUltimoPedido > 15;

  return (
    <Card
      data-testid="customer-card"
      className="cv-card group flex flex-col justify-between gap-3 p-3.5 sm:p-4 transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/clientes/${cliente.id}`}
            className="flex min-w-0 flex-1 items-start gap-3"
          >
            <PhotoThumbnail
              path={cliente.foto_fachada}
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-xl border border-border/70 shadow-2xs mt-0.5 object-cover"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-base sm:text-lg font-bold text-foreground tracking-[-0.01em] group-hover:text-primary transition-colors">
                  {cliente.nombre}
                </span>
                {!cliente.activo ? (
                  <Badge tone="neutral" size="sm" className="shrink-0 text-xs">
                    Inactivo
                  </Badge>
                ) : hasNoRecentOrders ? (
                  <Badge tone="warning" size="sm" className="shrink-0 text-xs">
                    Sin compras
                  </Badge>
                ) : null}
                {cliente.saldo_a_favor_usd && cliente.saldo_a_favor_usd > 0 ? (
                  <Badge tone="success" size="sm" className="shrink-0 text-xs">
                    <span className="hidden xs:inline">A favor </span>
                    {formatearRef(cliente.saldo_a_favor_usd)}
                  </Badge>
                ) : null}
              </div>

              <p className="flex items-center gap-1.5 truncate text-xs text-muted font-medium">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden />
                <span className="truncate">
                  {zona ? (
                    <strong className="text-foreground/90 font-semibold">{zona.nombre} · </strong>
                  ) : (
                    ""
                  )}
                  {cliente.direccion}
                </span>
              </p>
            </div>
          </Link>

          {menuItems.length > 0 ? (
            <CardMenu items={menuItems} className="-mr-1 -mt-1 shrink-0" />
          ) : null}
        </div>

        <Link
          href={`/clientes/${cliente.id}`}
          className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <CreditScoreStars score={score} size="sm" />
            <span className="text-muted/50 hidden xs:inline">·</span>
            <span className="text-muted text-xs font-semibold truncate">
              {isNewCustomer
                ? "Sin pedidos"
                : `${formatNumber(summary.pedidos)} ${summary.pedidos === 1 ? "pedido" : "pedidos"}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            {summary.deudaEstado ? (
              <Badge tone={DEBT_STATUS_TONES[summary.deudaEstado]} size="sm" className="shrink-0 py-0.5 px-2">
                {DEBT_STATUS_LABELS[summary.deudaEstado]}
              </Badge>
            ) : null}
            {verMontos && summary.deudaUsd > 0 ? (
              <span className="font-extrabold text-danger text-xs sm:text-sm pl-0.5 sm:pl-1 whitespace-nowrap">
                {formatearRef(summary.deudaUsd)}
              </span>
            ) : null}
          </div>
        </Link>

        <ContactActions
          nombre={cliente.nombre}
          telefono={cliente.telefono}
          latitud={cliente.latitud}
          longitud={cliente.longitud}
          className="pt-1"
        />
      </div>
    </Card>
  );
});

export type ClienteCardProps = CustomerCardProps;
export const ClienteCard = CustomerCard;
