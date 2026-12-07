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
import { Field } from "@/components/ui/field";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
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
  { ssr: false, loading: () => <div className="h-48 rounded-2xl bg-surface-muted/50 animate-pulse" /> },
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
    <Card className="flex flex-col gap-2 p-4">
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
    currencyRef,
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
        <PageHeader title="KPIs" subtitle="Cargando métricas y análisis…" />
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
      value={salesMetric}
      onChange={setSalesMetric}
      className="[&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
      options={[
        { value: "usd", label: "USD" },
        { value: "unidades", label: "Unidades" },
      ]}
    />
  );

  const salesGroupToggle = (
    <CapsuleToggle
      ariaLabel="Agrupar ventas por"
      value={salesGroup}
      onChange={setSalesGroup}
      className="[&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
      options={[
        { value: "promotor", label: "Promotor" },
        { value: "supervisor", label: "Supervisor" },
      ]}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="KPIs"
        subtitle={`${isManagement ? "Negocio" : "Mi desempeño"} · ${periodLabel} (${formatDate(startDate)} – ${formatDate(endDate)})`}
      />

      <div className="flex flex-col gap-3">
        <CapsuleToggle
          ariaLabel="Período"
          className="self-start [&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
          value={preset}
          onChange={setPreset}
          options={[
            ...KPI_PRESETS.map((p) => ({ value: p.key, label: p.label })),
            { value: "personalizado" as PeriodPreset, label: "Rango" },
          ]}
        />

        {preset === "personalizado" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="kpi-desde">
              <Input
                id="kpi-desde"
                type="date"
                value={fromDate}
                max={toDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </Field>
            <Field label="Hasta" htmlFor="kpi-hasta">
              <Input
                id="kpi-hasta"
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </Field>
          </div>
        ) : null}

        {isManagement ? (
          <div className="w-full sm:w-auto">
            <CapsuleToggle
              size="md"
              value={domainTab}
              onChange={(val) => setDomainTab(val as KpiDomainTab)}
              options={[
                { value: "resumen", label: "Resumen & BPP" },
                { value: "cartera", label: "Mora & Proyecciones" },
                { value: "equipo", label: "Equipo & Canales" },
              ]}
              className="self-start [&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
            />
          </div>
        ) : null}
      </div>

      {isManagement ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Resumen del negocio</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiSummaryCard
              label="Ventas entregadas"
              value={formatRef(metrics.ventas)}
              info="Total facturado en moneda de referencia de los pedidos entregados con éxito durante el período seleccionado. No incluye pedidos pendientes ni recargos por mora."
              trend={calculateDelta(metrics.ventas, previousMetrics.ventas)}
              secondary={`${formatNumber(metrics.unidadesDespachadas)} ${metrics.unidadesDespachadas === 1 ? "unidad despachada" : "unidades despachadas"}`}
            />
            <KpiSummaryCard
              label="Cobranza efectiva"
              value={formatRef(metrics.cobranza)}
              info="Dinero real que ingresó a caja o cuenta bancaria en este período (sin importar la fecha en que se despachó el pedido)."
              secondary={`${formatPercentage(metrics.efectividadCobranza)} de cobro sobre la deuda vencida`}
              tone={metrics.efectividadCobranza >= 60 ? "success" : "neutral"}
            />
            <KpiSummaryCard
              label="Cartera vencida"
              value={formatRef(metrics.carteraVencida)}
              info="Saldo adeudado por clientes cuyo plazo de crédito ya expiró al cierre del período. Incluye el recargo de mora del 16% si ya superó los 15 días de atraso."
              secondary={`${formatNumber(aging.pedidos)} pedidos vencidos al ${formatDate(periodCutoff)}`}
              tone={metrics.carteraVencida > 0 ? "danger" : "success"}
            />
            <KpiSummaryCard
              label="Frecuencia de clientes"
              value={`${formatNumber(metrics.clientesActivos)} activos`}
              info="Clientes que compraron en este período. Recompra = porcentaje que realizó 2 o más pedidos. Reactivados = clientes antiguos que tenían más de 15 días inactivos y volvieron a comprar."
              secondary={`${formatPercentage(metrics.tasaRecompra)} recompra · ${formatNumber(newAndReactivated.reactivados)} reactivados (>15d)`}
              tone={metrics.tasaRecompra >= 30 ? "success" : "neutral"}
            />
          </div>
        </section>
      ) : null}

      {showBpp && (!isManagement || domainTab === "resumen") ? (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <h2 className="text-lg font-semibold text-foreground">
                  Índice de recaudación por cohorte
                </h2>
                <InfoHint
                  texto="Mide el desempeño de cobro de los pedidos entregados en estas fechas. Índice = porcentaje de la venta que ya ingresó a caja. BPP = recaudación promedio obtenida por cada pedido despachado. Ticket promedio = valor comercial medio por pedido."
                  label="Cómo se calcula el índice de recaudación"
                />
              </div>
              <CapsuleToggle
                ariaLabel="Cálculo de recaudación"
                value={bppMode}
                onChange={setBppMode}
                className="[&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
                options={[
                  { value: "base", label: "Sin recargos" },
                  { value: "total", label: "Con recargos" },
                ]}
              />
            </div>
            <p className="text-sm text-muted">
              Cohorte de pedidos entregados del {formatDate(startDate)} al {formatDate(endDate)}. Corte de cobranza:{" "}
              {formatDate(bpp.corte)}.
            </p>
            {isCohortOpen ? (
              <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">
                Cohorte abierta: el corte se calculó hasta hoy ({formatDate(TODAY_ISO)}). Los pagos posteriores no cambian este índice.
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiSummaryCard
                label="BPP (Cobranza/pedido)"
                value={formatRef(bppValue)}
                size="lg"
                info="Dinero cobrado dividido entre los pedidos entregados. Indica cuánto efectivo real ha recuperado la empresa por cada pedido despachado."
                secondary={`${formatRef(collectedBpp)} cobrados en ${formatNumber(bpp.pedidos)} pedidos`}
                tone={bppValue > 0 ? "success" : "neutral"}
              />
              <KpiSummaryCard
                label="Ticket promedio"
                value={formatRef(averageTicket)}
                info="Valor facturado dividido entre los pedidos despachados. Refleja el monto promedio de venta por despacho."
                secondary={`${formatRef(billedCohort)} facturados en ${formatNumber(bpp.pedidos)} pedidos`}
              />
              <KpiSummaryCard
                label="Índice de recaudación"
                value={formatPercentage(collectionIndex)}
                info="Porcentaje del total vendido en este grupo que ya se logró cobrar hasta la fecha de corte. Evalúa la efectividad de cobranza del lote."
                secondary={`${formatNumber(bpp.pedidos)} pedidos · ${formatNumber(bpp.clientes)} clientes · ${bppModeLabel.toLowerCase()}`}
                tone={
                  collectionIndex >= 80
                    ? "success"
                    : collectionIndex >= 50
                      ? "warning"
                      : "danger"
                }
              />
              <KpiSummaryCard
                label="Cobrado al corte"
                value={formatRef(collectedBpp)}
                info="Total de dinero recuperado de este lote de pedidos hasta la fecha límite establecida."
                secondary={`Pendiente: ${formatRef(receivableBpp)}`}
                tone={receivableBpp > 0 ? "warning" : "success"}
              />
            </div>

            <CohortSummaryBlocks bpp={bpp} modo={bppMode} />
          </section>

          {isManagement || user.role === "supervisor" ? (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <h2 className="text-lg font-semibold text-foreground">Cobranza por responsable</h2>
                  <InfoHint
                    texto="Cada fila agrupa los pedidos de la cohorte por cobrador o supervisor asignado. % Cumplimiento = cobrado ÷ facturado × 100. Si aparece «Sin asignar», reasigna esos pedidos para que tengan responsable."
                    label="Cómo leer la cobranza por responsable"
                  />
                </div>
                {isManagement ? (
                  <CapsuleToggle
                    ariaLabel="Agrupar cobranza por"
                    value={dimension}
                    onChange={setDimension}
                    className="[&_button]:min-h-[44px] sm:[&_button]:min-h-[36px]"
                    options={[
                      { value: "cobrador", label: "Cobrador" },
                      { value: "supervisor", label: "Supervisor" },
                    ]}
                  />
                ) : null}
              </div>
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
        </>
      ) : null}

      {showBpp && (!isManagement || domainTab === "cartera") ? (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-1">
              <h2 className="text-lg font-semibold text-foreground">Antigüedad de la deuda</h2>
              <InfoHint
                texto="Muestra cuánto dinero está vencido y desde hace cuánto al cierre del rango. Los tramos se colorean de menor a mayor riesgo: 0–15, 16–30, 31–60 y más de 60 días. Incluye el recargo ya aplicado."
                label="Cómo leer la antigüedad"
              />
            </div>
            <p className="text-sm text-muted">
              Saldo vencido al {formatDate(periodCutoff)}, agrupado por tiempo desde el vencimiento.
            </p>
            <AgingDebtChart aging={aging} />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ExpirationProjectionCard projection={projection7Days} />
            <PromoterDefaultCard
              promoters={promotersDefault}
              getProfileName={getProfileName}
            />
          </section>
        </>
      ) : null}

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

      {!isManagement || domainTab === "resumen" ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Resumen ejecutivo</h2>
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
        </section>
      ) : null}

      {!isPromoter && (!isManagement || domainTab === "equipo") ? (
        <section className="flex flex-col gap-3">
          <ChannelBreakdownCard payments={periodPayments} />
        </section>
      ) : null}

      {!isPromoter && user.role !== "cobrador" && (!isManagement || domainTab === "equipo") ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Evolución</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartSectionCard title="Ventas entregadas y cobranza por día">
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

      {!isPromoter && (!isManagement || domainTab === "resumen" || domainTab === "cartera") ? (
        <OverdueByZoneCard
          orders={scopedOrders}
          customers={scopedCustomers}
          zones={zones}
          municipalities={municipalities}
          states={states}
          periodCutoff={periodCutoff}
        />
      ) : null}

      {!isManagement || domainTab === "equipo" ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Mi actividad</h2>
          {isManagement ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartSectionCard title={`Ventas despachadas por día (${currencyRef})`}>
                <LineChart
                  labels={dayLabels}
                  series={[{ label: "Ventas despachadas", color: "primary", values: salesSeries }]}
                  formatValor={formatRef}
                  ariaLabel="Ventas despachadas por día"
                />
              </ChartSectionCard>
              <ChartSectionCard title={`Cobranza recaudada por día (${currencyRef})`}>
                <LineChart
                  labels={dayLabels}
                  series={[{ label: "Cobranza total", color: "success", values: collectionSeries }]}
                  formatValor={formatRef}
                  ariaLabel="Cobranza recaudada por día"
                />
              </ChartSectionCard>
            </div>
          ) : null}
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

      {!isPromoter && preventiveAlerts.length > 0 && (!isManagement || domainTab === "cartera") ? (
        <section className="flex flex-col gap-3">
          <UpcomingExpirationsCard
            alerts={preventiveAlerts}
            getCustomerName={getCustomerName}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-1">
          <h2 className="text-lg font-semibold text-foreground">Acciones recomendadas</h2>
          <InfoHint
            texto="Cada alerta abre la pantalla donde puedes resolverla: pedidos morosos, cobros por verificar, clientes sin pedidos recientes o pedidos sin cobrador asignado."
            label="Qué significan las alertas"
          />
        </div>
        <ActionableAlerts alertas={visibleAlerts} />
      </section>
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
