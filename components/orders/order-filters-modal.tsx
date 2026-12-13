"use client";

import { useMemo } from "react";
import { Field } from "@/components/ui/field";
import {
  FILTER_INPUT_CLASS,
  FilterDateInput,
  FilterDrawer,
  FilterPillGroup,
  FilterSection,
  FilterSelect,
} from "@/components/ui/filter-drawer";
import { Input } from "@/components/ui/input";
import { ProfileMultiSelect } from "@/components/ui/profile-multi-select";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import type { OrderFilters } from "@/lib/domain/order-filters";
import {
  DEBT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  SALE_TYPE_LABELS,
} from "@/lib/utils/labels";
import type { DebtStatus, OrderStatus, Profile, State, Zone } from "@/types";

export interface OrderFiltersModalProps {
  open: boolean;
  onClose: () => void;
  filtros?: OrderFilters;
  filters?: OrderFilters;
  onFiltrosChange?: React.Dispatch<React.SetStateAction<OrderFilters>>;
  onFiltersChange?: React.Dispatch<React.SetStateAction<OrderFilters>>;
  estados?: State[];
  states?: State[];
  zonasFiltradasPorEstado?: Zone[];
  zonesFilteredByState?: Zone[];
  promotores?: Profile[];
  promoters?: Profile[];
  supervisores?: Profile[];
  supervisors?: Profile[];
  cobradores?: Profile[];
  collectors?: Profile[];
  totalResultados?: number;
  totalResults?: number;
  hayFiltros?: boolean;
  hasActiveFilters?: boolean;
  onLimpiarFiltros?: () => void;
  onResetFilters?: () => void;
}

const ORDER_STATUS_OPTIONS = [
  { id: "todos", label: "Todos los estados" },
  ...(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((status) => ({
    id: status,
    label: ORDER_STATUS_LABELS[status],
  })),
];

const SALE_TYPE_OPTIONS: readonly { value: OrderFilters["tipoVenta"]; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "credito", label: SALE_TYPE_LABELS.credito },
  { value: "contado", label: SALE_TYPE_LABELS.contado },
];

const DEBT_STATUS_OPTIONS: readonly { value: OrderFilters["deuda"]; label: string }[] = [
  { value: "", label: "Todas" },
  ...(Object.keys(DEBT_STATUS_LABELS) as DebtStatus[]).map((debt) => ({
    value: debt as OrderFilters["deuda"],
    label: DEBT_STATUS_LABELS[debt],
  })),
];

export function OrderFiltersModal({
  open,
  onClose,
  filtros: filtrosProp,
  filters: filtersProp,
  onFiltrosChange: onFiltrosChangeProp,
  onFiltersChange: onFiltersChangeProp,
  estados: estadosProp,
  states: statesProp,
  zonasFiltradasPorEstado: zonasFiltradasProp,
  zonesFilteredByState: zonesFilteredProp,
  promotores: promotoresProp,
  promoters: promotersProp,
  supervisores: supervisoresProp,
  supervisors: supervisorsProp,
  cobradores: cobradoresProp = [],
  collectors: collectorsProp = [],
  totalResultados: totalResultadosProp,
  totalResults: totalResultsProp,
  hayFiltros: hayFiltrosProp,
  hasActiveFilters: hasActiveFiltersProp,
  onLimpiarFiltros: onLimpiarFiltrosProp,
  onResetFilters: onResetFiltersProp,
}: OrderFiltersModalProps) {
  const filtros = filtersProp ?? filtrosProp!;
  const onFiltrosChange = onFiltersChangeProp ?? onFiltrosChangeProp!;
  const zonasFiltradasPorEstado = zonesFilteredProp ?? zonasFiltradasProp ?? [];
  const promotores = promotersProp ?? promotoresProp ?? [];
  const supervisores = supervisorsProp ?? supervisoresProp ?? [];
  const cobradores = collectorsProp.length > 0 ? collectorsProp : cobradoresProp;
  const totalResultados = totalResultsProp ?? totalResultadosProp ?? 0;
  const hayFiltros = Boolean(hasActiveFiltersProp ?? hayFiltrosProp);
  const onLimpiarFiltros = onResetFiltersProp ?? onLimpiarFiltrosProp ?? (() => {});

  const stateOptions = useMemo(() => {
    const list = statesProp ?? estadosProp ?? [];
    return [
      { id: "", label: "Todos los estados" },
      ...[...list]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }))
        .map((s) => ({ id: s.id, label: s.nombre })),
    ];
  }, [statesProp, estadosProp]);

  function setFilter<K extends keyof OrderFilters>(field: K, value: OrderFilters[K]) {
    onFiltrosChange((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <FilterDrawer
      open={open}
      title="Filtros de pedidos"
      onClose={onClose}
      resultsCount={totalResultados}
      resultsLabel={totalResultados === 1 ? "pedido" : "pedidos"}
      hasActiveFilters={hayFiltros}
      onReset={onLimpiarFiltros}
    >
      <FilterSection title="Estado y condición">
        <FilterSelect
          id="f-estado"
          label="Estado del pedido"
          value={filtros.estado}
          defaultValue="todos"
          options={ORDER_STATUS_OPTIONS}
          searchPlaceholder="Buscar estado…"
          onChange={(val) => setFilter("estado", val as OrderFilters["estado"])}
        />

        <FilterPillGroup
          label="Tipo de venta"
          options={SALE_TYPE_OPTIONS}
          value={filtros.tipoVenta}
          onChange={(val) => setFilter("tipoVenta", val)}
        />

        <FilterPillGroup
          label="Estado de deuda"
          options={DEBT_STATUS_OPTIONS}
          value={filtros.deuda}
          onChange={(val) => setFilter("deuda", val)}
        />
      </FilterSection>

      <FilterSection title="Ubicación">
        <FilterSelect
          id="f-estado-cli"
          label="Estado geográfico"
          value={filtros.estadoCli}
          defaultValue=""
          options={stateOptions}
          searchPlaceholder="Buscar estado…"
          onChange={(value) => {
            onFiltrosChange((prev) => ({
              ...prev,
              estadoCli: value,
              zonasIds: [],
            }));
          }}
        />

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">
            Zonas {filtros.estadoCli ? "(del estado seleccionado)" : ""}
          </label>
          <ZoneMultiSelect
            zonas={zonasFiltradasPorEstado}
            selectedIds={filtros.zonasIds}
            onChange={(ids) => onFiltrosChange((prev) => ({ ...prev, zonasIds: ids }))}
            placeholder="Buscar zona..."
          />
        </div>
      </FilterSection>

      <FilterSection title="Equipo">
        <ProfileMultiSelect
          label="Promotores"
          profiles={promotores}
          selectedIds={filtros.promotoresIds}
          onChange={(ids) => onFiltrosChange((prev) => ({ ...prev, promotoresIds: ids }))}
        />

        <ProfileMultiSelect
          label="Supervisores"
          profiles={supervisores}
          selectedIds={filtros.supervisoresIds}
          onChange={(ids) => onFiltrosChange((prev) => ({ ...prev, supervisoresIds: ids }))}
        />

        {cobradores.length > 0 && (
          <ProfileMultiSelect
            label="Cobrador asignado"
            profiles={cobradores}
            selectedIds={filtros.cobradoresIds}
            onChange={(ids) => onFiltrosChange((prev) => ({ ...prev, cobradoresIds: ids }))}
          />
        )}

        <label className="flex h-10 min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-border/70 bg-surface-muted/35 px-3 text-xs font-medium text-foreground hover:bg-surface-muted/60 transition-colors">
          <input
            type="checkbox"
            checked={filtros.sinCobrador}
            onChange={(e) => setFilter("sinCobrador", e.target.checked)}
            className="h-4 w-4 rounded accent-primary"
          />
          Solo pedidos sin cobrador asignado
        </label>
      </FilterSection>

      <FilterSection title="Fechas">
        <div className="grid grid-cols-2 gap-2.5">
          <FilterDateInput
            id="f-entrega-desde"
            label="Entrega desde"
            value={filtros.entregaDesde}
            onChange={(iso) => setFilter("entregaDesde", iso)}
            alignPopover="left"
          />
          <FilterDateInput
            id="f-entrega-hasta"
            label="Entrega hasta"
            value={filtros.entregaHasta}
            onChange={(iso) => setFilter("entregaHasta", iso)}
            alignPopover="right"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <FilterDateInput
            id="f-venc-desde"
            label="Vence desde"
            value={filtros.vencDesde}
            onChange={(iso) => setFilter("vencDesde", iso)}
            alignPopover="left"
          />
          <FilterDateInput
            id="f-venc-hasta"
            label="Vence hasta"
            value={filtros.vencHasta}
            onChange={(iso) => setFilter("vencHasta", iso)}
            alignPopover="right"
          />
        </div>
      </FilterSection>

      <FilterSection title="Cliente">
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Teléfono" htmlFor="f-telefono">
            <Input
              id="f-telefono"
              inputMode="tel"
              value={filtros.telefono}
              onChange={(e) => setFilter("telefono", e.target.value)}
              placeholder="Ej: 412"
              className={FILTER_INPUT_CLASS}
            />
          </Field>
          <Field label="Cédula / RIF" htmlFor="f-documento">
            <Input
              id="f-documento"
              inputMode="numeric"
              value={filtros.documento}
              onChange={(e) => setFilter("documento", e.target.value)}
              placeholder="Ej: 12345678"
              className={FILTER_INPUT_CLASS}
            />
          </Field>
        </div>
      </FilterSection>
    </FilterDrawer>
  );
}

export type PedidosFiltrosModalProps = OrderFiltersModalProps;
export const PedidosFiltrosModal = OrderFiltersModal;
