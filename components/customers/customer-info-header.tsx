import { ExternalLink, IdCard, MapPin, Phone, Wallet } from "lucide-react";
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
  resumen?:
    | CustomerPortfolioSummary
    | {
        pedidos: number;
        deudaUsd: number;
        deudaEstado: "pendiente" | "pagando" | "vencido" | "pagado" | null;
        diasUltimoPedido?: number | null;
      };
  summary?:
    | CustomerPortfolioSummary
    | {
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

  const debtFormatted =
    resumen.deudaEstado && resumen.deudaUsd > 0
      ? formatearConEquivalente(resumen.deudaUsd)
      : formatearConEquivalente(0);

  return (
    <Card className="flex flex-col gap-3.5 p-4">
      {/* Identity & contact summary */}
      <div className="flex items-start gap-3">
        <PhotoThumbnail path={cliente.foto_fachada} className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="flex flex-1 min-w-0 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <CreditScoreStars score={score} />
            <Badge tone={isActive ? "success" : "neutral"} size="sm">
              {isActive ? "Activo" : "Inactivo"}
            </Badge>
          </div>
          <p className="flex items-start gap-1.5 text-xs sm:text-sm text-muted leading-snug">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted/80" aria-hidden />
            <span className="min-w-0">{cliente.direccion}</span>
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted font-mono tabular-nums">
            <span className="inline-flex items-center gap-1">
              <IdCard className="h-3.5 w-3.5 shrink-0 text-muted/80" aria-hidden />
              {cliente.cedula_tipo}-{cliente.cedula_numero}
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 shrink-0 text-muted/80" aria-hidden />
              {cliente.telefono}
            </span>
          </div>
        </div>
      </div>

      {/* Unified light editorial metrics strip (no nested heavy cards) */}
      <div className="rounded-2xl border border-border/50 bg-surface-muted/45 overflow-hidden">
        <div className="grid grid-cols-2 divide-x divide-border/50">
          <div className="flex flex-col gap-0.5 px-3.5 py-3 min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Pedidos
            </span>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-foreground tracking-tight leading-tight">
              {formatNumber(resumen.pedidos)}
            </p>
          </div>

          <div className="flex flex-col gap-0.5 px-3.5 py-3 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Deuda
              </span>
              {resumen.deudaEstado ? (
                <Badge tone={DEBT_STATUS_TONES[resumen.deudaEstado]} size="sm">
                  {DEBT_STATUS_LABELS[resumen.deudaEstado]}
                </Badge>
              ) : (
                <Badge tone="success" size="sm">
                  Al día
                </Badge>
              )}
            </div>

            {verMontos ? (
              <div className="flex flex-col min-w-0">
                <p
                  className={cn(
                    "text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight leading-tight truncate",
                    resumen.deudaUsd > 0 ? "text-danger" : "text-success",
                  )}
                >
                  {debtFormatted.principal}
                </p>
                {debtFormatted.ves ? (
                  <span className="text-xs font-medium font-mono tabular-nums text-muted truncate">
                    {debtFormatted.ves}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="text-xs font-medium text-muted pt-1">
                {resumen.deudaEstado ? DEBT_STATUS_LABELS[resumen.deudaEstado] : "Sin deuda activa"}
              </p>
            )}
          </div>
        </div>

        {/* Integrated credit limit & usage bar (management/collector roles only) */}
        {verMontos ? (
          <div className="border-t border-border/50 px-3.5 py-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-muted">Límite de crédito</span>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="font-bold text-foreground">
                  {formatearRef(cliente.limite_credito)}
                </span>
                {cliente.limite_credito > 0 ? (
                  <span
                    className={cn(
                      "font-semibold",
                      availableCredit > 0 ? "text-success" : "text-danger",
                    )}
                  >
                    · Disp. {formatearRef(Math.max(0, availableCredit))}
                  </span>
                ) : null}
              </div>
            </div>

            {cliente.limite_credito > 0 ? (
              <div className="h-1.5 w-full rounded-full bg-border/70 overflow-hidden">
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
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Wallet credit balance (clean Wallet icon, no emoji) */}
      {verMontos && cliente.saldo_a_favor_usd && cliente.saldo_a_favor_usd > 0 ? (
        <div className="flex items-center justify-between rounded-xl border border-success-border bg-success-soft/60 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-success">
            <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Saldo a favor
          </span>
          <span className="font-bold font-mono tabular-nums text-success text-sm">
            {formatearRef(cliente.saldo_a_favor_usd)}
          </span>
        </div>
      ) : null}

      {/* Compact quick actions row (Call + Google Maps) */}
      <div className="flex items-center gap-2">
        <a
          href={`tel:${cliente.telefono}`}
          aria-label={`Llamar a ${cliente.nombre}`}
          className="relative flex flex-1 h-10 items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted/70 active:scale-[0.98] transition-all after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
        >
          <Phone className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
          <span>Llamar</span>
        </a>

        {mapHref ? (
          <a
            href={mapHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir ubicación de ${cliente.nombre} en Google Maps`}
            className="relative flex flex-1 h-10 items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted/70 active:scale-[0.98] transition-all after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
          >
            <MapPin className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden />
            <span>Mapa</span>
            <ExternalLink className="h-3 w-3 text-muted shrink-0" aria-hidden />
          </a>
        ) : null}
      </div>
    </Card>
  );
}

export type ClienteInfoHeaderProps = CustomerInfoHeaderProps;
export const ClienteInfoHeader = CustomerInfoHeader;
