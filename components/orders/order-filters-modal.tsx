"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { ProfileMultiSelect } from "@/components/ui/profile-multi-select";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import type { OrderFilters } from "@/lib/domain/order-filters";
import { formatNumber } from "@/lib/utils/format";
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
  const estados = statesProp ?? estadosProp ?? [];
  const zonasFiltradasPorEstado = zonesFilteredProp ?? zonasFiltradasProp ?? [];
  const promotores = promotersProp ?? promotoresProp ?? [];
  const supervisores = supervisorsProp ?? supervisoresProp ?? [];
  const cobradores = collectorsProp.length > 0 ? collectorsProp : cobradoresProp;
  const totalResultados = totalResultsProp ?? totalResultadosProp ?? 0;
  const hayFiltros = Boolean(hasActiveFiltersProp ?? hayFiltrosProp);
  const onLimpiarFiltros = onResetFiltersProp ?? onLimpiarFiltrosProp ?? (() => {});

  function setFilter<K extends keyof OrderFilters>(field: K, value: OrderFilters[K]) {
    onFiltrosChange((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <SheetDrawer
      open={open}
      title="Filtros Avanzados"
      onClose={onClose}
      headerExtra={
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-raised border border-border-subtle text-xs font-bold text-foreground">
          <span className="h-2 w-2 rounded-full bg-brand-primary" />
          <span>{formatNumber(totalResultados)} pedidos</span>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Estado del pedido" htmlFor="f-estado">
          <Select
            id="f-estado"
            value={filtros.estado}
            onChange={(e) => setFilter("estado", e.target.value as OrderFilters["estado"])}
          >
            <option value="todos">Todos los estados</option>
            {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo de venta" htmlFor="f-tipo">
            <Select
              id="f-tipo"
              value={filtros.tipoVenta}
              onChange={(e) =>
                setFilter("tipoVenta", e.target.value as OrderFilters["tipoVenta"])
              }
            >
              <option value="">Todos</option>
              {(["credito", "contado"] as const).map((type) => (
                <option key={type} value={type}>
                  {SALE_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado de deuda" htmlFor="f-deuda">
            <Select
              id="f-deuda"
              value={filtros.deuda}
              onChange={(e) => setFilter("deuda", e.target.value as OrderFilters["deuda"])}
            >
              <option value="">Todas</option>
              {(Object.keys(DEBT_STATUS_LABELS) as DebtStatus[]).map((debt) => (
                <option key={debt} value={debt}>
                  {DEBT_STATUS_LABELS[debt]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Estado geográfico" htmlFor="f-estado-cli">
          <Select
            id="f-estado-cli"
            value={filtros.estadoCli}
            onChange={(e) => {
              const value = e.target.value;
              onFiltrosChange((prev) => ({
                ...prev,
                estadoCli: value,
                zonasIds: [],
              }));
            }}
          >
            <option value="">Todos los estados</option>
            {estados.map((state) => (
              <option key={state.id} value={state.id}>
                {state.nombre}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-foreground">
            Zonas {filtros.estadoCli ? "(del estado seleccionado)" : ""}
          </label>
          <ZoneMultiSelect
            zonas={zonasFiltradasPorEstado}
            selectedIds={filtros.zonasIds}
            onChange={(ids) => onFiltrosChange((prev) => ({ ...prev, zonasIds: ids }))}
            placeholder="Buscar zona..."
          />
        </div>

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

        <div className="grid grid-cols-2 gap-3">
          <Field label="Entrega desde" htmlFor="f-entrega-desde">
            <Input
              id="f-entrega-desde"
              type="date"
              value={filtros.entregaDesde}
              onChange={(e) => setFilter("entregaDesde", e.target.value)}
            />
          </Field>
          <Field label="Entrega hasta" htmlFor="f-entrega-hasta">
            <Input
              id="f-entrega-hasta"
              type="date"
              value={filtros.entregaHasta}
              onChange={(e) => setFilter("entregaHasta", e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Vence desde" htmlFor="f-venc-desde">
            <Input
              id="f-venc-desde"
              type="date"
              value={filtros.vencDesde}
              onChange={(e) => setFilter("vencDesde", e.target.value)}
            />
          </Field>
          <Field label="Vence hasta" htmlFor="f-venc-hasta">
            <Input
              id="f-venc-hasta"
              type="date"
              value={filtros.vencHasta}
              onChange={(e) => setFilter("vencHasta", e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Teléfono" htmlFor="f-telefono">
            <Input
              id="f-telefono"
              inputMode="tel"
              value={filtros.telefono}
              onChange={(e) => setFilter("telefono", e.target.value)}
              placeholder="Ej: 412"
            />
          </Field>
          <Field label="Cédula / RIF" htmlFor="f-documento">
            <Input
              id="f-documento"
              inputMode="numeric"
              value={filtros.documento}
              onChange={(e) => setFilter("documento", e.target.value)}
              placeholder="Ej: 12345678"
            />
          </Field>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-surface-raised border border-border-subtle px-3 py-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={filtros.sinCobrador}
            onChange={(e) => setFilter("sinCobrador", e.target.checked)}
            className="h-4 w-4 rounded accent-primary"
          />
          Solo pedidos sin cobrador asignado
        </label>

        <div className="sticky bottom-0 -mx-4 -mb-4 sm:-mx-6 sm:-mb-6 bg-surface/95 backdrop-blur-md p-4 border-t border-border-subtle flex gap-3">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={onLimpiarFiltros}
            disabled={!hayFiltros}
          >
            Limpiar filtros
          </Button>
          <Button className="flex-[2]" onClick={onClose}>
            Ver {formatNumber(totalResultados)} pedidos
          </Button>
        </div>
      </div>
    </SheetDrawer>
  );
}

export type PedidosFiltrosModalProps = OrderFiltersModalProps;
export const PedidosFiltrosModal = OrderFiltersModal;
