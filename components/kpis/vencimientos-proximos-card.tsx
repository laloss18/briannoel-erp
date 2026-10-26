"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, ArrowUpRight, ChevronDown, ChevronUp, Clock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { fechaCorta, usd } from "@/lib/format";
import type { AlertaPreventiva } from "@/lib/kpis";

export type OrdenVencimientos = "urgencia_asc" | "saldo_desc" | "factura_desc";

export interface VencimientosProximosCardProps {
  alertas: AlertaPreventiva[];
  nombreCliente: (id: string) => string;
}

export function VencimientosProximosCard({ alertas, nombreCliente }: VencimientosProximosCardProps) {
  const [expandido, setExpandido] = useState(false);
  const [orden, setOrden] = useState<OrdenVencimientos>("urgencia_asc");

  const alertasOrdenadas = useMemo(() => {
    return [...alertas].sort((a, b) => {
      switch (orden) {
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
  }, [alertas, orden]);

  if (alertas.length === 0) {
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

  const itemsVisibles = expandido ? alertasOrdenadas : alertasOrdenadas.slice(0, 4);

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

        {/* Selector de ordenamiento */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted flex items-center gap-1">
            <ArrowUpDown className="h-3 w-3" aria-hidden />
            Ordenar:
          </span>
          <select
            value={orden}
            onChange={(e) => setOrden(e.target.value as OrdenVencimientos)}
            aria-label="Ordenar vencimientos por"
            className="rounded-lg border border-border bg-surface px-2 py-1 text-xs font-semibold text-foreground cursor-pointer"
          >
            <option value="urgencia_asc">Más urgentes (días)</option>
            <option value="saldo_desc">Mayor saldo pendiente</option>
            <option value="factura_desc">Mayor factura total</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          Mostrando {itemsVisibles.length} de {alertas.length} {alertas.length === 1 ? "por vencer" : "por vencer"}
        </span>
      </div>

      <ul className="flex flex-col gap-2.5 pr-1">
        {itemsVisibles.map((a) => {
          const nombre = nombreCliente(a.clienteId);
          const esUrgente = a.diasRestantes <= 1;

          return (
            <li
              key={a.pedidoId}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-muted/30 p-3 transition-colors hover:bg-surface-muted/60"
            >
              {/* Lado izquierdo: Nombre prominente y metadata en 2 líneas */}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground text-sm sm:text-base tracking-[-0.01em] truncate max-w-[200px] sm:max-w-xs">
                    {nombre}
                  </span>
                  <Badge tone={esUrgente ? "danger" : "warning"} size="sm" className="font-semibold">
                    <Clock className="h-3 w-3 mr-0.5 inline-block" aria-hidden />
                    {a.diasRestantes === 0
                      ? "Vence hoy"
                      : a.diasRestantes === 1
                      ? "Vence mañana"
                      : `Vence en ${a.diasRestantes} días`}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                  <span className="font-medium text-foreground/80">
                    Fecha límite: {fechaCorta(a.fechaVencimiento)}
                  </span>
                  <span>·</span>
                  <span>Factura {usd(a.montoTotalUsd)}</span>
                </div>
              </div>

              {/* Lado derecho: Saldo y navegación directa */}
              <div className="flex items-center gap-2.5 shrink-0 pl-2">
                <div className="flex flex-col text-right">
                  <span className="text-[11px] font-medium text-muted">Por cobrar</span>
                  <span className="font-bold text-danger text-sm sm:text-base">
                    {usd(a.saldoPendienteUsd)}
                  </span>
                </div>
                <Link
                  href={`/pedidos/${a.pedidoId}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface border border-border/80 text-foreground shadow-xs transition-all hover:bg-primary hover:text-white active:scale-95"
                  aria-label={`Ver pedido de ${nombre}`}
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      {alertas.length > 4 ? (
        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => setExpandido((v) => !v)}
          className="mt-1 min-h-[38px] text-xs font-semibold gap-1.5"
        >
          {expandido ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden />
              Ver menos alertas
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden />
              Ver todas las alertas ({alertas.length - 4} restantes)
            </>
          )}
        </Button>
      ) : null}
    </Card>
  );
}

// Re-export compatible alias
export const AlertasPreventivasCard = VencimientosProximosCard;
export type AlertasPreventivasCardProps = VencimientosProximosCardProps;
