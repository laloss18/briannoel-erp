"use client";

import { MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { fechaCorta, numero, usd } from "@/lib/format";
import type { ProyeccionCobranza7Dias } from "@/lib/kpis";

export interface ProyeccionVencimientosCardProps {
  proyeccion: ProyeccionCobranza7Dias;
}

export function ProyeccionVencimientosCard({ proyeccion }: ProyeccionVencimientosCardProps) {
  const maxMontoDia = Math.max(...proyeccion.dias.map((d) => d.montoUsd), 1);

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
        <span className="text-xs text-muted">
          {fechaCorta(proyeccion.desde)} al {fechaCorta(proyeccion.hasta)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="flex flex-col rounded-xl bg-primary-soft/40 p-3">
          <span className="text-xs font-medium text-muted">Total a Vencer (7d)</span>
          <span className="text-xl sm:text-2xl font-bold text-foreground">
            {usd(proyeccion.totalUsd)}
          </span>
        </div>
        <div className="flex flex-col rounded-xl bg-surface-muted p-3">
          <span className="text-xs font-medium text-muted">Pedidos por Cobrar</span>
          <span className="text-xl sm:text-2xl font-bold text-foreground">
            {numero(proyeccion.totalPedidos)}
          </span>
        </div>
      </div>

      {/* Calendario horizontal por día */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Vencimientos por Día
        </span>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {proyeccion.dias.map((d) => {
            const pct = Math.round((d.montoUsd / maxMontoDia) * 100);
            return (
              <div
                key={d.fecha}
                className="flex flex-col items-center gap-1.5 rounded-xl bg-surface-muted/60 p-2 text-center"
              >
                <span className="text-[11px] font-bold uppercase text-muted">
                  {d.diaSemana}
                </span>
                <span className="text-xs text-foreground font-semibold">
                  {fechaCorta(d.fecha).slice(0, 5)}
                </span>
                <div className="h-10 w-full flex items-end justify-center">
                  <div
                    className="w-full max-w-[20px] rounded-t-md bg-primary transition-all"
                    style={{ height: `${Math.max(pct, d.montoUsd > 0 ? 12 : 2)}%` }}
                    title={`${usd(d.montoUsd)} (${d.pedidosCount} pedidos)`}
                  />
                </div>
                <span className="text-[10px] font-medium text-muted truncate w-full">
                  {d.montoUsd > 0 ? usd(d.montoUsd) : "—"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Distribución por Zona */}
      {proyeccion.zonas.length > 0 ? (
        <div className="flex flex-col gap-2 pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Prioridad de Ruta por Zona
          </span>
          <div className="flex flex-col gap-1.5">
            {proyeccion.zonas.slice(0, 4).map((z) => (
              <div
                key={z.zonaId}
                className="flex items-center justify-between rounded-lg bg-surface-muted/40 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                  <span>{z.zonaNombre}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted">
                    {numero(z.pedidosCount)} {z.pedidosCount === 1 ? "pedido" : "pedidos"}
                  </span>
                  <span className="font-bold text-foreground">{usd(z.montoUsd)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
