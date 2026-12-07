"use client";

import { useState } from "react";
import {
  Download,
  Copy,
  Check,
  TrendingUp,
  DollarSign,
  Users,
  ShoppingBag,
  AlertCircle,
  Percent,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, formatNumber, formatPercentage } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { Role } from "@/types";

export interface ExecutiveSummaryMetrics {
  ventas: number;
  cobranza: number;
  carteraVencida: number;
  unidadesDespachadas: number;
  clientesActivos: number;
  clientesRecurrentes: number;
  tasaRecompra: number;
  efectividadCobranza: number;
}

export type MetricasResumen = ExecutiveSummaryMetrics;

export interface ExecutiveSummaryCardProps {
  rol?: Role;
  role?: Role;
  etiquetaPeriodo?: string;
  periodLabel?: string;
  rangoFechas?: { inicio: string; fin: string };
  dateRange?: { inicio: string; fin: string };
  diasEvaluados?: number;
  evaluatedDays?: number;
  metricas?: ExecutiveSummaryMetrics;
  metrics?: ExecutiveSummaryMetrics;
  ventaPromotor?: { unidades: number; pedidos: number; clientes: number };
  promoterSales?: { unidades: number; pedidos: number; clientes: number };
  nuevosReactivados?: { nuevos: number; reactivados: number };
  newAndReactivated?: { nuevos: number; reactivados: number };
  mostrarBpp?: boolean;
  showBpp?: boolean;
  modoBppLabel?: string;
  bppModeLabel?: string;
  bppValor?: number;
  bppValue?: number;
  indiceRecaudacion?: number;
  collectionIndex?: number;
  ticketPromedio?: number;
  averageTicket?: number;
  resumenTexto?: string;
  summaryText?: string;
  onDescargar?: () => void;
  onDownload?: () => void;
}

export type ResumenEjecutivoCardProps = ExecutiveSummaryCardProps;

export function ExecutiveSummaryCard(props: ExecutiveSummaryCardProps) {
  const role = props.role ?? props.rol ?? "promotor";
  const periodLabel = props.periodLabel ?? props.etiquetaPeriodo ?? "";
  const dateRange = props.dateRange ?? props.rangoFechas;
  const evaluatedDays = props.evaluatedDays ?? props.diasEvaluados ?? 0;
  const metrics = props.metrics ?? props.metricas ?? {
    ventas: 0,
    cobranza: 0,
    carteraVencida: 0,
    unidadesDespachadas: 0,
    clientesActivos: 0,
    clientesRecurrentes: 0,
    tasaRecompra: 0,
    efectividadCobranza: 0,
  };
  const promoterSales = props.promoterSales ?? props.ventaPromotor ?? { unidades: 0, pedidos: 0, clientes: 0 };
  const newAndReactivated = props.newAndReactivated ?? props.nuevosReactivados ?? { nuevos: 0, reactivados: 0 };
  const showBpp = props.showBpp ?? props.mostrarBpp ?? false;
  const bppModeLabel = props.bppModeLabel ?? props.modoBppLabel ?? "";
  const bppValue = props.bppValue ?? props.bppValor ?? 0;
  const collectionIndex = props.collectionIndex ?? props.indiceRecaudacion ?? 0;
  const averageTicket = props.averageTicket ?? props.ticketPromedio ?? 0;
  const summaryText = props.summaryText ?? props.resumenTexto ?? "";
  const onDownload = props.onDownload ?? props.onDescargar ?? (() => {});
  const [copied, setCopied] = useState(false);
  const { formatRef } = useCurrencyRef();

  const isPromoter = role === "promotor";
  const isCollector = role === "cobrador";

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const totalPortfolio = metrics.cobranza + metrics.carteraVencida;
  const recoveryRate =
    totalPortfolio > 0 ? Math.round((metrics.cobranza / totalPortfolio) * 100) : 100;

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 rounded-xl bg-surface-muted/90 px-3 py-2 border border-border/70 shadow-2xs">
            <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-foreground">{periodLabel}</span>
                {evaluatedDays ? (
                  <span className="text-xs font-semibold font-mono tabular-nums text-primary bg-primary-soft/80 px-1.5 py-0.5 rounded-md">
                    {evaluatedDays} {evaluatedDays === 1 ? "día" : "días"} evaluados
                  </span>
                ) : null}
              </div>
              {dateRange ? (
                <span className="text-xs text-muted font-medium font-mono tabular-nums">
                  {formatDate(dateRange.inicio)} – {formatDate(dateRange.fin)}
                </span>
              ) : null}
            </div>
          </div>
          <span className="hidden md:inline-block text-xs text-muted">
            Resumen sintetizado para toma de decisiones y reportes
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={copyToClipboard}
            aria-label="Copiar resumen al portapapeles"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-success" aria-hidden />
                <span>¡Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden />
                <span>Copiar</span>
              </>
            )}
          </Button>
          <Button size="sm" variant="secondary" onClick={onDownload}>
            <Download className="h-4 w-4" aria-hidden />
            <span>Descargar</span>
          </Button>
        </div>
      </div>

      {isPromoter ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> Unidades
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-foreground">
              {formatNumber(promoterSales.unidades)}
            </p>
            <span className="text-xs font-mono tabular-nums text-muted">
              {formatNumber(promoterSales.pedidos)} pedidos
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden /> Clientes atendidos
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-foreground">
              {formatNumber(promoterSales.clientes)}
            </p>
            <span className="text-xs text-muted">en ruta activa</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted">Clientes nuevos</span>
            <p className="text-xl font-bold font-mono tabular-nums text-success">
              +{formatNumber(newAndReactivated.nuevos)}
            </p>
            <span className="text-xs text-muted">captados en período</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted">Reactivados</span>
            <p className="text-xl font-bold font-mono tabular-nums text-primary">
              +{formatNumber(newAndReactivated.reactivados)}
            </p>
            <span className="text-xs text-muted">recompraron</span>
          </div>
        </div>
      ) : isCollector ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5 text-success" aria-hidden /> Cobranza acumulada
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-success">{formatRef(metrics.cobranza)}</p>
            <span className="text-xs text-muted">registrada en el período</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden /> Cartera vencida
            </span>
            <p
              className={`text-xl font-bold font-mono tabular-nums ${metrics.carteraVencida > 0 ? "text-warning" : "text-foreground"}`}
            >
              {formatRef(metrics.carteraVencida)}
            </p>
            <span className="text-xs text-muted">pendiente en asignación</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 text-primary" aria-hidden /> Efectividad
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-foreground">{formatPercentage(recoveryRate)}</p>
            <span className="text-xs text-muted">cobrado vs saldo total</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <ShoppingBag className="h-3.5 w-3.5 text-primary" aria-hidden /> Ventas
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-foreground">{formatRef(metrics.ventas)}</p>
            <span className="text-xs font-mono tabular-nums text-muted">
              {formatNumber(metrics.unidadesDespachadas)} unidades
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5 text-success" aria-hidden /> Cobranza
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-success">{formatRef(metrics.cobranza)}</p>
            <span className="text-xs font-mono tabular-nums text-muted">
              {formatPercentage(recoveryRate)} efectividad
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden /> Cartera vencida
            </span>
            <p
              className={`text-xl font-bold font-mono tabular-nums ${metrics.carteraVencida > 0 ? "text-warning" : "text-foreground"}`}
            >
              {formatRef(metrics.carteraVencida)}
            </p>
            <span className="text-xs text-muted">saldo en mora o vencido</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex flex-wrap items-center justify-between gap-1">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-foreground" aria-hidden /> Clientes activos
              </span>
              <span className="text-xs font-semibold font-mono tabular-nums text-primary">
                +{formatNumber(newAndReactivated.reactivados)} react.
              </span>
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-foreground">
              {formatNumber(metrics.clientesActivos)}
            </p>
            <span className="text-xs font-mono tabular-nums text-muted leading-snug">
              +{formatNumber(newAndReactivated.nuevos)} nuevos · +
              {formatNumber(newAndReactivated.reactivados)} reactivados
            </span>
          </div>

          {showBpp && (
            <>
              <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
                <span className="text-xs text-muted flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5 text-success" aria-hidden /> BPP
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-foreground">{formatRef(bppValue)}</p>
                <span className="text-xs text-muted">Cobranza por pedido</span>
              </div>
              <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
                <span className="text-xs text-muted flex items-center gap-1">
                  <Percent className="h-3.5 w-3.5 text-primary" aria-hidden /> Recaudación
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-foreground">
                  {formatPercentage(collectionIndex)}
                </p>
                <span className="text-xs font-mono tabular-nums text-muted">
                  Ticket: {formatRef(averageTicket)}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border/70 bg-surface/50 p-3.5">
        <p className="text-sm leading-relaxed text-foreground/90">
          {isPromoter ? (
            <>
              <strong>Rendimiento comercial:</strong> Durante {periodLabel.toLowerCase()} se despacharon{" "}
              <strong>{formatNumber(promoterSales.unidades)}</strong> unidades distribuidas en{" "}
              <strong>{formatNumber(promoterSales.pedidos)}</strong> pedidos a{" "}
              <strong>{formatNumber(promoterSales.clientes)}</strong> clientes atendidos en ruta. Se captaron{" "}
              <strong>{formatNumber(newAndReactivated.nuevos)}</strong> clientes nuevos y{" "}
              <strong>{formatNumber(newAndReactivated.reactivados)}</strong> recompraron tras inactividad.
            </>
          ) : isCollector ? (
            <>
              <strong>Gestión de cobranzas:</strong> En el período {periodLabel.toLowerCase()} se han recaudado{" "}
              <strong>{formatRef(metrics.cobranza)}</strong> efectivamente. Cartera asignada vencida pendiente:{" "}
              <strong>{formatRef(metrics.carteraVencida)}</strong>, logrando un índice de recuperación del{" "}
              <strong>{formatPercentage(recoveryRate)}</strong>.
            </>
          ) : (
            <>
              <strong>Balance operativo:</strong> Durante {periodLabel.toLowerCase()} se entregaron{" "}
              <strong>{formatRef(metrics.ventas)}</strong> en mercancía (
              {formatNumber(metrics.unidadesDespachadas)} un.) y se recaudaron{" "}
              <strong>{formatRef(metrics.cobranza)}</strong>. Cartera vencida actual:{" "}
              <strong>{formatRef(metrics.carteraVencida)}</strong>. Cartera de clientes:{" "}
              <strong>{formatNumber(metrics.clientesActivos)}</strong> activos con una tasa de recompra del{" "}
              <strong>{formatPercentage(metrics.tasaRecompra)}</strong> (+
              {formatNumber(newAndReactivated.reactivados)} reactivados).
              {showBpp
                ? ` El BPP promedio se ubica en ${formatRef(
                    bppValue,
                  )} por pedido (cobranza efectiva ÷ pedidos), con un ticket promedio de venta de ${formatRef(
                    averageTicket,
                  )} (ventas ÷ pedidos) y un índice de recaudación del ${formatPercentage(
                    collectionIndex,
                  )} (${bppModeLabel.toLowerCase()}).`
                : ""}
            </>
          )}
        </p>
      </div>
    </Card>
  );
}

export const ResumenEjecutivoCard = ExecutiveSummaryCard;
