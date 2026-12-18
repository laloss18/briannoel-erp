"use client";

import { memo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Package } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ContactActions } from "@/components/ui/contact-actions";
import { calculateCreditScore } from "@/lib/domain/credit-score";
import {
  isCustomerActive,
  summarizeCustomer,
  type CustomerPortfolioSummary,
} from "@/lib/domain/customers";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { formatNumber } from "@/lib/utils/format";
import type { Customer, Order, Zone } from "@/types";
import { CreditScoreRing } from "./credit-score-ring";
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
  const router = useRouter();
  const summary = activeSummary ?? summarizeCustomer(cliente.id, pedidos);
  const score = scoreProp ?? calculateCreditScore(cliente.id, pedidos);
  const isNewCustomer = summary.pedidos === 0;
  const isActive = isCustomerActive(cliente, summary);

  const hasWalletBalance = Boolean(cliente.saldo_a_favor_usd && cliente.saldo_a_favor_usd > 0);
  const hasActiveDebt =
    summary.deudaEstado === "vencido" ||
    summary.deudaEstado === "pagando" ||
    summary.deudaEstado === "pendiente";
  const zoneName = zona?.nombre?.trim() ?? "";
  const addressText = (cliente.direccion ?? "").trim();
  const showZonePrefix =
    Boolean(zoneName) &&
    !addressText.toLowerCase().includes(zoneName.toLowerCase());

  const detailHref = `/clientes/${cliente.id}`;

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input, select, textarea, [role='menu'], [role='menuitem']")) {
      return;
    }
    router.push(detailHref);
  };

  return (
    <Card
      data-testid="customer-card"
      onClick={handleCardClick}
      className="cv-card group flex flex-col justify-between gap-2.5 p-3.5 sm:p-4 cursor-pointer transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <Link
            href={detailHref}
            className="flex min-w-0 flex-1 items-start gap-3"
          >
            <PhotoThumbnail
              path={cliente.foto_fachada || cliente.foto_cliente || cliente.foto_identidad || null}
              alt={`Foto de ${cliente.nombre}`}
              className="h-12 w-12 sm:h-13 sm:w-13 shrink-0 rounded-xl border border-border/60 mt-0.5"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                <span className="text-sm sm:text-base font-bold text-foreground tracking-[-0.01em] group-hover:text-primary transition-colors break-words">
                  {cliente.nombre}
                </span>
                {!isActive ? (
                  <Badge tone="neutral" size="sm" className="shrink-0 text-xs">
                    Inactivo
                  </Badge>
                ) : null}
              </div>

              <p className="flex items-start gap-1.5 text-xs text-muted font-medium leading-snug break-words">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle mt-0.5" aria-hidden />
                <span>
                  {showZonePrefix && zona ? (
                    <strong className="text-foreground/90 font-semibold">{zona.nombre} · </strong>
                  ) : null}
                  {cliente.direccion}
                </span>
              </p>
            </div>
          </Link>

          {menuItems.length > 0 ? (
            <CardMenu
              items={menuItems}
              className="-mr-1 -mt-0.5 relative h-8 w-8 min-h-0 min-w-0 rounded-lg shrink-0 after:absolute after:-inset-1.5 after:content-['']"
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CreditScoreRing
              score={score}
              ordersCount={summary.pedidos}
              daysSinceLastOrder={summary.diasUltimoPedido}
            />
            <Badge
              tone={isNewCustomer ? "neutral" : "primary"}
              size="sm"
              className="gap-1 py-0.5 px-2 text-xs font-semibold whitespace-nowrap"
            >
              <Package className="h-3 w-3 shrink-0" aria-hidden="true" />
              {isNewCustomer ? (
                <span>Sin pedidos</span>
              ) : (
                <span>
                  <span className="font-mono font-bold tabular-nums">
                    {formatNumber(summary.pedidos)}
                  </span>{" "}
                  {summary.pedidos === 1 ? "pedido" : "pedidos"}
                </span>
              )}
            </Badge>
          </div>

          {hasWalletBalance || hasActiveDebt ? (
            <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto">
              {hasWalletBalance ? (
                <Badge
                  tone="success"
                  size="sm"
                  className="shrink-0 py-0.5 px-2 text-xs font-semibold whitespace-nowrap gap-1"
                >
                  <span>Billetera</span>
                  {verMontos ? (
                    <span className="font-mono font-bold tabular-nums">
                      {formatearRef(cliente.saldo_a_favor_usd!)}
                    </span>
                  ) : null}
                </Badge>
              ) : null}
              {hasActiveDebt ? (
                <Badge
                  tone={summary.deudaEstado === "vencido" ? "danger" : "warning"}
                  size="sm"
                  className="shrink-0 py-0.5 px-2 text-xs font-semibold whitespace-nowrap gap-1"
                >
                  <span>
                    {!verMontos && summary.deudaEstado === "vencido"
                      ? "Con deuda vencida"
                      : "Deuda"}
                  </span>
                  {verMontos && summary.deudaUsd > 0 ? (
                    <span className="font-mono font-bold tabular-nums">
                      {formatearRef(summary.deudaUsd)}
                    </span>
                  ) : null}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>

        <ContactActions
          nombre={cliente.nombre}
          telefono={cliente.telefono}
          latitud={cliente.latitud}
          longitud={cliente.longitud}
          className="pt-0.5"
        />
      </div>
    </Card>
  );
});

export type ClienteCardProps = CustomerCardProps;
export const ClienteCard = CustomerCard;
