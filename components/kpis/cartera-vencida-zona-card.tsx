"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BarDato } from "@/components/ui/chart";
import { InfoHint } from "@/components/ui/info-hint";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { ZoneMultiSelect } from "@/components/ui/zone-multi-select";
import { fecha, usd } from "@/lib/format";
import { crearIndiceGeografico } from "@/lib/geo";
import { soloFecha } from "@/lib/kpis";
import { saldoPendienteUsd, type Cliente, type Estado, type Municipio, type Pedido, type Zona } from "@/types";

export interface CarteraVencidaZonaCardProps {
  pedidos: Pedido[];
  clientes: Cliente[];
  zonas: Zona[];
  municipios: Municipio[];
  estados: Estado[];
  cortePeriodo: string;
}

export function CarteraVencidaZonaCard({
  pedidos,
  clientes,
  zonas,
  municipios,
  estados,
  cortePeriodo,
}: CarteraVencidaZonaCardProps) {
  const [grupoVencida, setGrupoVencida] = useState<"zona" | "estado">("zona");
  const [estadoFiltroVencida, setEstadoFiltroVencida] = useState<string>("");
  const [zonasSeleccionadasVencida, setZonasSeleccionadasVencida] = useState<string[]>([]);
  const [modalZonasVencida, setModalZonasVencida] = useState(false);
  const [limiteZonasVencida, setLimiteZonasVencida] = useState<number>(10);
  const [ordenVencida, setOrdenVencida] = useState<"mayor" | "menor" | "az">("mayor");
  const [busquedaZonaVencida, setBusquedaZonaVencida] = useState<string>("");

  const indiceGeo = useMemo(
    () => crearIndiceGeografico(zonas, municipios, estados),
    [zonas, municipios, estados],
  );

  const mapaClientes = useMemo(
    () => new Map(clientes.map((c) => [c.id, c])),
    [clientes],
  );

  const carteraVencidaPorGrupo = useMemo(() => {
    const porZona = new Map<
      string,
      { value: number; estadoId: string | null; zonaId: string | null }
    >();
    const porEstado = new Map<string, number>();

    for (const p of pedidos) {
      if (p.fecha_entrega === null || saldoPendienteUsd(p) <= 0) continue;
      if (soloFecha(p.fecha_vencimiento) >= cortePeriodo) continue;
      const cliente = mapaClientes.get(p.cliente_id);
      const zona = indiceGeo.zonaPorId(cliente?.zona_id);
      const nombreZona = zona?.nombre ?? "Sin zona";
      const estado = indiceGeo.estadoDeZona(zona);
      const nombreEstado = estado?.nombre ?? "Sin estado";

      const prevZona = porZona.get(nombreZona) ?? {
        value: 0,
        estadoId: estado?.id ?? null,
        zonaId: zona?.id ?? null,
      };
      prevZona.value += saldoPendienteUsd(p);
      porZona.set(nombreZona, prevZona);

      porEstado.set(nombreEstado, (porEstado.get(nombreEstado) ?? 0) + saldoPendienteUsd(p));
    }

    let listaZonas: BarDato[] = [...porZona.entries()]
      .filter(([nombre, data]) => {
        if (estadoFiltroVencida && data.estadoId !== estadoFiltroVencida) return false;
        if (
          zonasSeleccionadasVencida.length > 0 &&
          (!data.zonaId || !zonasSeleccionadasVencida.includes(data.zonaId))
        ) {
          return false;
        }
        if (
          busquedaZonaVencida.trim() &&
          !nombre.toLowerCase().includes(busquedaZonaVencida.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .map(([label, data]) => ({ label, value: data.value }));

    listaZonas.sort((a, b) => {
      if (ordenVencida === "mayor") return b.value - a.value;
      if (ordenVencida === "menor") return a.value - b.value;
      return a.label.localeCompare(b.label, "es", { sensitivity: "base" });
    });

    const totalZonasFiltradas = listaZonas.length;
    if (limiteZonasVencida > 0) {
      listaZonas = listaZonas.slice(0, limiteZonasVencida);
    }

    const listaEstados: BarDato[] = [...porEstado.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    return {
      zona: listaZonas,
      estado: listaEstados,
      totalZonasFiltradas,
      totalZonasGeneral: porZona.size,
    };
  }, [
    pedidos,
    mapaClientes,
    indiceGeo,
    cortePeriodo,
    estadoFiltroVencida,
    zonasSeleccionadasVencida,
    busquedaZonaVencida,
    ordenVencida,
    limiteZonasVencida,
  ]);

  const datosVencida = carteraVencidaPorGrupo[grupoVencida];

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <h2 className="text-lg font-semibold text-foreground">Cartera vencida por zona</h2>
        <InfoHint
          texto={`Saldo vencido al ${fecha(cortePeriodo)}, agrupado por la zona o estado del cliente.`}
          label="Qué significa cartera vencida"
        />
      </div>
      <Card className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            {grupoVencida === "zona" ? "Vencido por zona" : "Vencido por estado"}
          </h3>
          <Segmented
            ariaLabel="Agrupar por"
            value={grupoVencida}
            onChange={setGrupoVencida}
            options={[
              { value: "zona", label: "Zona" },
              { value: "estado", label: "Estado" },
            ]}
          />
        </div>

        {grupoVencida === "zona" && (
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-2.5 pb-2 border-b border-border/70">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={estadoFiltroVencida}
                onChange={(e) => setEstadoFiltroVencida(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Filtrar por estado"
              >
                <option value="">Todos los estados</option>
                {estados.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
              </select>

              <Button
                size="sm"
                variant={zonasSeleccionadasVencida.length > 0 ? "primary" : "secondary"}
                onClick={() => setModalZonasVencida(true)}
                className="h-9 px-2.5 text-xs font-semibold"
              >
                Zonas seleccionadas ({zonasSeleccionadasVencida.length})
              </Button>

              {zonasSeleccionadasVencida.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setZonasSeleccionadasVencida([])}
                  className="text-xs text-primary font-medium hover:underline"
                >
                  Limpiar
                </button>
              ) : null}

              <input
                type="text"
                value={busquedaZonaVencida}
                onChange={(e) => setBusquedaZonaVencida(e.target.value)}
                placeholder="Buscar zona…"
                className="h-9 w-28 sm:w-36 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Buscar zona"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={ordenVencida}
                onChange={(e) => setOrdenVencida(e.target.value as "mayor" | "menor" | "az")}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Ordenar zonas"
              >
                <option value="mayor">Mayor deuda primero</option>
                <option value="menor">Menor deuda primero</option>
                <option value="az">Alfabético (A–Z)</option>
              </select>

              <select
                value={limiteZonasVencida}
                onChange={(e) => setLimiteZonasVencida(Number(e.target.value))}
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

        {datosVencida.length > 0 ? (
          <div className="flex flex-col gap-3 py-1">
            {grupoVencida === "zona" && (
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>
                  Mostrando {datosVencida.length} de {carteraVencidaPorGrupo.totalZonasFiltradas} zonas
                  {estadoFiltroVencida ? " en este estado" : ""}
                </span>
                {limiteZonasVencida > 0 &&
                  carteraVencidaPorGrupo.totalZonasFiltradas > limiteZonasVencida && (
                    <button
                      type="button"
                      onClick={() => setLimiteZonasVencida(0)}
                      className="text-primary font-semibold hover:underline cursor-pointer"
                    >
                      Ver todas ({carteraVencidaPorGrupo.totalZonasFiltradas})
                    </button>
                  )}
              </div>
            )}
            {datosVencida.map((d) => {
              const maxVencida = Math.max(...datosVencida.map((x) => x.value), 1);
              const pctAncho = Math.max(3, Math.min(100, (d.value / maxVencida) * 100));
              return (
                <div key={d.label} className="flex flex-col gap-1.5 text-xs">
                  <div className="flex items-center justify-between font-medium">
                    <span className="truncate text-foreground max-w-[70%] font-semibold">
                      {d.label}
                    </span>
                    <span className="font-bold text-danger">{usd(d.value)}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-danger transition-all duration-300"
                      style={{ width: `${pctAncho}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted">
            {busquedaZonaVencida || estadoFiltroVencida
              ? "No se encontraron zonas vencidas con los filtros actuales."
              : "Sin cartera vencida."}
          </p>
        )}
      </Card>

      <Modal
        open={modalZonasVencida}
        titulo="Seleccionar zonas para cartera vencida"
        onClose={() => setModalZonasVencida(false)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-xs text-muted">
            Selecciona una o más zonas específicas para analizar el saldo vencido. Deja todo desmarcado para ver todas las zonas.
          </p>
          <ZoneMultiSelect
            zonas={zonas}
            selectedIds={zonasSeleccionadasVencida}
            onChange={(ids) => setZonasSeleccionadasVencida(ids)}
            placeholder="Buscar zona por nombre…"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="primary" size="sm" onClick={() => setModalZonasVencida(false)}>
              Aplicar selección
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
