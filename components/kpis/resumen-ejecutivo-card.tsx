"use client";

import { useState } from "react";
import { Download, Copy, Check, TrendingUp, DollarSign, Users, ShoppingBag, AlertCircle, Percent, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fecha, numero, pct, usd } from "@/lib/format";
import type { Role } from "@/types";

export interface MetricasResumen {
  ventas: number;
  cobranza: number;
  carteraVencida: number;
  unidadesDespachadas: number;
  clientesActivos: number;
  clientesRecurrentes: number;
  tasaRecompra: number;
  efectividadCobranza: number;
}

export interface ResumenEjecutivoCardProps {
  rol: Role;
  etiquetaPeriodo: string;
  rangoFechas?: { inicio: string; fin: string };
  diasEvaluados?: number;
  metricas: MetricasResumen;
  ventaPromotor: { unidades: number; pedidos: number; clientes: number };
  nuevosReactivados: { nuevos: number; reactivados: number };
  mostrarBpp: boolean;
  modoBppLabel: string;
  bppValor: number;
  indiceRecaudacion: number;
  ticketPromedio: number;
  resumenTexto: string;
  onDescargar: () => void;
}

export function ResumenEjecutivoCard({
  rol,
  etiquetaPeriodo,
  rangoFechas,
  diasEvaluados,
  metricas,
  ventaPromotor,
  nuevosReactivados,
  mostrarBpp,
  modoBppLabel,
  bppValor,
  indiceRecaudacion,
  ticketPromedio,
  resumenTexto,
  onDescargar,
}: ResumenEjecutivoCardProps) {
  const [copiado, setCopiado] = useState(false);

  const esPromotor = rol === "promotor";
  const esCobrador = rol === "cobrador";

  async function copiarAlPortapapeles() {
    try {
      await navigator.clipboard.writeText(resumenTexto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Fallback
      setCopiado(false);
    }
  }

  // Tasa de recuperación / efectividad: cobrado / (cobrado + vencido)
  const totalCartera = metricas.cobranza + metricas.carteraVencida;
  const tasaRecuperacion = totalCartera > 0 ? Math.round((metricas.cobranza / totalCartera) * 100) : 100;

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      {/* Encabezado con tarjeta de período evaluado y acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 rounded-xl bg-surface-muted/90 px-3 py-2 border border-border/70 shadow-2xs">
            <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-foreground">{etiquetaPeriodo}</span>
                {diasEvaluados ? (
                  <span className="text-[10px] font-semibold text-primary bg-primary-soft/80 px-1.5 py-0.5 rounded-md">
                    {diasEvaluados} {diasEvaluados === 1 ? "día" : "días"} evaluados
                  </span>
                ) : null}
              </div>
              {rangoFechas ? (
                <span className="text-[11px] text-muted font-medium">
                  {fecha(rangoFechas.inicio)} – {fecha(rangoFechas.fin)}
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
            onClick={copiarAlPortapapeles}
            aria-label="Copiar resumen al portapapeles"
          >
            {copiado ? (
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
          <Button size="sm" variant="secondary" onClick={onDescargar}>
            <Download className="h-4 w-4" aria-hidden />
            <span>Descargar</span>
          </Button>
        </div>
      </div>

      {/* Grid de KPIs Visuales */}
      {esPromotor ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> Unidades
            </span>
            <p className="text-xl font-bold text-foreground">{numero(ventaPromotor.unidades)}</p>
            <span className="text-[11px] text-muted">{numero(ventaPromotor.pedidos)} pedidos</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden /> Clientes atendidos
            </span>
            <p className="text-xl font-bold text-foreground">{numero(ventaPromotor.clientes)}</p>
            <span className="text-[11px] text-muted">en ruta activa</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted">Clientes nuevos</span>
            <p className="text-xl font-bold text-success">+{numero(nuevosReactivados.nuevos)}</p>
            <span className="text-[11px] text-muted">captados en período</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted">Reactivados</span>
            <p className="text-xl font-bold text-primary">+{numero(nuevosReactivados.reactivados)}</p>
            <span className="text-[11px] text-muted">recompraron</span>
          </div>
        </div>
      ) : esCobrador ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5 text-success" aria-hidden /> Cobranza acumulada
            </span>
            <p className="text-xl font-bold text-success">{usd(metricas.cobranza)}</p>
            <span className="text-[11px] text-muted">registrada en el período</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden /> Cartera vencida
            </span>
            <p className={`text-xl font-bold ${metricas.carteraVencida > 0 ? "text-warning" : "text-foreground"}`}>
              {usd(metricas.carteraVencida)}
            </p>
            <span className="text-[11px] text-muted">pendiente en asignación</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 text-primary" aria-hidden /> Efectividad
            </span>
            <p className="text-xl font-bold text-foreground">{pct(tasaRecuperacion)}</p>
            <span className="text-[11px] text-muted">cobrado vs saldo total</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <ShoppingBag className="h-3.5 w-3.5 text-primary" aria-hidden /> Ventas
            </span>
            <p className="text-xl font-bold text-foreground">{usd(metricas.ventas)}</p>
            <span className="text-[11px] text-muted">{numero(metricas.unidadesDespachadas)} unidades</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5 text-success" aria-hidden /> Cobranza
            </span>
            <p className="text-xl font-bold text-success">{usd(metricas.cobranza)}</p>
            <span className="text-[11px] text-muted">{pct(tasaRecuperacion)} efectividad</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden /> Cartera vencida
            </span>
            <p className={`text-xl font-bold ${metricas.carteraVencida > 0 ? "text-warning" : "text-foreground"}`}>
              {usd(metricas.carteraVencida)}
            </p>
            <span className="text-[11px] text-muted">saldo en mora o vencido</span>
          </div>

          <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
            <span className="text-xs text-muted flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-foreground" aria-hidden /> Clientes activos
              </span>
              <span className="text-[10px] font-semibold text-primary">
                +{numero(nuevosReactivados.reactivados)} react.
              </span>
            </span>
            <p className="text-xl font-bold text-foreground">{numero(metricas.clientesActivos)}</p>
            <span className="text-[11px] text-muted truncate">
              +{numero(nuevosReactivados.nuevos)} nuevos · +{numero(nuevosReactivados.reactivados)} reactivados
            </span>
          </div>

          {mostrarBpp && (
            <>
              <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
                <span className="text-xs text-muted flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5 text-success" aria-hidden /> BPP
                </span>
                <p className="text-xl font-bold text-foreground">{usd(bppValor)}</p>
                <span className="text-[11px] text-muted">Cobranza por pedido</span>
              </div>
              <div className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3">
                <span className="text-xs text-muted flex items-center gap-1">
                  <Percent className="h-3.5 w-3.5 text-primary" aria-hidden /> Recaudación
                </span>
                <p className="text-xl font-bold text-foreground">{pct(indiceRecaudacion)}</p>
                <span className="text-[11px] text-muted">Ticket: {usd(ticketPromedio)}</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Narrativa formateada */}
      <div className="rounded-xl border border-border/70 bg-surface/50 p-3.5">
        <p className="text-sm leading-relaxed text-foreground/90">
          {esPromotor ? (
            <>
              <strong>Rendimiento comercial:</strong> Durante {etiquetaPeriodo.toLowerCase()} se despacharon{" "}
              <strong>{numero(ventaPromotor.unidades)}</strong> unidades distribuidas en{" "}
              <strong>{numero(ventaPromotor.pedidos)}</strong> pedidos a{" "}
              <strong>{numero(ventaPromotor.clientes)}</strong> clientes atendidos en ruta. Se captaron{" "}
              <strong>{numero(nuevosReactivados.nuevos)}</strong> clientes nuevos y{" "}
              <strong>{numero(nuevosReactivados.reactivados)}</strong> recompraron tras inactividad.
            </>
          ) : esCobrador ? (
            <>
              <strong>Gestión de cobranzas:</strong> En el período {etiquetaPeriodo.toLowerCase()} se han recaudado{" "}
              <strong>{usd(metricas.cobranza)}</strong> efectivamente. Cartera asignada vencida pendiente:{" "}
              <strong>{usd(metricas.carteraVencida)}</strong>, logrando un índice de recuperación del{" "}
              <strong>{pct(tasaRecuperacion)}</strong>.
            </>
          ) : (
            <>
              <strong>Balance operativo:</strong> Durante {etiquetaPeriodo.toLowerCase()} se entregaron{" "}
              <strong>{usd(metricas.ventas)}</strong> en mercancía ({numero(metricas.unidadesDespachadas)} un.) y se
              recaudaron <strong>{usd(metricas.cobranza)}</strong>. Cartera vencida actual:{" "}
              <strong>{usd(metricas.carteraVencida)}</strong>. Cartera de clientes:{" "}
              <strong>{numero(metricas.clientesActivos)}</strong> activos con una tasa de recompra del{" "}
              <strong>{pct(metricas.tasaRecompra)}</strong> (+{numero(nuevosReactivados.reactivados)} reactivados).
              {mostrarBpp
                ? ` El BPP promedio se ubica en ${usd(
                    bppValor
                  )} por pedido (cobranza efectiva ÷ pedidos), con un ticket promedio de venta de ${usd(
                    ticketPromedio
                  )} (ventas ÷ pedidos) y un índice de recaudación del ${pct(
                    indiceRecaudacion
                  )} (${modoBppLabel.toLowerCase()}).`
                : ""}
            </>
          )}
        </p>
      </div>
    </Card>
  );
}
