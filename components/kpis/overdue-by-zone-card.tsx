"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BarDato } from "@/components/ui/chart";
import { FilterSelect } from "@/components/ui/filter-drawer";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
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
      <div className="flex items-center gap-1.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
          Cartera vencida por zona
        </h2>
        <InfoHint
          texto={`Saldo vencido al ${formatDate(cutoffDate)}, agrupado por la zona o estado del cliente.`}
          label="Qué significa cartera vencida"
        />
      </div>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            {groupBy === "zona" ? "Vencido por zona" : "Vencido por estado"}
          </h3>
          <CapsuleToggle
            ariaLabel="Agrupar por"
            size="xs"
            value={groupBy}
            onChange={setGroupBy}
            className="rounded-xl bg-surface-muted/80 p-1 [&>button]:rounded-lg [&>button]:min-h-[32px] [&>button]:h-8 [&>button]:py-0 [&>button]:text-xs"
            options={[
              { value: "zona", label: "Zona" },
              { value: "estado", label: "Estado" },
            ]}
          />
        </div>

        {groupBy === "zona" && (
          <div className="grid grid-cols-1 gap-2.5 border-b border-border/70 pb-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <FilterSelect
              id="kpi-overdue-state"
              label="Estado"
              value={stateFilter}
              defaultValue=""
              placeholder="Todos los estados"
              onChange={setStateFilter}
              options={[
                { id: "", label: "Todos los estados" },
                ...states.map((s) => ({ id: s.id, label: s.nombre })),
              ]}
            />

            <div className="flex flex-col gap-1">
              <label htmlFor="kpi-overdue-search" className="text-xs font-medium text-foreground/80">
                Buscar zona
              </label>
              <Input
                id="kpi-overdue-search"
                type="text"
                value={zoneSearch}
                onChange={(e) => setZoneSearch(e.target.value)}
                placeholder="Nombre de zona…"
                className="h-10 min-h-[40px] rounded-xl text-xs"
                aria-label="Buscar zona"
              />
            </div>

            <FilterSelect
              id="kpi-overdue-sort"
              label="Ordenar por"
              value={sortOrder}
              defaultValue="mayor"
              onChange={(v) => setSortOrder((v || "mayor") as "mayor" | "menor" | "az")}
              options={[
                { id: "mayor", label: "Mayor deuda primero" },
                { id: "menor", label: "Menor deuda primero" },
                { id: "az", label: "Alfabético (A–Z)" },
              ]}
            />

            <div className="flex items-end gap-2">
              <FilterSelect
                id="kpi-overdue-limit"
                label="Mostrar"
                value={String(zonesLimit)}
                defaultValue="10"
                onChange={(v) => setZonesLimit(Number(v || "10"))}
                className="flex-1"
                options={[
                  { id: "5", label: "Top 5" },
                  { id: "10", label: "Top 10" },
                  { id: "20", label: "Top 20" },
                  { id: "0", label: "Todas" },
                ]}
              />
              <Button
                size="sm"
                variant={selectedZoneIds.length > 0 ? "primary" : "secondary"}
                onClick={() => setIsZonesModalOpen(true)}
                className="h-10 min-h-[40px] shrink-0 px-3 text-xs font-semibold"
              >
                Zonas ({selectedZoneIds.length})
              </Button>
              {selectedZoneIds.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedZoneIds([])}
                  className="h-10 min-h-[40px] shrink-0 px-2 text-xs text-primary font-semibold"
                >
                  Limpiar
                </Button>
              ) : null}
            </div>
          </div>
        )}

        {overdueData.length > 0 ? (
          <div className="flex flex-col gap-3 py-1">
            {groupBy === "zona" && (
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span className="tabular-nums">
                  Mostrando {overdueData.length} de {overdueByGroup.totalFilteredZones} zonas
                  {stateFilter ? " en este estado" : ""}
                </span>
                {zonesLimit > 0 && overdueByGroup.totalFilteredZones > zonesLimit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setZonesLimit(0)}
                    className="min-h-[44px] px-2.5 text-xs text-primary font-semibold"
                  >
                    Ver todas ({overdueByGroup.totalFilteredZones})
                  </Button>
                )}
              </div>
            )}
            {overdueData.map((d) => {
              const maxOverdue = Math.max(...overdueData.map((x) => x.value), 1);
              const widthPct = Math.max(3, Math.min(100, (d.value / maxOverdue) * 100));
              return (
                <div key={d.label} className="flex flex-col gap-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 font-medium">
                    <span className="min-w-0 text-foreground font-semibold break-words">
                      {d.label}
                    </span>
                    <span className="font-bold font-mono tabular-nums text-danger whitespace-nowrap shrink-0">
                      {formatRef(d.value)}
                    </span>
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
        title="Seleccionar zonas para cartera vencida"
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
