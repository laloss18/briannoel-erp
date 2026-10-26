"use client";

import { KpiSummaryCard } from "@/components/kpis/kpi-summary-card";
import { Segmented } from "@/components/ui/segmented";
import { numero, pct, usd } from "@/lib/format";
import type { BppModo, calcularBpp } from "@/lib/kpis";
import type { Cobro, Role } from "@/types";

export interface MiDesempenoSectionProps {
  rol: Role;
  modoBpp: BppModo;
  onChangeModoBpp: (modo: BppModo) => void;
  modoBppLabel: string;
  indiceRecaudacion: number;
  cobradoBpp: number;
  porCobrarBpp: number;
  bpp: ReturnType<typeof calcularBpp>;
  unidadesDespachadas: number;
  cobranzaPeriodo: number;
  misCobrosPeriodo: Cobro[];
  ventaPromotor: {
    unidades: number;
    pedidos: number;
    clientes: number;
  };
  nuevosReactivados: {
    nuevos: number;
    reactivados: number;
  };
  diasConActividad: number;
}

export function MiDesempenoSection({
  rol,
  modoBpp,
  onChangeModoBpp,
  modoBppLabel,
  indiceRecaudacion,
  cobradoBpp,
  porCobrarBpp,
  bpp,
  unidadesDespachadas,
  cobranzaPeriodo,
  misCobrosPeriodo,
  ventaPromotor,
  nuevosReactivados,
  diasConActividad,
}: MiDesempenoSectionProps) {
  const esPromotor = rol === "promotor";

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">Mi desempeño</h2>
        {!esPromotor ? (
          <Segmented
            ariaLabel="Cálculo de recaudación"
            value={modoBpp}
            onChange={onChangeModoBpp}
            options={[
              { value: "base", label: "Sin recargos" },
              { value: "total", label: "Con recargos" },
            ]}
          />
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {rol === "supervisor" ? (
          <>
            <KpiSummaryCard
              grande
              className="col-span-2"
              label="Índice de recaudación de mi cartera"
              valor={pct(indiceRecaudacion)}
              info="Cobrado al corte ÷ facturado de los pedidos que entregaste en el rango × 100. No se mezcla con los cobros que registraste."
              hint={`${numero(bpp.pedidos)} pedidos · ${modoBppLabel}`}
            />
            <KpiSummaryCard label="Cobrado en la cohorte" valor={usd(cobradoBpp)} />
            <KpiSummaryCard
              label="Pendiente al corte"
              valor={usd(porCobrarBpp)}
              peligro={porCobrarBpp > 0}
            />
            <KpiSummaryCard
              label="Sin pagos al vencer"
              valor={numero(bpp.sinAbonoAlVencer)}
              hint="pedidos"
              peligro={bpp.sinAbonoAlVencer > 0}
            />
            <KpiSummaryCard
              label="Morosos"
              valor={numero(bpp.morosos)}
              hint="+15 días vencidos"
              peligro={bpp.morosos > 0}
            />
            <KpiSummaryCard
              label="Unidades despachadas"
              valor={numero(unidadesDespachadas)}
              hint="en el período"
            />
            <KpiSummaryCard
              label="Cobranza del período"
              valor={usd(cobranzaPeriodo)}
              hint="pagos recibidos"
            />
          </>
        ) : null}

        {rol === "cobrador" ? (
          <>
            <KpiSummaryCard
              grande
              className="col-span-2"
              label="Índice de recaudación de mi cartera"
              valor={pct(indiceRecaudacion)}
              info="Cobrado al corte ÷ facturado de los pedidos asignados a ti en el rango × 100. Incluye pagos registrados por otros sobre tus pedidos."
              hint={`${numero(bpp.pedidos)} pedidos · ${modoBppLabel}`}
            />
            <KpiSummaryCard label="Cobrado en la cohorte" valor={usd(cobradoBpp)} />
            <KpiSummaryCard
              label="Cobros registrados"
              valor={usd(misCobrosPeriodo.reduce((s, c) => s + c.monto_usd, 0))}
              hint="registrados por ti"
            />
            <KpiSummaryCard
              label="Morosos"
              valor={numero(bpp.morosos)}
              peligro={bpp.morosos > 0}
            />
            <KpiSummaryCard
              label="Sin pagos al vencer"
              valor={numero(bpp.sinAbonoAlVencer)}
              peligro={bpp.sinAbonoAlVencer > 0}
            />
          </>
        ) : null}

        {esPromotor ? (
          <>
            <KpiSummaryCard
              grande
              className="col-span-2"
              label="Unidades vendidas"
              valor={numero(ventaPromotor.unidades)}
              info="Unidades de tus pedidos del período, sin contar rechazados ni cancelados."
              hint={`${numero(ventaPromotor.pedidos)} ${ventaPromotor.pedidos === 1 ? "pedido" : "pedidos"} en el período`}
            />
            <KpiSummaryCard label="Pedidos captados" valor={numero(ventaPromotor.pedidos)} />
            <KpiSummaryCard label="Clientes atendidos" valor={numero(ventaPromotor.clientes)} />
            <KpiSummaryCard label="Clientes nuevos" valor={numero(nuevosReactivados.nuevos)} />
            <KpiSummaryCard
              label="Clientes reactivados"
              valor={numero(nuevosReactivados.reactivados)}
            />
            <KpiSummaryCard
              label="Días con actividad"
              valor={numero(diasConActividad)}
              hint="días del período"
            />
            <KpiSummaryCard label="Unidades captadas" valor={numero(ventaPromotor.unidades)} />
          </>
        ) : null}
      </div>
    </section>
  );
}
