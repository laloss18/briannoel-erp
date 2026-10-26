"use client";

import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { cn } from "@/lib/cn";
import { numero } from "@/lib/format";
import {
  DEUDA_ESTADO_LABELS,
  ESTADO_PEDIDO_LABELS,
  TIPO_VENTA_LABELS,
} from "@/lib/labels";
import type { FiltrosPedidos } from "@/lib/pedidos-filtros";
import type { DeudaEstado, Estado, EstadoPedido, Profile, Zona } from "@/types";

export interface PedidosFiltrosModalProps {
  open: boolean;
  onClose: () => void;
  filtros: FiltrosPedidos;
  onFiltrosChange: React.Dispatch<React.SetStateAction<FiltrosPedidos>>;
  estados: Estado[];
  zonasFiltradasPorEstado: Zona[];
  promotores: Profile[];
  supervisores: Profile[];
  totalResultados: number;
  hayFiltros: boolean;
  onLimpiarFiltros: () => void;
}

export function PedidosFiltrosModal({
  open,
  onClose,
  filtros,
  onFiltrosChange,
  estados,
  zonasFiltradasPorEstado,
  promotores,
  supervisores,
  totalResultados,
  hayFiltros,
  onLimpiarFiltros,
}: PedidosFiltrosModalProps) {
  function setFiltro<K extends keyof FiltrosPedidos>(campo: K, valor: FiltrosPedidos[K]) {
    onFiltrosChange((prev) => ({ ...prev, [campo]: valor }));
  }

  function toggleFiltroArray(campo: "promotoresIds" | "supervisoresIds", id: string) {
    onFiltrosChange((prev) => {
      const actuales = prev[campo];
      const yaExiste = actuales.includes(id);
      return {
        ...prev,
        [campo]: yaExiste ? actuales.filter((item) => item !== id) : [...actuales, id],
      };
    });
  }

  return (
    <Modal open={open} titulo="Filtros de pedidos" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Estado del pedido" htmlFor="f-estado">
          <Select
            id="f-estado"
            value={filtros.estado}
            onChange={(e) => setFiltro("estado", e.target.value as FiltrosPedidos["estado"])}
          >
            <option value="todos">Todos los estados</option>
            {(Object.keys(ESTADO_PEDIDO_LABELS) as EstadoPedido[]).map((e) => (
              <option key={e} value={e}>
                {ESTADO_PEDIDO_LABELS[e]}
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
                setFiltro("tipoVenta", e.target.value as FiltrosPedidos["tipoVenta"])
              }
            >
              <option value="">Todos</option>
              {(["credito", "contado"] as const).map((t) => (
                <option key={t} value={t}>
                  {TIPO_VENTA_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado de deuda" htmlFor="f-deuda">
            <Select
              id="f-deuda"
              value={filtros.deuda}
              onChange={(e) => setFiltro("deuda", e.target.value as FiltrosPedidos["deuda"])}
            >
              <option value="">Todas</option>
              {(Object.keys(DEUDA_ESTADO_LABELS) as DeudaEstado[]).map((d) => (
                <option key={d} value={d}>
                  {DEUDA_ESTADO_LABELS[d]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Filtro por Estado Geográfico */}
        <Field label="Estado geográfico" htmlFor="f-estado-cli">
          <Select
            id="f-estado-cli"
            value={filtros.estadoCli}
            onChange={(e) => {
              const valor = e.target.value;
              onFiltrosChange((prev) => ({
                ...prev,
                estadoCli: valor,
                zonasIds: [], // Reiniciar zonas al cambiar estado
              }));
            }}
          >
            <option value="">Todos los estados</option>
            {estados.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </Select>
        </Field>

        {/* Selección Múltiple de Zonas */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted">
            Zonas {filtros.estadoCli ? "(del estado seleccionado)" : ""}
          </label>
          <ZoneMultiSelect
            zonas={zonasFiltradasPorEstado}
            selectedIds={filtros.zonasIds}
            onChange={(ids) => onFiltrosChange((prev) => ({ ...prev, zonasIds: ids }))}
            placeholder="Buscar zona por nombre..."
          />
        </div>

        {/* Multi-selección de Promotores */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted">
              Promotores
            </label>
            {filtros.promotoresIds.length > 0 && (
              <button
                type="button"
                onClick={() => onFiltrosChange((prev) => ({ ...prev, promotoresIds: [] }))}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Limpiar ({filtros.promotoresIds.length})
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 rounded-xl border border-border bg-surface-muted/40">
            {promotores.map((p) => {
              const activo = filtros.promotoresIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleFiltroArray("promotoresIds", p.id)}
                  className={cn(
                    "min-h-10 px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer",
                    activo
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-surface text-muted border-border hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Multi-selección de Supervisores */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted">
              Supervisores
            </label>
            {filtros.supervisoresIds.length > 0 && (
              <button
                type="button"
                onClick={() => onFiltrosChange((prev) => ({ ...prev, supervisoresIds: [] }))}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Limpiar ({filtros.supervisoresIds.length})
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 rounded-xl border border-border bg-surface-muted/40">
            {supervisores.map((s) => {
              const activo = filtros.supervisoresIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleFiltroArray("supervisoresIds", s.id)}
                  className={cn(
                    "min-h-10 px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer",
                    activo
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-surface text-muted border-border hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Entrega desde" htmlFor="f-entrega-desde">
            <Input
              id="f-entrega-desde"
              type="date"
              value={filtros.entregaDesde}
              onChange={(e) => setFiltro("entregaDesde", e.target.value)}
            />
          </Field>
          <Field label="Entrega hasta" htmlFor="f-entrega-hasta">
            <Input
              id="f-entrega-hasta"
              type="date"
              value={filtros.entregaHasta}
              onChange={(e) => setFiltro("entregaHasta", e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Vence desde" htmlFor="f-venc-desde">
            <Input
              id="f-venc-desde"
              type="date"
              value={filtros.vencDesde}
              onChange={(e) => setFiltro("vencDesde", e.target.value)}
            />
          </Field>
          <Field label="Vence hasta" htmlFor="f-venc-hasta">
            <Input
              id="f-venc-hasta"
              type="date"
              value={filtros.vencHasta}
              onChange={(e) => setFiltro("vencHasta", e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Teléfono" htmlFor="f-telefono">
            <Input
              id="f-telefono"
              inputMode="tel"
              value={filtros.telefono}
              onChange={(e) => setFiltro("telefono", e.target.value)}
              placeholder="Ej: 412"
            />
          </Field>
          <Field label="Cédula / RIF" htmlFor="f-documento">
            <Input
              id="f-documento"
              inputMode="numeric"
              value={filtros.documento}
              onChange={(e) => setFiltro("documento", e.target.value)}
              placeholder="Ej: 12345678"
            />
          </Field>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-surface-muted/70 px-3 py-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={filtros.sinCobrador}
            onChange={(e) => setFiltro("sinCobrador", e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          Solo pedidos sin cobrador asignado
        </label>

        <div className="flex gap-3 pt-1">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={onLimpiarFiltros}
            disabled={!hayFiltros}
          >
            Limpiar filtros
          </Button>
          <Button className="flex-[2]" onClick={onClose}>
            Ver {numero(totalResultados)} pedidos
          </Button>
        </div>
      </div>
    </Modal>
  );
}
