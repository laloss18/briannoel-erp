import { CreditCard, ExternalLink, IdCard, MapPin, Phone, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { isCustomerActive, type CustomerPortfolioSummary } from "@/lib/domain/customers";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { cn } from "@/lib/utils/cn";
import { buildGoogleMapsUrl } from "@/lib/utils/contact";
import { formatNumber } from "@/lib/utils/format";
import { DEBT_STATUS_LABELS, DEBT_STATUS_TONES } from "@/lib/utils/labels";
import type { Customer } from "@/types";
import { CreditScoreStars } from "./credit-score-stars";
import { PhotoThumbnail } from "./photo-thumbnail";

export interface CustomerInfoHeaderProps {
  cliente?: Customer;
  customer?: Customer;
  score: number;
  resumen?: CustomerPortfolioSummary | {
    pedidos: number;
    deudaUsd: number;
    deudaEstado: "pendiente" | "pagando" | "vencido" | "pagado" | null;
    diasUltimoPedido?: number | null;
  };
  summary?: CustomerPortfolioSummary | {
    pedidos: number;
    deudaUsd: number;
    deudaEstado: "pendiente" | "pagando" | "vencido" | "pagado" | null;
    diasUltimoPedido?: number | null;
  };
  verMontos?: boolean;
  showAmounts?: boolean;
}

export function CustomerInfoHeader({
  cliente: clienteProp,
  customer: customerProp,
  score,
  resumen: resumenProp,
  summary: summaryProp,
  verMontos: verMontosProp,
  showAmounts: showAmountsProp,
}: CustomerInfoHeaderProps) {
  const cliente = customerProp ?? clienteProp!;
  const resumen = summaryProp ?? resumenProp ?? {
    pedidos: 0,
    deudaUsd: 0,
    deudaEstado: null,
    diasUltimoPedido: null,
  };
  const isActive = isCustomerActive(cliente, {
    pedidos: resumen.pedidos,
    deudaUsd: resumen.deudaUsd,
    deudaEstado: resumen.deudaEstado,
    diasUltimoPedido: resumen.diasUltimoPedido ?? null,
  });
  const verMontos = showAmountsProp !== undefined ? showAmountsProp : Boolean(verMontosProp);
  const { formatearRef, formatearConEquivalente } = useCurrencyRef();
  const mapHref = buildGoogleMapsUrl(cliente.latitud, cliente.longitud);
  const availableCredit = cliente.limite_credito - (resumen.deudaUsd || 0);
  const usagePercentage =
    cliente.limite_credito > 0 ? ((resumen.deudaUsd || 0) / cliente.limite_credito) * 100 : 0;

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <PhotoThumbnail path={cliente.foto_fachada} className="h-16 w-16" />
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <CreditScoreStars score={score} />
            <Badge tone={isActive ? "success" : "neutral"}>
              {isActive ? "Activo" : "Inactivo"}
            </Badge>
          </div>
          <p className="flex items-start gap-1 text-sm text-muted">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {cliente.direccion}
          </p>
          <a
            href={`tel:${cliente.telefono}`}
            className="inline-flex min-h-[44px] -my-2 items-center gap-1 text-sm font-medium text-primary"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden />
            <span className="font-mono tabular-nums">{cliente.telefono}</span>
          </a>
          <p className="flex items-center gap-1 text-sm text-muted font-mono tabular-nums">
            <IdCard className="h-3.5 w-3.5" aria-hidden />
            {cliente.cedula_tipo}-{cliente.cedula_numero}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col justify-between rounded-2xl border border-primary/20 bg-primary-soft/30 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">Pedidos</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-primary shadow-2xs">
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
          <div className="pt-2">
            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-foreground tracking-tight">
              {formatNumber(resumen.pedidos)}
            </p>
            <p className="text-xs font-medium text-muted">
              {resumen.pedidos === 1 ? "pedido registrado" : "pedidos registrados"}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-surface-muted/60 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Deuda</span>
            {resumen.deudaEstado ? (
              <Badge tone={DEBT_STATUS_TONES[resumen.deudaEstado]} size="sm">
                {DEBT_STATUS_LABELS[resumen.deudaEstado]}
              </Badge>
            ) : (
              <Badge tone="success" size="sm">Al día</Badge>
            )}
          </div>
          <div className="pt-2">
            {resumen.deudaEstado && verMontos && resumen.deudaUsd > 0 ? (
              <>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-danger tracking-tight">
                    {formatearConEquivalente(resumen.deudaUsd).principal}
                  </p>
                  <span className="text-xs sm:text-sm font-semibold font-mono tabular-nums text-muted">
                    {formatearConEquivalente(resumen.deudaUsd).ves}
                  </span>
                </div>
                <p className="text-xs font-medium text-muted">saldo pendiente</p>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-success tracking-tight">
                    {formatearConEquivalente(0).principal}
                  </p>
                  <span className="text-xs sm:text-sm font-semibold font-mono tabular-nums text-muted">
                    {formatearConEquivalente(0).ves}
                  </span>
                </div>
                <p className="text-xs font-medium text-muted">sin deuda pendiente</p>
              </>
            )}
          </div>
        </div>
      </div>

      {verMontos ? (
        <div className="flex flex-col gap-2 pt-0.5">
          <div className="rounded-2xl border border-border/80 bg-surface-muted/50 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-foreground shadow-2xs">
                  <CreditCard className="h-3.5 w-3.5" aria-hidden />
                </span>
                <span className="text-xs sm:text-sm font-bold text-foreground">
                  Límite de crédito
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-foreground tracking-tight">
                  {formatearConEquivalente(cliente.limite_credito).principal}
                </span>
                <span className="text-xs font-medium font-mono tabular-nums text-muted">
                  {formatearConEquivalente(cliente.limite_credito).ves}
                </span>
              </div>
            </div>

            {cliente.limite_credito > 0 ? (
              <div className="flex flex-col gap-1.5 pt-1.5 border-t border-border/50">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Crédito disponible</span>
                  <span
                    className={cn(
                      "font-bold font-mono tabular-nums",
                      availableCredit > 0 ? "text-success" : "text-danger",
                    )}
                  >
                    {formatearRef(Math.max(0, availableCredit))}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-border/80 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      usagePercentage >= 90
                        ? "bg-danger"
                        : usagePercentage >= 70
                          ? "bg-warning"
                          : "bg-primary",
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, usagePercentage))}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          {cliente.saldo_a_favor_usd && cliente.saldo_a_favor_usd > 0 ? (
            <div className="flex items-center justify-between rounded-xl border border-success-border bg-success-soft/70 px-3.5 py-2.5 text-sm">
              <span className="font-semibold text-success flex items-center gap-1.5 text-xs sm:text-sm">
                <span>💳</span> Saldo a favor (Billetera)
              </span>
              <span className="font-bold font-mono tabular-nums text-success text-sm sm:text-base">
                {formatearRef(cliente.saldo_a_favor_usd)}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {mapHref ? (
        <a
          href={mapHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir ubicación de ${cliente.nombre} en Google Maps`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-surface border border-border/80 px-4 py-2.5 text-xs sm:text-sm font-bold text-primary shadow-2xs transition-[background-color,border-color,transform] duration-160 hover:bg-surface-muted active:scale-[0.98]"
        >
          <MapPin className="h-4 w-4 text-warning shrink-0" aria-hidden />
          <span>Abrir en Google Maps</span>
          <ExternalLink className="h-3.5 w-3.5 opacity-70 shrink-0" aria-hidden />
        </a>
      ) : null}
    </Card>
  );
}

export type ClienteInfoHeaderProps = CustomerInfoHeaderProps;
export const ClienteInfoHeader = CustomerInfoHeader;
