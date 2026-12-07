"use client";

import { MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { formatDate, formatShortDate, formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type {
  CollectionProjection7Days,
  ExpirationProjectionDay,
  ExpirationProjectionZone,
} from "@/lib/domain/kpis";

export interface ExpirationProjectionCardProps {
  proyeccion?: CollectionProjection7Days;
  projection?: CollectionProjection7Days;
}

export type ProyeccionVencimientosCardProps = ExpirationProjectionCardProps;

export function ExpirationProjectionCard({
  proyeccion,
  projection: projectionProp,
}: ExpirationProjectionCardProps) {
  const projection = projectionProp ?? proyeccion!;
  const { formatRef, formatWithEquivalent } = useCurrencyRef();
  const maxDayAmount = Math.max(
    ...(projection.dias ?? []).map((d: ExpirationProjectionDay) => d.montoUsd),
    1,
  );
  const totalEq = formatWithEquivalent(projection.totalUsd);

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="font-semibold text-foreground text-base sm:text-lg">
            Proyección de Cobranza (Próximos 7 Días)
          </h3>
          <InfoHint
            texto="Suma en USD de las facturas con saldo pendiente cuya fecha de vencimiento cae en los próximos 7 días naturales. Ayuda al supervisor a organizar la ruta de visita y cobro según los días con mayor flujo esperado."
            label="Explicación del flujo proyectado a 7 días"
          />
        </div>
        <span className="text-xs font-mono tabular-nums text-muted">
          {formatDate(projection.desde)} al {formatDate(projection.hasta)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="flex flex-col rounded-xl bg-primary-soft/40 p-3">
          <span className="text-xs font-medium text-muted">Total a Vencer (7d)</span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-foreground">
            {totalEq.principal}
          </span>
          <span className="text-xs font-semibold font-mono tabular-nums text-muted">{totalEq.ves}</span>
        </div>
        <div className="flex flex-col rounded-xl bg-surface-muted p-3">
          <span className="text-xs font-medium text-muted">Pedidos por Cobrar</span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-foreground">
            {formatNumber(projection.totalPedidos)}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Vencimientos por Día
        </span>
        <div className="flex gap-2 scroll-fade-x pb-1 md:grid md:grid-cols-7 md:overflow-visible">
          {(projection.dias ?? []).map((d: ExpirationProjectionDay) => {
            const pct = Math.round((d.montoUsd / maxDayAmount) * 100);
            return (
              <div
                key={d.fecha}
                className="flex min-w-[78px] shrink-0 md:min-w-0 flex-col items-center gap-1.5 rounded-xl bg-surface-muted/60 p-2 text-center"
              >
                <span className="text-xs font-bold uppercase text-muted">
                  {d.diaSemana}
                </span>
                <span className="text-xs font-mono tabular-nums text-foreground font-semibold">
                  {formatShortDate(d.fecha).slice(0, 5)}
                </span>
                <div className="h-10 w-full flex items-end justify-center">
                  <div
                    className="w-full max-w-[20px] rounded-t-md bg-primary transition-all"
                    style={{ height: `${Math.max(pct, d.montoUsd > 0 ? 12 : 2)}%` }}
                    title={`${formatRef(d.montoUsd)} (${d.pedidosCount} pedidos)`}
                  />
                </div>
                <span className="text-xs font-medium font-mono tabular-nums whitespace-nowrap text-muted">
                  {d.montoUsd > 0 ? formatRef(d.montoUsd) : "—"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {projection.zonas.length > 0 ? (
        <div className="flex flex-col gap-2 pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Prioridad de Ruta por Zona
          </span>
          <div className="flex flex-col gap-1.5">
            {(projection.zonas ?? []).slice(0, 4).map((z: ExpirationProjectionZone) => (
              <div
                key={z.zonaId}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-muted/40 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-1.5 font-medium text-foreground min-w-0">
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                  <span>{z.zonaNombre}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-muted font-mono tabular-nums">
                    {formatNumber(z.pedidosCount)}{" "}
                    {z.pedidosCount === 1 ? "pedido" : "pedidos"}
                  </span>
                  <span className="font-bold font-mono tabular-nums text-foreground whitespace-nowrap">{formatRef(z.montoUsd)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export const ProyeccionVencimientosCard = ExpirationProjectionCard;
