"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BarDato } from "@/components/ui/chart";
import { InfoHint } from "@/components/ui/info-hint";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { formatDate } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { createGeoIndex } from "@/lib/domain/geo";
import { dateOnly } from "@/lib/utils/date";
import {
  getPendingBalanceUsd,
  type Customer,
  type State,
  type Municipality,
  type Order,
  type Zone,
} from "@/types";

export interface OverdueByZoneCardProps {
  pedidos?: Order[];
  orders?: Order[];
  clientes?: Customer[];
  customers?: Customer[];
  zonas?: Zone[];
  zones?: Zone[];
  municipios?: Municipality[];
  municipalities?: Municipality[];
  estados?: State[];
  states?: State[];
  cortePeriodo?: string;
  periodCutoff?: string;
}

export type CarteraVencidaZonaCardProps = OverdueByZoneCardProps;

const EMPTY_ORDERS: Order[] = [];
const EMPTY_CUSTOMERS: Customer[] = [];
const EMPTY_ZONES: Zone[] = [];
const EMPTY_MUNICIPALITIES: Municipality[] = [];
const EMPTY_STATES: State[] = [];

export function OverdueByZoneCard({
  pedidos: pedidosProp,
  orders: ordersProp,
  clientes: clientesProp,
  customers: customersProp,
  zonas: zonasProp,
  zones: zonesProp,
  municipios: municipiosProp,
  municipalities: municipalitiesProp,
  estados: estadosProp,
  states: statesProp,
  cortePeriodo: cortePeriodoProp,
  periodCutoff: periodCutoffProp,
}: OverdueByZoneCardProps) {
  const orders = ordersProp ?? pedidosProp ?? EMPTY_ORDERS;
  const customers = customersProp ?? clientesProp ?? EMPTY_CUSTOMERS;
  const zones = zonesProp ?? zonasProp ?? EMPTY_ZONES;
  const municipalities = municipalitiesProp ?? municipiosProp ?? EMPTY_MUNICIPALITIES;
  const states = statesProp ?? estadosProp ?? EMPTY_STATES;
  const cutoffDate = periodCutoffProp ?? cortePeriodoProp ?? "";
  const { formatRef } = useCurrencyRef();
  const [groupBy, setGroupBy] = useState<"zona" | "estado">("zona");
  const [stateFilter, setStateFilter] = useState<string>("");
  const [selectedZoneIds, setSelectedZoneIds] = useState<string[]>([]);
  const [isZonesModalOpen, setIsZonesModalOpen] = useState(false);
  const [zonesLimit, setZonesLimit] = useState<number>(10);
  const [sortOrder, setSortOrder] = useState<"mayor" | "menor" | "az">("mayor");
  const [zoneSearch, setZoneSearch] = useState<string>("");

  const geoIndex = useMemo(
    () => createGeoIndex(zones, municipalities, states),
    [zones, municipalities, states],
  );

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );

  const overdueByGroup = useMemo(() => {
    const byZone = new Map<
      string,
      { value: number; stateId: string | null; zoneId: string | null }
    >();
    const byState = new Map<string, number>();

    for (const order of orders) {
      if (order.fecha_entrega === null || getPendingBalanceUsd(order) <= 0) continue;
      if (dateOnly(order.fecha_vencimiento) >= cutoffDate) continue;
      const customer = customerMap.get(order.cliente_id);
      const zone = geoIndex.getZoneById(customer?.zona_id);
      const zoneName = zone?.nombre ?? "Sin zona";
      const state = geoIndex.getStateForZone(zone);
      const stateName = state?.nombre ?? "Sin estado";

      const prevZone = byZone.get(zoneName) ?? {
        value: 0,
        stateId: state?.id ?? null,
        zoneId: zone?.id ?? null,
      };
      prevZone.value += getPendingBalanceUsd(order);
      byZone.set(zoneName, prevZone);

      byState.set(stateName, (byState.get(stateName) ?? 0) + getPendingBalanceUsd(order));
    }

    let zoneList: BarDato[] = [...byZone.entries()]
      .filter(([name, data]) => {
        if (stateFilter && data.stateId !== stateFilter) return false;
        if (
          selectedZoneIds.length > 0 &&
          (!data.zoneId || !selectedZoneIds.includes(data.zoneId))
        ) {
          return false;
        }
        if (
          zoneSearch.trim() &&
          !name.toLowerCase().includes(zoneSearch.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .map(([label, data]) => ({ label, value: data.value }));

    zoneList.sort((a, b) => {
      if (sortOrder === "mayor") return b.value - a.value;
      if (sortOrder === "menor") return a.value - b.value;
      return a.label.localeCompare(b.label, "es", { sensitivity: "base" });
    });

    const totalFilteredZones = zoneList.length;
    if (zonesLimit > 0) {
      zoneList = zoneList.slice(0, zonesLimit);
    }

    const stateList: BarDato[] = [...byState.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    return {
      zona: zoneList,
      estado: stateList,
      totalFilteredZones,
      totalZonesGeneral: byZone.size,
    };
  }, [
    orders,
    customerMap,
    geoIndex,
    cutoffDate,
    stateFilter,
    selectedZoneIds,
    zoneSearch,
    sortOrder,
    zonesLimit,
  ]);

  const overdueData = overdueByGroup[groupBy];

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <h2 className="text-lg font-semibold text-foreground">Cartera vencida por zona</h2>
        <InfoHint
          texto={`Saldo vencido al ${formatDate(cutoffDate)}, agrupado por la zona o estado del cliente.`}
          label="Qué significa cartera vencida"
        />
      </div>
      <Card className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            {groupBy === "zona" ? "Vencido por zona" : "Vencido por estado"}
          </h3>
          <Segmented
            ariaLabel="Agrupar por"
            value={groupBy}
            onChange={setGroupBy}
            options={[
              { value: "zona", label: "Zona" },
              { value: "estado", label: "Estado" },
            ]}
          />
        </div>

        {groupBy === "zona" && (
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-2.5 pb-2 border-b border-border/70">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Filtrar por estado"
              >
                <option value="">Todos los estados</option>
                {states.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>

              <Button
                size="sm"
                variant={selectedZoneIds.length > 0 ? "primary" : "secondary"}
                onClick={() => setIsZonesModalOpen(true)}
                className="h-9 px-2.5 text-xs font-semibold"
              >
                Zonas seleccionadas ({selectedZoneIds.length})
              </Button>

              {selectedZoneIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedZoneIds([])}
                  className="text-xs text-primary font-medium hover:underline"
                >
                  Limpiar
                </button>
              ) : null}

              <input
                type="text"
                value={zoneSearch}
                onChange={(e) => setZoneSearch(e.target.value)}
                placeholder="Buscar zona…"
                className="h-9 w-28 sm:w-36 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Buscar zona"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as "mayor" | "menor" | "az")}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Ordenar zonas"
              >
                <option value="mayor">Mayor deuda primero</option>
                <option value="menor">Menor deuda primero</option>
                <option value="az">Alfabético (A–Z)</option>
              </select>

              <select
                value={zonesLimit}
                onChange={(e) => setZonesLimit(Number(e.target.value))}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Límite de zonas"
              >
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={20}>Top 20</option>
                <option value={0}>Todas las zonas</option>
              </select>
            </div>
          </div>
        )}

        {overdueData.length > 0 ? (
          <div className="flex flex-col gap-3 py-1">
            {groupBy === "zona" && (
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>
                  Mostrando {overdueData.length} de {overdueByGroup.totalFilteredZones} zonas
                  {stateFilter ? " en este estado" : ""}
                </span>
                {zonesLimit > 0 && overdueByGroup.totalFilteredZones > zonesLimit && (
                  <button
                    type="button"
                    onClick={() => setZonesLimit(0)}
                    className="text-primary font-semibold hover:underline cursor-pointer"
                  >
                    Ver todas ({overdueByGroup.totalFilteredZones})
                  </button>
                )}
              </div>
            )}
            {overdueData.map((d) => {
              const maxOverdue = Math.max(...overdueData.map((x) => x.value), 1);
              const widthPct = Math.max(3, Math.min(100, (d.value / maxOverdue) * 100));
              return (
                <div key={d.label} className="flex flex-col gap-1.5 text-xs">
                  <div className="flex items-center justify-between font-medium">
                    <span className="truncate text-foreground max-w-[70%] font-semibold">
                      {d.label}
                    </span>
                    <span className="font-bold text-danger">{formatRef(d.value)}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-danger transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted">
            {zoneSearch || stateFilter
              ? "No se encontraron zonas vencidas con los filtros actuales."
              : "Sin cartera vencida."}
          </p>
        )}
      </Card>

      <Modal
        open={isZonesModalOpen}
        titulo="Seleccionar zonas para cartera vencida"
        onClose={() => setIsZonesModalOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-xs text-muted">
            Selecciona una o más zonas específicas para analizar el saldo vencido. Deja todo desmarcado para ver todas las zonas.
          </p>
          <ZoneMultiSelect
            zonas={zones}
            selectedIds={selectedZoneIds}
            onChange={(ids) => setSelectedZoneIds(ids)}
            placeholder="Buscar zona por nombre…"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="primary" size="sm" onClick={() => setIsZonesModalOpen(false)}>
              Aplicar selección
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

export const CarteraVencidaZonaCard = OverdueByZoneCard;
