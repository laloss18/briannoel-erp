"use client";

import { KpiSummaryCard } from "@/components/kpis/kpi-summary-card";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { formatNumber, formatPercentage } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { BppMode, calculateBpp } from "@/lib/domain/kpis";
import type { Payment, Role } from "@/types";

export interface MyPerformanceSectionProps {
  rol?: Role;
  role?: Role;
  modoBpp?: BppMode;
  bppMode?: BppMode;
  onChangeModoBpp?: (modo: BppMode) => void;
  onChangeBppMode?: (modo: BppMode) => void;
  modoBppLabel?: string;
  bppModeLabel?: string;
  indiceRecaudacion?: number;
  collectionIndex?: number;
  cobradoBpp?: number;
  collectedBpp?: number;
  porCobrarBpp?: number;
  pendingBpp?: number;
  receivableBpp?: number;
  bpp: ReturnType<typeof calculateBpp>;
  unidadesDespachadas?: number;
  dispatchedUnits?: number;
  cobranzaPeriodo?: number;
  periodCollection?: number;
  misCobrosPeriodo?: Payment[];
  myPeriodPayments?: Payment[];
  ventaPromotor?: {
    unidades: number;
    pedidos: number;
    clientes: number;
  };
  promoterSales?: {
    unidades: number;
    pedidos: number;
    clientes: number;
  };
  nuevosReactivados?: {
    nuevos: number;
    reactivados: number;
  };
  newAndReactivated?: {
    nuevos: number;
    reactivados: number;
  };
  diasConActividad?: number;
  activeDaysCount?: number;
}

export type MiDesempenoSectionProps = MyPerformanceSectionProps;

export function MyPerformanceSection({
  rol: rolProp,
  role: roleProp,
  modoBpp: modoBppProp,
  bppMode: bppModeProp,
  onChangeModoBpp: onChangeModoBppProp,
  onChangeBppMode: onChangeBppModeProp,
  modoBppLabel: modoBppLabelProp,
  bppModeLabel: bppModeLabelProp,
  indiceRecaudacion: indiceRecaudacionProp,
  collectionIndex: collectionIndexProp,
  cobradoBpp: cobradoBppProp,
  collectedBpp: collectedBppProp,
  porCobrarBpp: porCobrarBppProp,
  pendingBpp: pendingBppProp,
  receivableBpp: receivableBppProp,
  bpp,
  unidadesDespachadas: unidadesDespachadasProp,
  dispatchedUnits: dispatchedUnitsProp,
  cobranzaPeriodo: cobranzaPeriodoProp,
  periodCollection: periodCollectionProp,
  misCobrosPeriodo: misCobrosPeriodoProp,
  myPeriodPayments: myPeriodPaymentsProp,
  ventaPromotor: ventaPromotorProp,
  promoterSales: promoterSalesProp,
  nuevosReactivados: nuevosReactivadosProp,
  newAndReactivated: newAndReactivatedProp,
  diasConActividad: diasConActividadProp,
  activeDaysCount: activeDaysCountProp,
}: MyPerformanceSectionProps) {
  const role = roleProp ?? rolProp ?? "promotor";
  const bppMode = bppModeProp ?? modoBppProp ?? "base";
  const onChangeBppMode = onChangeBppModeProp ?? onChangeModoBppProp ?? (() => {});
  const bppModeLabel = bppModeLabelProp ?? modoBppLabelProp ?? "";
  const collectionIndex = collectionIndexProp ?? indiceRecaudacionProp ?? 0;
  const bppCollected = collectedBppProp ?? cobradoBppProp ?? 0;
  const bppPending = pendingBppProp ?? receivableBppProp ?? porCobrarBppProp ?? 0;
  const dispatchedUnits = dispatchedUnitsProp ?? unidadesDespachadasProp ?? 0;
  const periodCollection = periodCollectionProp ?? cobranzaPeriodoProp ?? 0;
  const myPeriodPayments = myPeriodPaymentsProp ?? misCobrosPeriodoProp ?? [];
  const promoterSales = promoterSalesProp ?? ventaPromotorProp ?? { unidades: 0, pedidos: 0, clientes: 0 };
  const newAndReactivated = newAndReactivatedProp ?? nuevosReactivadosProp ?? { nuevos: 0, reactivados: 0 };
  const activeDaysCount = activeDaysCountProp ?? diasConActividadProp ?? 0;
  const { formatRef } = useCurrencyRef();
  const isPromoter = role === "promotor";

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Mi rendimiento</h2>
        {!isPromoter ? (
          <CapsuleToggle
            ariaLabel="Cálculo de cobranza"
            size="xs"
            value={bppMode}
            onChange={onChangeBppMode}
            className="rounded-xl bg-surface-muted/80 p-1 [&>button]:rounded-lg [&>button]:min-h-[32px] [&>button]:h-8 [&>button]:py-0 [&>button]:text-xs"
            options={[
              { value: "base", label: "Solo ventas" },
              { value: "total", label: "Con recargos" },
            ]}
          />
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {role === "supervisor" ? (
          <>
            <KpiSummaryCard
              grande
              className="col-span-2"
              label="Cobranza de mi cartera"
              valor={formatPercentage(collectionIndex)}
              info="Cobrado ÷ facturado de los pedidos que entregaste en el rango × 100. No se mezcla con los cobros que registraste."
              hint={`${formatNumber(bpp.pedidos)} pedidos · ${bppModeLabel}`}
            />
            <KpiSummaryCard label="Cobrado" valor={formatRef(bppCollected)} tone="success" />
            <KpiSummaryCard
              label="Por cobrar"
              valor={formatRef(bppPending)}
              peligro={bppPending > 0}
            />
            <KpiSummaryCard
              label="Sin pagos al vencer"
              valor={formatNumber(bpp.sinAbonoAlVencer)}
              hint="pedidos"
              peligro={bpp.sinAbonoAlVencer > 0}
            />
            <KpiSummaryCard
              label="Morosos"
              valor={formatNumber(bpp.morosos)}
              hint="+15 días vencidos"
              peligro={bpp.morosos > 0}
            />
            <KpiSummaryCard
              label="Unidades despachadas"
              valor={formatNumber(dispatchedUnits)}
              hint="en el período"
            />
            <KpiSummaryCard
              label="Cobranza recibida"
              valor={formatRef(periodCollection)}
              hint="pagos en el período"
            />
          </>
        ) : null}

        {role === "cobrador" ? (
          <>
            <KpiSummaryCard
              grande
              className="col-span-2"
              label="Cobranza de mi cartera"
              valor={formatPercentage(collectionIndex)}
              info="Cobrado ÷ facturado de los pedidos asignados a ti en el rango × 100. Incluye pagos registrados por otros sobre tus pedidos."
              hint={`${formatNumber(bpp.pedidos)} pedidos · ${bppModeLabel}`}
            />
            <KpiSummaryCard label="Cobrado" valor={formatRef(bppCollected)} tone="success" />
            <KpiSummaryCard
              label="Cobros registrados"
              valor={formatRef(myPeriodPayments.reduce((s, c) => s + c.monto_usd, 0))}
              hint="registrados por ti"
            />
            <KpiSummaryCard
              label="Morosos"
              valor={formatNumber(bpp.morosos)}
              peligro={bpp.morosos > 0}
            />
            <KpiSummaryCard
              label="Sin pagos al vencer"
              valor={formatNumber(bpp.sinAbonoAlVencer)}
              peligro={bpp.sinAbonoAlVencer > 0}
            />
          </>
        ) : null}

        {isPromoter ? (
          <>
            <KpiSummaryCard
              grande
              className="col-span-2"
              label="Unidades vendidas"
              valor={formatNumber(promoterSales.unidades)}
              info="Unidades de tus pedidos del período, sin contar rechazados ni cancelados."
              hint={`${formatNumber(promoterSales.pedidos)} ${promoterSales.pedidos === 1 ? "pedido" : "pedidos"} en el período`}
            />
            <KpiSummaryCard label="Pedidos captados" valor={formatNumber(promoterSales.pedidos)} />
            <KpiSummaryCard label="Clientes atendidos" valor={formatNumber(promoterSales.clientes)} />
            <KpiSummaryCard
              label="Clientes nuevos"
              valor={formatNumber(newAndReactivated.nuevos)}
              tone="success"
            />
            <KpiSummaryCard
              label="Clientes reactivados"
              valor={formatNumber(newAndReactivated.reactivados)}
            />
            <KpiSummaryCard
              className="col-span-2 lg:col-span-2"
              label="Días con actividad"
              valor={formatNumber(activeDaysCount)}
              hint="días con pedidos en el período"
            />
          </>
        ) : null}
      </div>
    </section>
  );
}

export const MiDesempenoSection = MyPerformanceSection;
