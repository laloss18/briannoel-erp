"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowUpDown, CheckCircle2, ChevronDown, ChevronUp, ShieldAlert, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { numero, usd } from "@/lib/format";
import type { PromotorMoraResumen } from "@/lib/kpis";

export type OrdenPromotores = "mora_desc" | "cumplimiento_desc" | "facturado_desc" | "pedidos_desc";

export interface PromotoresMoraCardProps {
  promotores: PromotorMoraResumen[];
  nombrePerfil: (id: string) => string;
}

export function PromotoresMoraCard({ promotores, nombrePerfil }: PromotoresMoraCardProps) {
  const [expandido, setExpandido] = useState(false);
  const [orden, setOrden] = useState<OrdenPromotores>("mora_desc");

  const promotoresOrdenados = useMemo(() => {
    return [...promotores].sort((a, b) => {
      switch (orden) {
        case "mora_desc":
          return b.tasaMoraPct - a.tasaMoraPct;
        case "cumplimiento_desc":
          return b.tasaCumplimientoPct - a.tasaCumplimientoPct;
        case "facturado_desc":
          return b.facturadoBaseUsd - a.facturadoBaseUsd;
        case "pedidos_desc":
          return b.totalPedidos - a.totalPedidos;
        default:
          return 0;
      }
    });
  }, [promotores, orden]);

  if (promotores.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center gap-2 p-6 text-center">
        <UserCheck className="h-8 w-8 text-muted" aria-hidden />
        <p className="text-sm font-medium text-foreground">Sin registros de captación</p>
        <p className="text-xs text-muted">
          No hay pedidos entregados con promotores asignados en el período seleccionado.
        </p>
      </Card>
    );
  }

  const itemsVisibles = expandido ? promotoresOrdenados : promotoresOrdenados.slice(0, 5);

  return (
    <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          <h3 className="font-semibold text-foreground text-base sm:text-lg">
            Calidad de Cartera por Promotor
          </h3>
          <InfoHint
            texto="Evalúa la efectividad de la captación. Moroso = pedido impago con más de 21 días desde la entrega (+6 días vencido). Permite distinguir a los promotores que colocan pedidos en clientes cumplidores."
            label="Explicación del indicador de cartera por promotor"
          />
        </div>

        {/* Selector de orden interactivo */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted flex items-center gap-1">
            <ArrowUpDown className="h-3 w-3" aria-hidden />
            Ordenar por:
          </span>
          <select
            value={orden}
            onChange={(e) => setOrden(e.target.value as OrdenPromotores)}
            aria-label="Ordenar promotores por"
            className="rounded-lg border border-border bg-surface px-2 py-1 text-xs font-semibold text-foreground cursor-pointer"
          >
            <option value="mora_desc">Mayor morosidad</option>
            <option value="cumplimiento_desc">Mayor cumplimiento</option>
            <option value="facturado_desc">Mayor facturado</option>
            <option value="pedidos_desc">Más pedidos</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          Mostrando {itemsVisibles.length} de {promotores.length} {promotores.length === 1 ? "promotor" : "promotores"}
        </span>
      </div>

      <div className="flex flex-col divide-y divide-border pr-1">
        {itemsVisibles.map((p) => {
          const nombre = nombrePerfil(p.promotorId);
          const esRiesgoAlto = p.nivelRiesgo === "alto";
          const esRiesgoMedio = p.nivelRiesgo === "medio";

          return (
            <div key={p.promotorId} className="flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-semibold text-foreground text-sm sm:text-base">
                    {nombre}
                  </span>
                  <span className="text-xs text-muted">
                    {numero(p.totalPedidos)} pedidos captados · Facturado {usd(p.facturadoBaseUsd)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    tone={esRiesgoAlto ? "danger" : esRiesgoMedio ? "warning" : "success"}
                    size="sm"
                  >
                    {esRiesgoAlto ? (
                      <span className="flex items-center gap-1">
                        <ShieldAlert className="h-3 w-3" aria-hidden />
                        {p.tasaMoraPct}% mora
                      </span>
                    ) : esRiesgoMedio ? (
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" aria-hidden />
                        {p.tasaMoraPct}% mora
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" aria-hidden />
                        {p.tasaCumplimientoPct}% oportuno
                      </span>
                    )}
                  </Badge>
                </div>
              </div>

              {/* Barra de salud de cartera */}
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="bg-success transition-all"
                  style={{ width: `${p.tasaCumplimientoPct}%` }}
                  title={`Cumplimiento: ${p.tasaCumplimientoPct}%`}
                />
                <div
                  className="bg-danger transition-all"
                  style={{ width: `${p.tasaMoraPct}%` }}
                  title={`Morosidad: ${p.tasaMoraPct}%`}
                />
              </div>

              {/* Desglose de pedidos */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="flex flex-col rounded-lg bg-surface-muted/60 p-2 text-center">
                  <span className="text-[11px] text-muted">Al día / Pagados</span>
                  <span className="font-semibold text-success">{numero(p.pedidosAlDia)}</span>
                </div>
                <div className="flex flex-col rounded-lg bg-surface-muted/60 p-2 text-center">
                  <span className="text-[11px] text-muted">Vencidos (15-21d)</span>
                  <span className="font-semibold text-warning">{numero(p.pedidosVencidos)}</span>
                </div>
                <div className="flex flex-col rounded-lg bg-surface-muted/60 p-2 text-center">
                  <span className="text-[11px] text-muted">Morosos (+21d)</span>
                  <span className="font-semibold text-danger">{numero(p.pedidosMorosos)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {promotores.length > 5 ? (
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
              Ver menos promotores
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden />
              Ver todos los promotores ({promotores.length - 5} restantes)
            </>
          )}
        </Button>
      ) : null}
    </Card>
  );
}
