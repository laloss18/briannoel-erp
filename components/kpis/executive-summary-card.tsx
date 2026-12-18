"use client";

import { useState } from "react";
import { Download, Copy, Check, Calendar, Share2 } from "lucide-react";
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

  function shareOnWhatsApp() {
    if (!summaryText) return;
    const url = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const totalPortfolio = metrics.cobranza + metrics.carteraVencida;
  const recoveryRate =
    totalPortfolio > 0 ? Math.round((metrics.cobranza / totalPortfolio) * 100) : 100;

  return (
    <Card className="flex flex-col gap-3 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-surface-muted/80 px-2.5 py-1.5">
            <Calendar className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
            <span className="text-xs font-semibold text-foreground">{periodLabel}</span>
            {evaluatedDays ? (
              <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-xs font-semibold font-mono tabular-nums text-primary">
                {evaluatedDays} {evaluatedDays === 1 ? "día" : "días"}
              </span>
            ) : null}
          </div>
          {dateRange ? (
            <span className="text-xs font-mono tabular-nums text-muted">
              {formatDate(dateRange.inicio)} – {formatDate(dateRange.fin)}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={copyToClipboard}
            aria-label="Copiar resumen al portapapeles"
            className="min-h-[36px] h-9 px-3 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" aria-hidden />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden />
                <span>Copiar</span>
              </>
            )}
          </Button>
          {summaryText ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={shareOnWhatsApp}
              aria-label="Compartir resumen por WhatsApp"
              className="min-h-[36px] h-9 px-3 text-xs"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">WhatsApp</span>
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            onClick={onDownload}
            aria-label="Descargar resumen"
            className="min-h-[36px] h-9 px-3 text-xs"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden sm:inline">Descargar</span>
          </Button>
        </div>
      </div>

      <p className="text-xs sm:text-sm leading-relaxed text-foreground/85 border-t border-border/60 pt-2.5">
        {isPromoter ? (
          <>
            <strong className="font-semibold text-foreground">Resumen de ruta:</strong> En{" "}
            {periodLabel.toLowerCase()} despachaste{" "}
            <strong className="font-mono tabular-nums">{formatNumber(promoterSales.unidades)}</strong>{" "}
            unidades en{" "}
            <strong className="font-mono tabular-nums">{formatNumber(promoterSales.pedidos)}</strong>{" "}
            pedidos a{" "}
            <strong className="font-mono tabular-nums">{formatNumber(promoterSales.clientes)}</strong>{" "}
            clientes (+{formatNumber(newAndReactivated.nuevos)} nuevos · +
            {formatNumber(newAndReactivated.reactivados)} reactivados).
          </>
        ) : isCollector ? (
          <>
            <strong className="font-semibold text-foreground">Resumen de cobros:</strong> En{" "}
            {periodLabel.toLowerCase()} cobraste{" "}
            <strong className="font-mono tabular-nums text-success">
              {formatRef(metrics.cobranza)}
            </strong>{" "}
            con{" "}
            <strong className="font-mono tabular-nums text-warning">
              {formatRef(metrics.carteraVencida)}
            </strong>{" "}
            vencidos por gestionar ({formatPercentage(recoveryRate)} de recuperación).
          </>
        ) : (
          <>
            <strong className="font-semibold text-foreground">Balance del período:</strong> Se
            entregaron{" "}
            <strong className="font-mono tabular-nums">{formatRef(metrics.ventas)}</strong> (
            {formatNumber(metrics.unidadesDespachadas)} un.) y se cobraron{" "}
            <strong className="font-mono tabular-nums text-success">
              {formatRef(metrics.cobranza)}
            </strong>
            . Saldo vencido:{" "}
            <strong className="font-mono tabular-nums text-warning">
              {formatRef(metrics.carteraVencida)}
            </strong>{" "}
            · {formatNumber(metrics.clientesActivos)} clientes activos (
            {formatPercentage(metrics.tasaRecompra)} recompra).
            {showBpp
              ? ` Cobro promedio de ${formatRef(bppValue)} por pedido (ticket ${formatRef(
                  averageTicket,
                )}, ${formatPercentage(collectionIndex)} recaudado, ${bppModeLabel.toLowerCase()}).`
              : ""}
          </>
        )}
      </p>
    </Card>
  );
}

export const ResumenEjecutivoCard = ExecutiveSummaryCard;
