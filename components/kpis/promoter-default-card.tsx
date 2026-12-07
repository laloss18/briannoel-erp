"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { PromoterDefaultSummary } from "@/lib/domain/kpis";

export type PromoterSortOrder =
  | "mora_desc"
  | "cumplimiento_desc"
  | "facturado_desc"
  | "pedidos_desc";
export type OrdenPromotores = PromoterSortOrder;

export interface PromoterDefaultCardProps {
  promotores?: PromoterDefaultSummary[];
  promoters?: PromoterDefaultSummary[];
  nombrePerfil?: (id: string) => string;
  getProfileName?: (id: string) => string;
}

export type PromotoresMoraCardProps = PromoterDefaultCardProps;

const EMPTY_PROMOTERS: PromoterDefaultSummary[] = [];

export function PromoterDefaultCard({
  promotores: promotoresProp,
  promoters: promotersProp,
  nombrePerfil: nombrePerfilProp,
  getProfileName: getProfileNameProp,
}: PromoterDefaultCardProps) {
  const promoters = promotersProp ?? promotoresProp ?? EMPTY_PROMOTERS;
  const getProfileName = getProfileNameProp ?? nombrePerfilProp ?? ((id: string) => id);
  const { formatRef } = useCurrencyRef();
  const [isExpanded, setIsExpanded] = useState(false);
  const [sortOrder, setSortOrder] = useState<PromoterSortOrder>("mora_desc");

  const sortedPromoters = useMemo(() => {
    return [...promoters].sort((a, b) => {
      switch (sortOrder) {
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
  }, [promoters, sortOrder]);

  if (promoters.length === 0) {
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

  const visibleItems = isExpanded ? sortedPromoters : sortedPromoters.slice(0, 5);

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

        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted flex items-center gap-1 shrink-0">
            <ArrowUpDown className="h-3 w-3" aria-hidden />
            Ordenar por:
          </span>
          <Select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as PromoterSortOrder)}
            aria-label="Ordenar promotores por"
            className="w-auto min-h-[44px] h-11 text-xs font-semibold"
          >
            <option value="mora_desc">Mayor morosidad</option>
            <option value="cumplimiento_desc">Mayor cumplimiento</option>
            <option value="facturado_desc">Mayor facturado</option>
            <option value="pedidos_desc">Más pedidos</option>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <span className="tabular-nums">
          Mostrando {visibleItems.length} de {promoters.length}{" "}
          {promoters.length === 1 ? "promotor" : "promotores"}
        </span>
      </div>

      <div className="flex flex-col divide-y divide-border pr-1">
        {visibleItems.map((p) => {
          const name = getProfileName(p.promotorId);
          const isHighRisk = p.nivelRiesgo === "alto";
          const isMediumRisk = p.nivelRiesgo === "medio";

          return (
            <div key={p.promotorId} className="flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-semibold text-foreground text-sm sm:text-base">
                    {name}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-muted">
                    {formatNumber(p.totalPedidos)} pedidos captados · Facturado{" "}
                    {formatRef(p.facturadoBaseUsd)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    tone={isHighRisk ? "danger" : isMediumRisk ? "warning" : "success"}
                    size="sm"
                    className="font-mono tabular-nums"
                  >
                    {isHighRisk ? (
                      <span className="flex items-center gap-1">
                        <ShieldAlert className="h-3 w-3" aria-hidden />
                        {p.tasaMoraPct}% mora
                      </span>
                    ) : isMediumRisk ? (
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

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="flex flex-col rounded-lg bg-surface-muted/60 p-2 text-center">
                  <span className="text-xs text-muted">Al día / Pagados</span>
                  <span className="font-semibold font-mono tabular-nums text-success">{formatNumber(p.pedidosAlDia)}</span>
                </div>
                <div className="flex flex-col rounded-lg bg-surface-muted/60 p-2 text-center">
                  <span className="text-xs text-muted">Vencidos (15-21d)</span>
                  <span className="font-semibold font-mono tabular-nums text-warning">
                    {formatNumber(p.pedidosVencidos)}
                  </span>
                </div>
                <div className="flex flex-col rounded-lg bg-surface-muted/60 p-2 text-center">
                  <span className="text-xs text-muted">Morosos (+21d)</span>
                  <span className="font-semibold font-mono tabular-nums text-danger">
                    {formatNumber(p.pedidosMorosos)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {promoters.length > 5 ? (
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
              Ver menos promotores
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden />
              Ver todos los promotores ({promoters.length - 5} restantes)
            </>
          )}
        </Button>
      ) : null}
    </Card>
  );
}

export const PromotoresMoraCard = PromoterDefaultCard;
