"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, ArrowUpRight, ChevronDown, ChevronUp, Clock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { Select } from "@/components/ui/input";
import { formatDate } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { PreventiveAlert } from "@/lib/domain/kpis";

export type ExpirationSortOrder = "urgencia_asc" | "saldo_desc" | "factura_desc";
export type OrdenVencimientos = ExpirationSortOrder;

export interface UpcomingExpirationsCardProps {
  alertas?: PreventiveAlert[];
  alerts?: PreventiveAlert[];
  nombreCliente?: (id: string) => string;
  getCustomerName?: (id: string) => string;
}

export type VencimientosProximosCardProps = UpcomingExpirationsCardProps;
export type AlertasPreventivasCardProps = UpcomingExpirationsCardProps;

const EMPTY_ALERTS: PreventiveAlert[] = [];

export function UpcomingExpirationsCard({
  alertas: alertasProp,
  alerts: alertsProp,
  nombreCliente: nombreClienteProp,
  getCustomerName: getCustomerNameProp,
}: UpcomingExpirationsCardProps) {
  const alerts = alertsProp ?? alertasProp ?? EMPTY_ALERTS;
  const getCustomerName = getCustomerNameProp ?? nombreClienteProp ?? ((id: string) => id);
  const { formatRef } = useCurrencyRef();
  const [isExpanded, setIsExpanded] = useState(false);
  const [sortOrder, setSortOrder] = useState<ExpirationSortOrder>("urgencia_asc");

  const sortedAlerts = useMemo(() => {
    return [...alerts].sort((a, b) => {
      switch (sortOrder) {
        case "urgencia_asc":
          return a.diasRestantes - b.diasRestantes;
        case "saldo_desc":
          return b.saldoPendienteUsd - a.saldoPendienteUsd;
        case "factura_desc":
          return b.montoTotalUsd - a.montoTotalUsd;
        default:
          return 0;
      }
    });
  }, [alerts, sortOrder]);

  if (alerts.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center gap-2 p-6 text-center">
        <ShieldCheck className="h-8 w-8 text-success" aria-hidden />
        <p className="text-sm font-semibold text-foreground">Sin vencimientos próximos</p>
        <p className="text-xs text-muted">
          No hay pedidos a crédito con vencimiento en la ventana de 1 a 4 días.
        </p>
      </Card>
    );
  }

  const visibleItems = isExpanded ? sortedAlerts : sortedAlerts.slice(0, 4);

  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          <h3 className="font-semibold text-foreground text-base sm:text-lg">
            Vencimientos Próximos (1 a 4 días)
          </h3>
          <InfoHint
            texto="Pedidos a crédito con fecha de pago en los próximos 4 días sin haber sido cancelados en su totalidad. Realizar seguimiento previo en ruta reduce drásticamente la caída en mora."
            label="Explicación de vencimientos próximos"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted flex items-center gap-1 shrink-0">
            <ArrowUpDown className="h-3 w-3" aria-hidden />
            Ordenar:
          </span>
          <Select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as ExpirationSortOrder)}
            aria-label="Ordenar vencimientos por"
            className="w-auto min-h-[44px] h-11 text-xs font-semibold"
          >
            <option value="urgencia_asc">Más urgentes (días)</option>
            <option value="saldo_desc">Mayor saldo pendiente</option>
            <option value="factura_desc">Mayor factura total</option>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <span className="tabular-nums">
          Mostrando {visibleItems.length} de {alerts.length} por vencer
        </span>
      </div>

      <ul className="flex flex-col gap-2.5 pr-1">
        {visibleItems.map((alert) => {
          const customerName = getCustomerName(alert.clienteId);
          const isUrgent = alert.diasRestantes <= 1;

          return (
            <li
              key={alert.pedidoId}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-muted/30 p-3 transition-colors hover:bg-surface-muted/60"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground text-sm sm:text-base tracking-[-0.01em] break-words">
                    {customerName}
                  </span>
                  <Badge tone={isUrgent ? "danger" : "warning"} size="sm" className="font-semibold">
                    <Clock className="h-3 w-3 mr-0.5 inline-block" aria-hidden />
                    {alert.diasRestantes === 0
                      ? "Vence hoy"
                      : alert.diasRestantes === 1
                        ? "Vence mañana"
                        : `En ${alert.diasRestantes} días`}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                  <span className="font-medium font-mono tabular-nums text-foreground/80">
                    Fecha límite: {formatDate(alert.fechaVencimiento)}
                  </span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">Factura {formatRef(alert.montoTotalUsd)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 pl-2">
                <div className="flex flex-col text-right">
                  <span className="text-xs font-medium text-muted">Por cobrar</span>
                  <span className="font-bold font-mono tabular-nums text-danger text-sm sm:text-base whitespace-nowrap">
                    {formatRef(alert.saldoPendienteUsd)}
                  </span>
                </div>
                <Link
                  href={`/pedidos/${alert.pedidoId}`}
                  className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-surface border border-border text-foreground transition-colors hover:border-border-strong hover:bg-primary hover:text-primary-foreground active:scale-95"
                  aria-label={`Ver pedido de ${customerName}`}
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      {alerts.length > 4 ? (
        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => setIsExpanded((v) => !v)}
          className="mt-1 min-h-11 text-xs font-semibold gap-1.5"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden />
              Ver menos alertas
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden />
              Ver todas las alertas ({alerts.length - 4} restantes)
            </>
          )}
        </Button>
      ) : null}
    </Card>
  );
}

export const VencimientosProximosCard = UpcomingExpirationsCard;
export const AlertasPreventivasCard = UpcomingExpirationsCard;
export const PreventiveAlertsCard = UpcomingExpirationsCard;
export type PreventiveAlertsCardProps = UpcomingExpirationsCardProps;
