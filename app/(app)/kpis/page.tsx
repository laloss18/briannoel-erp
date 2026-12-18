"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { RoleGuard } from "@/components/app/role-guard";
import { ActionableAlerts } from "@/components/kpis/actionable-alerts";
import { CohortSummaryBlocks } from "@/components/kpis/cohort-summary-blocks";
import { KpiSummaryCard } from "@/components/kpis/kpi-summary-card";
import { MyPerformanceSection } from "@/components/kpis/my-performance-section";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Card } from "@/components/ui/card";
import type { BarDato, Serie } from "@/components/ui/chart";
import { FilterDateInput } from "@/components/ui/filter-drawer";
import { InfoHint } from "@/components/ui/info-hint";
import { PageHeader } from "@/components/ui/page-header";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { LoadingScreen } from "@/components/ui/spinner";
import { formatDate, formatNumber, formatPercentage } from "@/lib/utils/format";
import {
  calculateDelta,
  isInDateRange,
  KPI_PRESETS,
  sumByDay,
  TODAY_ISO,
  useKpisPage,
  type PeriodPreset,
} from "@/lib/hooks/use-kpis-page";

const SLEEK_TOGGLE_CLASS =
  "rounded-xl bg-surface-muted/80 p-1 [&>button]:rounded-lg [&>button]:min-h-[32px] [&>button]:h-8 [&>button]:py-0 [&>button]:text-xs";

const AgingDebtChart = dynamic(
  () => import("@/components/kpis/aging-debt-chart").then((m) => m.AgingDebtChart),
  { ssr: false, loading: () => <div className="h-48 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const CohortAnalysisTable = dynamic(
  () => import("@/components/kpis/cohort-analysis-table").then((m) => m.CohortAnalysisTable),
  { ssr: false, loading: () => <div className="h-48 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const ChannelBreakdownCard = dynamic(
  () => import("@/components/kpis/channel-breakdown-card").then((m) => m.ChannelBreakdownCard),
  { ssr: false, loading: () => <div className="h-44 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const OverdueByZoneCard = dynamic(
  () => import("@/components/kpis/overdue-by-zone-card").then((m) => m.OverdueByZoneCard),
  { ssr: false, loading: () => <div className="h-48 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const PromoterDefaultCard = dynamic(
  () => import("@/components/kpis/promoter-default-card").then((m) => m.PromoterDefaultCard),
  { ssr: false, loading: () => <div className="h-44 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const ExpirationProjectionCard = dynamic(
  () => import("@/components/kpis/expiration-projection-card").then((m) => m.ExpirationProjectionCard),
  { ssr: false, loading: () => <div className="h-44 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const ExecutiveSummaryCard = dynamic(
  () => import("@/components/kpis/executive-summary-card").then((m) => m.ExecutiveSummaryCard),
  { ssr: false, loading: () => <div className="h-28 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const UpcomingExpirationsCard = dynamic(
  () => import("@/components/kpis/upcoming-expirations-card").then((m) => m.UpcomingExpirationsCard),
  { ssr: false, loading: () => <div className="h-44 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
);

const LineChart = dynamic(
  () => import("@/components/ui/chart").then((m) => m.LineChart),
  { ssr: false, loading: () => <div className="h-44 rounded-xl bg-surface-muted/50 animate-pulse" /> },
);

const BarChart = dynamic(
  () => import("@/components/ui/chart").then((m) => m.BarChart),
  { ssr: false, loading: () => <div className="h-44 rounded-xl bg-surface-muted/50 animate-pulse" /> },
);

function SectionLabel({
  title,
  info,
  infoLabel,
  action,
}: {
  title: string;
  info?: string;
  infoLabel?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">{title}</h2>
        {info ? <InfoHint texto={info} label={infoLabel ?? title} /> : null}
      </div>
      {action}
    </div>
  );
}

function ChartSectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </Card>
  );
}

type KpiDomainTab = "resumen" | "cartera" | "equipo";

function KpisContent() {
  const [domainTab, setDomainTab] = useState<KpiDomainTab>("resumen");
  const {
    user,
    loading,
    formatRef,
    preset,
    setPreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    dimension,
    setDimension,
    bppMode,
    setBppMode,
    salesMetric,
    setSalesMetric,
    salesGroup,
    setSalesGroup,
    startDate,
    endDate,
    periodCutoff,
    days,
    dayLabels,
    profilesMap,
    getProfileName,
    getCustomerName,
    scopedOrders,
    scopedCustomers,
    periodPayments,
    zones,
    municipalities,
    states,
    bpp,
    aging,
    newAndReactivated,
    metrics,
    previousMetrics,
    promoterSales,
    userActivityDays,
    myPeriodPayments,
    salesSeries,
    collectionSeries,
    salesByGroup,
    promotersDefault,
    projection7Days,
    preventiveAlerts,
    isManagement,
    isPromoter,
    showBpp,
    visibleAlerts,
    periodLabel,
    bppModeLabel,
    collectedBpp,
    receivableBpp,
    billedCohort,
    collectionIndex,
    averageTicket,
    bppValue,
    isCohortOpen,
    summaryText,
    downloadSummary,
  } = useKpisPage();

  if (!user) return <LoadingScreen />;
  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Indicadores" subtitle="Cargando métricas y análisis…" />
        <CardGridSkeleton count={4} />
      </div>
    );
  }

  const salesCollectionSeries: Serie[] = [
    { label: "Ventas", color: "primary", values: salesSeries },
    { label: "Cobranza", color: "success", values: collectionSeries },
  ];
  const salesBarData: BarDato[] = salesByGroup
    .map((v) => ({ label: v.label, value: salesMetric === "usd" ? v.usd : v.unidades }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const salesMetricToggle = (
    <CapsuleToggle
      ariaLabel="Métrica de ventas"
      size="xs"
      value={salesMetric}
      onChange={setSalesMetric}
      className={SLEEK_TOGGLE_CLASS}
      options={[
        { value: "usd", label: "Monto" },
        { value: "unidades", label: "Unidades" },
      ]}
    />
  );

  const salesGroupToggle = (
    <CapsuleToggle
      ariaLabel="Agrupar ventas por"
      size="xs"
      value={salesGroup}
      onChange={setSalesGroup}
      className={SLEEK_TOGGLE_CLASS}
      options={[
        { value: "promotor", label: "Promotor" },
        { value: "supervisor", label: "Supervisor" },
      ]}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-14 z-20 -mx-4 border-b border-border/60 bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Indicadores
              </h1>
              <p className="text-xs text-muted tabular-nums">
                {isManagement ? "Negocio" : "Mi rendimiento"} · {periodLabel} (
                {formatDate(startDate)} – {formatDate(endDate)})
              </p>
            </div>

            <div className="overflow-x-auto pb-0.5 sm:overflow-visible sm:pb-0">
              <CapsuleToggle
                ariaLabel="Período"
                size="xs"
                className={`w-max ${SLEEK_TOGGLE_CLASS}`}
                value={preset}
                onChange={setPreset}
                options={[
                  ...KPI_PRESETS.map((p) => ({ value: p.key, label: p.label })),
                  { value: "personalizado" as PeriodPreset, label: "Rango" },
                ]}
              />
            </div>
          </div>

          {preset === "personalizado" ? (
            <div className="grid grid-cols-2 gap-2.5 sm:max-w-md">
              <FilterDateInput
                id="kpi-desde"
                label="Desde"
                value={fromDate}
                onChange={(next) => {
                  setFromDate(next);
                  if (next && toDate && next > toDate) setToDate(next);
                }}
              />
              <FilterDateInput
                id="kpi-hasta"
                label="Hasta"
                value={toDate}
                onChange={(next) => {
                  setToDate(next);
                  if (next && fromDate && next < fromDate) setFromDate(next);
                }}
              />
            </div>
          ) : null}

          {isManagement ? (
            <div className="overflow-x-auto pb-0.5 sm:overflow-visible sm:pb-0">
              <CapsuleToggle
                ariaLabel="Sección de indicadores"
                size="xs"
                value={domainTab}
                onChange={(val) => setDomainTab(val as KpiDomainTab)}
                options={[
                  { value: "resumen", label: "Resumen" },
                  { value: "cartera", label: "Cartera y mora" },
                  { value: "equipo", label: "Equipo y ventas" },
                ]}
                className={`w-max ${SLEEK_TOGGLE_CLASS}`}
              />
            </div>
          ) : null}
        </div>
      </div>

      {/* Priority alerts surfaced at top for fast decisions */}
      {!isManagement || domainTab === "resumen" ? (
        <section className="flex flex-col gap-2">
          <ActionableAlerts alertas={visibleAlerts} />
        </section>
      ) : null}

      {/* Compact shareable summary bar */}
      {!isManagement || domainTab === "resumen" ? (
        <ExecutiveSummaryCard
          role={user.role}
          periodLabel={periodLabel}
          dateRange={{ inicio: startDate, fin: endDate }}
          evaluatedDays={days.length}
          metrics={metrics}
          promoterSales={promoterSales}
          newAndReactivated={newAndReactivated}
          showBpp={showBpp}
          bppModeLabel={bppModeLabel}
          bppValue={bppValue}
          collectionIndex={collectionIndex}
          averageTicket={averageTicket}
          summaryText={summaryText}
          onDownload={downloadSummary}
        />
      ) : null}

      {/* Management Tab 1: Business Pulse */}
      {isManagement && domainTab === "resumen" ? (
        <section className="flex flex-col gap-3">
          <SectionLabel title="Pulso del negocio" />
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <KpiSummaryCard
              label="Ventas entregadas"
              value={formatRef(metrics.ventas)}
              info="Total facturado de los pedidos entregados en el período seleccionado. No incluye pedidos pendientes ni recargos por mora."
              trend={calculateDelta(metrics.ventas, previousMetrics.ventas)}
              secondary={`${formatNumber(metrics.unidadesDespachadas)} ${metrics.unidadesDespachadas === 1 ? "unidad" : "unidades"}`}
            />
            <KpiSummaryCard
              label="Cobranza total"
              value={formatRef(metrics.cobranza)}
              info="Dinero real que ingresó a caja o banco en este período (sin importar cuándo se entregó el pedido)."
              secondary={`${formatPercentage(metrics.efectividadCobranza)} de recuperación`}
              tone={metrics.efectividadCobranza >= 60 ? "success" : "neutral"}
            />
            <KpiSummaryCard
              label="Cartera vencida"
              value={formatRef(metrics.carteraVencida)}
              info="Saldo adeudado por clientes cuyo plazo de crédito ya venció al cierre del período. Incluye el recargo del 16% si superó 15 días de atraso."
              secondary={`${formatNumber(aging.pedidos)} pedidos al ${formatDate(periodCutoff)}`}
              tone={metrics.carteraVencida > 0 ? "danger" : "success"}
            />
            <KpiSummaryCard
              label="Clientes activos"
              value={formatNumber(metrics.clientesActivos)}
              info="Clientes que compraron en este período. Recompra = clientes con 2 o más pedidos. Reactivados = clientes que tenían más de 15 días sin comprar."
              secondary={`${formatPercentage(metrics.tasaRecompra)} recompra · +${formatNumber(newAndReactivated.reactivados)} reactivados`}
              tone={metrics.tasaRecompra >= 30 ? "success" : "neutral"}
            />
          </div>
        </section>
      ) : null}

      {/* Collection performance for orders delivered in the period */}
      {showBpp && (!isManagement || domainTab === "resumen") ? (
        <section className="flex flex-col gap-3">
          <SectionLabel
            title="Cobranza del período"
            info="Mide cuánto se ha cobrado de los pedidos entregados en estas fechas. Cobro por pedido = dinero cobrado ÷ pedidos entregados. Ticket promedio = valor promedio por pedido."
            infoLabel="Cómo se calcula la cobranza del período"
            action={
              <CapsuleToggle
                ariaLabel="Cálculo de cobranza"
                size="xs"
                value={bppMode}
                onChange={setBppMode}
                className={SLEEK_TOGGLE_CLASS}
                options={[
                  { value: "base", label: "Solo ventas" },
                  { value: "total", label: "Con recargos" },
                ]}
              />
            }
          />
          <p className="text-xs text-muted">
            Pedidos entregados del {formatDate(startDate)} al {formatDate(endDate)} · Fecha de
            evaluación: {formatDate(bpp.corte)}.
          </p>
          {isCohortOpen ? (
            <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">
              Período en curso: evaluado hasta hoy ({formatDate(TODAY_ISO)}). Incluye pedidos que
              aún están dentro de su plazo de crédito.
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <KpiSummaryCard
              label="Cobro por pedido"
              value={formatRef(bppValue)}
              size="lg"
              info="Dinero cobrado dividido entre los pedidos entregados. Indica cuánto efectivo real se ha recuperado por cada pedido despachado."
              secondary={`${formatRef(collectedBpp)} en ${formatNumber(bpp.pedidos)} pedidos`}
              tone={bppValue > 0 ? "success" : "neutral"}
            />
            <KpiSummaryCard
              label="Ticket promedio"
              value={formatRef(averageTicket)}
              info="Valor facturado dividido entre los pedidos despachados. Refleja el monto promedio de venta por pedido."
              secondary={`${formatRef(billedCohort)} en ${formatNumber(bpp.pedidos)} pedidos`}
            />
            <KpiSummaryCard
              label="Porcentaje cobrado"
              value={formatPercentage(collectionIndex)}
              info="Porcentaje del total vendido en este período que ya se logró cobrar."
              secondary={`${formatNumber(bpp.pedidos)} pedidos · ${formatNumber(bpp.clientes)} clientes`}
              tone={
                collectionIndex >= 80
                  ? "success"
                  : collectionIndex >= 50
                    ? "warning"
                    : "danger"
              }
            />
            <KpiSummaryCard
              label="Cobrado"
              value={formatRef(collectedBpp)}
              info="Total de dinero recuperado de los pedidos entregados en este período."
              secondary={`Por cobrar: ${formatRef(receivableBpp)}`}
              tone={receivableBpp > 0 ? "warning" : "success"}
            />
          </div>

          <CohortSummaryBlocks bpp={bpp} modo={bppMode} />
        </section>
      ) : null}

      {/* Non-management personal performance */}
      {!isManagement ? (
        <MyPerformanceSection
          role={user.role}
          bppMode={bppMode}
          onChangeBppMode={setBppMode}
          bppModeLabel={bppModeLabel}
          collectionIndex={collectionIndex}
          collectedBpp={collectedBpp}
          receivableBpp={receivableBpp}
          bpp={bpp}
          dispatchedUnits={metrics.unidadesDespachadas}
          periodCollection={metrics.cobranza}
          myPeriodPayments={myPeriodPayments}
          promoterSales={promoterSales}
          newAndReactivated={newAndReactivated}
          activeDaysCount={userActivityDays.size}
        />
      ) : null}

      {/* Management Tab 2: Portfolio, Aging & Risk (also visible to supervisor/cobrador) */}
      {showBpp && (!isManagement || domainTab === "cartera") ? (
        <>
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-2.5">
              <SectionLabel
                title="Antigüedad de deuda vencida"
                info="Muestra cuánto dinero está vencido y desde hace cuántos días. Incluye el recargo del 16% ya aplicado."
                infoLabel="Cómo leer la antigüedad de deuda"
              />
              <AgingDebtChart aging={aging} />
            </div>
            <div className="flex flex-col gap-2.5">
              <SectionLabel title="Cobros proyectados" />
              <ExpirationProjectionCard projection={projection7Days} />
            </div>
          </section>

          {preventiveAlerts.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <UpcomingExpirationsCard
                alerts={preventiveAlerts}
                getCustomerName={getCustomerName}
              />
            </section>
          ) : null}

          <OverdueByZoneCard
            orders={scopedOrders}
            customers={scopedCustomers}
            zones={zones}
            municipalities={municipalities}
            states={states}
            periodCutoff={periodCutoff}
          />

          <section className="flex flex-col gap-2.5">
            <PromoterDefaultCard
              promoters={promotersDefault}
              getProfileName={getProfileName}
            />
          </section>
        </>
      ) : null}

      {/* Management Tab 3: Team, Evolution & Payment Methods */}
      {!isPromoter && user.role !== "cobrador" && (!isManagement || domainTab === "equipo") ? (
        <section className="flex flex-col gap-3">
          <SectionLabel title="Evolución y ventas del equipo" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartSectionCard title="Ventas entregadas vs cobranza por día">
              <LineChart
                labels={dayLabels}
                series={salesCollectionSeries}
                formatValor={formatRef}
                ariaLabel="Ventas entregadas y cobranza por día"
              />
            </ChartSectionCard>
            {isManagement ? (
              <ChartSectionCard
                title={salesGroup === "promotor" ? "Ventas por promotor" : "Ventas por supervisor"}
                action={
                  <div className="flex max-w-full flex-wrap items-center justify-start sm:justify-end gap-1.5">
                    {salesGroupToggle}
                    {salesMetricToggle}
                  </div>
                }
              >
                {salesBarData.length > 0 ? (
                  <BarChart
                    data={salesBarData}
                    tone="primary"
                    formatValor={salesMetric === "usd" ? formatRef : formatNumber}
                    ariaLabel="Ventas entregadas por persona"
                  />
                ) : (
                  <p className="py-6 text-center text-sm text-muted">
                    Sin ventas entregadas en el período.
                  </p>
                )}
              </ChartSectionCard>
            ) : null}
          </div>
        </section>
      ) : null}

      {showBpp && (user.role === "supervisor" || (isManagement && domainTab === "equipo")) ? (
        <section className="flex flex-col gap-3">
          <SectionLabel
            title="Cobranza por responsable"
            info="Agrupa los pedidos del período por cobrador o supervisor asignado. % Cumplimiento = cobrado ÷ facturado × 100. Si aparece «Sin asignar», reasigna esos pedidos."
            infoLabel="Cómo leer la cobranza por responsable"
            action={
              isManagement ? (
                <CapsuleToggle
                  ariaLabel="Agrupar cobranza por"
                  size="xs"
                  value={dimension}
                  onChange={setDimension}
                  className={SLEEK_TOGGLE_CLASS}
                  options={[
                    { value: "cobrador", label: "Cobrador" },
                    { value: "supervisor", label: "Supervisor" },
                  ]}
                />
              ) : null
            }
          />
          <Card className="flex flex-col gap-2 p-4">
            <CohortAnalysisTable
              personas={bpp.personas}
              perfiles={profilesMap}
              dimension={dimension}
              modo={bppMode}
            />
          </Card>
        </section>
      ) : null}

      {!isPromoter && (!isManagement || domainTab === "equipo") ? (
        <section className="flex flex-col gap-3">
          <ChannelBreakdownCard payments={periodPayments} />
        </section>
      ) : null}

      {/* Non-management daily activity charts (no duplication for management) */}
      {!isManagement ? (
        <section className="flex flex-col gap-3">
          <SectionLabel title="Mi actividad diaria" />
          {user.role === "supervisor" ? (
            <ChartSectionCard title="Cobranza por día">
              <LineChart
                labels={dayLabels}
                series={[{ label: "Cobranza", color: "success", values: collectionSeries }]}
                formatValor={formatRef}
                ariaLabel="Cobranza por día"
              />
            </ChartSectionCard>
          ) : null}
          {user.role === "cobrador" ? (
            <ChartSectionCard title="Mis cobros por día">
              <LineChart
                labels={dayLabels}
                series={[
                  {
                    label: "Mis cobros",
                    color: "success",
                    values: sumByDay(
                      days,
                      myPeriodPayments.map((c) => ({ fecha: c.fecha_cobro, valor: c.monto_usd })),
                    ),
                  },
                ]}
                formatValor={formatRef}
                ariaLabel="Mis cobros por día"
              />
            </ChartSectionCard>
          ) : null}
          {user.role === "promotor" ? (
            <ChartSectionCard title="Pedidos captados por día">
              <BarChart
                data={dayLabels.map((label, i) => ({
                  label,
                  value:
                    sumByDay(
                      days,
                      scopedOrders
                        .filter((p) => isInDateRange(p.fecha_pedido, startDate, endDate))
                        .map((p) => ({ fecha: p.fecha_pedido, valor: 1 })),
                    )[i] ?? 0,
                }))}
                tone="primary"
                formatValor={formatNumber}
                ariaLabel="Pedidos captados por día"
              />
            </ChartSectionCard>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

export default function KpisPage() {
  return (
    <RoleGuard roles={["promotor", "supervisor", "cobrador", "admin", "owner"]}>
      <KpisContent />
    </RoleGuard>
  );
}
