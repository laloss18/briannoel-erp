"use client";

import dynamic from "next/dynamic";
import {
  CheckSquare,
  CreditCard,
  Printer,
  Search,
  SlidersHorizontal,
  Square,
  Wallet,
  X,
} from "lucide-react";
import { PaymentCard } from "@/components/payments/payment-card";
import { CashCloseSummary } from "@/components/payments/cash-close-summary";
import { BatchReconciliationBar } from "@/components/payments/batch-reconciliation-bar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { formatNumber } from "@/lib/utils/format";
import { METODO_PAGO_LABELS } from "@/lib/utils/labels";
import { canRegisterCustomerPayment } from "@/lib/domain/permissions";
import { getCollectedByUserId } from "@/lib/domain/payments";
import {
  INITIAL_PAYMENT_FILTERS,
  usePaymentsPage,
  type PaymentFilters,
} from "@/lib/hooks/use-payments-page";

const PaymentForm = dynamic(
  () => import("@/components/payments/payment-form").then((m) => m.PaymentForm),
  { ssr: false, loading: () => <div className="flex h-40 items-center justify-center"><Spinner /></div> },
);
const ReceiptModal = dynamic(
  () => import("@/components/payments/receipt-modal").then((m) => m.ReceiptModal),
  { ssr: false },
);
const BatchVerificationModal = dynamic(
  () => import("@/components/payments/batch-verification-modal").then((m) => m.BatchVerificationModal),
  { ssr: false },
);
const PortfolioPdfModal = dynamic(
  () => import("@/components/payments/portfolio-pdf-modal").then((m) => m.PortfolioPdfModal),
  { ssr: false },
);

export default function CobrosPage() {
  const {
    user,
    formatRef,
    currentExchangeRate,
    orders,
    customers,
    customersMap,
    payments,
    profiles,
    zones,
    visibleOrders,
    collectibleOrders,
    usedBanks,
    visiblePayments,
    paginatedPayments,
    hasMorePayments,
    remainingPaymentsCount,
    loadMorePayments,
    paymentsSentinelRef,
    getCustomerName,
    getProfileName,
    portfolioPdfOpen,
    setPortfolioPdfOpen,
    modalOpen,
    setModalOpen,
    initialOrderId,
    openNewPaymentModal,
    paymentToEdit,
    setPaymentToEdit,
    paymentForReceipt,
    setPaymentForReceipt,
    searchText,
    updateSearch,
    filters,
    setFilters,
    setFilter,
    removeChip,
    activeChips,
    hasActiveFilters,
    filtersModalOpen,
    setFiltersModalOpen,
    paymentToDelete,
    setPaymentToDelete,
    deleting,
    confirmDelete,
    selectionMode,
    toggleSelectionMode,
    selectedIds,
    togglePaymentSelection,
    selectVisiblePendingPayments,
    deselectAllPayments,
    batchConfirmModalOpen,
    setBatchConfirmModalOpen,
    processingBatch,
    executeBatchVerification,
    totalSelectedUsd,
    reconciliationPeriod,
    setReconciliationPeriod,
    reconciliationRange,
    setCustomRange,
    reconciliationSummary,
    canVerifyPayments,
    buildPaymentActions,
    toggleVerified,
    refreshData,
  } = usePaymentsPage();

  if (!user) return <LoadingScreen />;

  if (!canRegisterCustomerPayment(user.role)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Cobros" />
        <EmptyState
          icon={Wallet}
          title="No tienes acceso"
          description="Los cobros los registran el supervisor y el cobrador."
        />
      </div>
    );
  }

  if (orders === null) return <LoadingScreen label="Cargando cobros…" />;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Cobros"
        subtitle="Historial de pagos registrados"
        action={
          <div className="hidden md:flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPortfolioPdfOpen(true)}
              className="gap-1.5 font-semibold shadow-xs"
            >
              <Printer className="h-4 w-4" aria-hidden />
              Hoja de Ruta PDF
            </Button>
            <Button size="sm" onClick={() => openNewPaymentModal()} disabled={collectibleOrders.length === 0}>
              <CreditCard className="h-4 w-4" aria-hidden />
              Registrar cobro
            </Button>
          </div>
        }
      />

      {canVerifyPayments ? (
        <CashCloseSummary
          summary={reconciliationSummary}
          period={reconciliationPeriod}
          onChangePeriod={setReconciliationPeriod}
          dateRange={reconciliationRange}
          onChangeDateRange={setCustomRange}
          onFilterPending={() => setFilter("verificado", "no")}
        />
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input
                value={searchText}
                onChange={(e) => updateSearch(e.target.value)}
                placeholder="Cliente, cédula o teléfono"
                className="pl-9"
                aria-label="Buscar cobros"
              />
            </div>
            <Button
              variant={hasActiveFilters ? "primary" : "secondary"}
              onClick={() => setFiltersModalOpen(true)}
              className="shrink-0"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filtros
              {hasActiveFilters ? (
                <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-surface">
                  {activeChips.length}
                </span>
              ) : null}
            </Button>
          </div>

          {hasActiveFilters ? (
            <div className="flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <Button
                  key={chip.key}
                  type="button"
                  variant="secondary"
                  size="compact"
                  onClick={() => removeChip(chip.key)}
                  className="rounded-full px-3 py-1 text-xs font-semibold gap-1 min-h-[36px]"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5 text-muted" aria-hidden />
                </Button>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="compact"
                onClick={() => setFilters(INITIAL_PAYMENT_FILTERS)}
                className="rounded-full px-3 text-xs font-bold text-primary min-h-[36px]"
              >
                Limpiar
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-muted">Cobros recientes</h2>
            <span className="text-xs text-muted">
              {formatNumber(visiblePayments.length)} {visiblePayments.length === 1 ? "cobro" : "cobros"}
            </span>
          </div>

          {canVerifyPayments && visiblePayments.length > 0 ? (
            <div className="flex items-center gap-1.5 ml-auto">
              {selectionMode ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={selectVisiblePendingPayments}
                  className="min-h-[44px] text-xs font-semibold text-primary hover:bg-primary-soft active:scale-[0.98]"
                >
                  Marcar pendientes
                </Button>
              ) : null}

              <Button
                type="button"
                variant={selectionMode ? "primary" : "secondary"}
                size="sm"
                onClick={toggleSelectionMode}
                className="min-h-[44px] text-xs font-semibold gap-1.5 active:scale-[0.98]"
              >
                {selectionMode ? (
                  <>
                    <CheckSquare className="h-4 w-4" aria-hidden />
                    <span>Listo</span>
                  </>
                ) : (
                  <>
                    <Square className="h-4 w-4" aria-hidden />
                    <span>Seleccionar</span>
                  </>
                )}
              </Button>
            </div>
          ) : null}
        </div>

        {visiblePayments.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={hasActiveFilters || searchText ? "Sin resultados" : "Sin cobros registrados"}
            description={
              hasActiveFilters || searchText
                ? "Prueba con otra búsqueda o quita alguno de los filtros."
                : "Los cobros que registres aparecerán aquí."
            }
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {paginatedPayments.map((c) => (
                <li key={c.id}>
                  <PaymentCard
                    payment={c}
                    customerName={getCustomerName(c.cliente_id)}
                    getProfileName={getProfileName}
                    menuItems={buildPaymentActions(c)}
                    canVerify={canVerifyPayments}
                    selectionMode={selectionMode}
                    selected={selectedIds.has(c.id)}
                    onToggleSelect={togglePaymentSelection}
                    onToggleVerified={(payment) => void toggleVerified(payment)}
                    onViewReceipt={(payment) => setPaymentForReceipt(payment)}
                  />
                </li>
              ))}
            </ul>
            {hasMorePayments ? (
              <div ref={paymentsSentinelRef} className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={loadMorePayments}
                >
                  Mostrar más cobros ({formatNumber(remainingPaymentsCount)} restantes)
                </Button>
              </div>
            ) : null}
          </>
        )}
      </section>

      <SheetDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Cobro"
        headerExtra={
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Cobro</span>
          </div>
        }
      >
        <PaymentForm
          orders={collectibleOrders}
          initialOrderId={initialOrderId}
          getCustomerName={getCustomerName}
          onSaved={() => {
            setModalOpen(false);
            void refreshData();
          }}
        />
      </SheetDrawer>

      <SheetDrawer
        open={Boolean(paymentToEdit)}
        onClose={() => setPaymentToEdit(null)}
        title="Editar Cobro"
        headerExtra={
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black">
            <span>Edición</span>
          </div>
        }
      >
        {paymentToEdit ? (
          <PaymentForm
            orders={orders ?? []}
            initialPayment={paymentToEdit}
            getCustomerName={getCustomerName}
            onSaved={() => {
              setPaymentToEdit(null);
              void refreshData();
            }}
            onCancel={() => setPaymentToEdit(null)}
          />
        ) : null}
      </SheetDrawer>

      <Modal
        open={filtersModalOpen}
        titulo="Filtros de cobros"
        onClose={() => setFiltersModalOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="fc-desde">
              <Input
                id="fc-desde"
                type="date"
                value={filters.desde}
                onChange={(e) => setFilter("desde", e.target.value)}
              />
            </Field>
            <Field label="Hasta" htmlFor="fc-hasta">
              <Input
                id="fc-hasta"
                type="date"
                value={filters.hasta}
                onChange={(e) => setFilter("hasta", e.target.value)}
              />
            </Field>
          </div>

          <Field label="Banco emisor" htmlFor="fc-banco">
            <Select id="fc-banco" value={filters.banco} onChange={(e) => setFilter("banco", e.target.value)}>
              <option value="">Todos los bancos</option>
              {usedBanks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Método de pago" htmlFor="fc-metodo">
            <Select id="fc-metodo" value={filters.metodo} onChange={(e) => setFilter("metodo", e.target.value)}>
              <option value="">Todos los métodos</option>
              {Object.entries(METODO_PAGO_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Referencia" htmlFor="fc-referencia">
              <Input
                id="fc-referencia"
                inputMode="numeric"
                value={filters.referencia}
                onChange={(e) => setFilter("referencia", e.target.value)}
                placeholder="Nro. transacción"
              />
            </Field>
            <Field label="Verificación" htmlFor="fc-verificado">
              <Select
                id="fc-verificado"
                value={filters.verificado}
                onChange={(e) => setFilter("verificado", e.target.value as PaymentFilters["verificado"])}
              >
                <option value="">Todas</option>
                <option value="si">Verificados</option>
                <option value="no">Sin verificar</option>
              </Select>
            </Field>
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setFilters(INITIAL_PAYMENT_FILTERS)}
              disabled={!hasActiveFilters}
            >
              Limpiar filtros
            </Button>
            <Button className="flex-[2]" onClick={() => setFiltersModalOpen(false)}>
              Ver {formatNumber(visiblePayments.length)} cobros
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(paymentToDelete)}
        titulo="Eliminar cobro"
        onClose={() => setPaymentToDelete(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el cobro de{" "}
            <span className="font-semibold">{getCustomerName(paymentToDelete?.cliente_id ?? "")}</span> por{" "}
            <span className="font-semibold">{formatRef(paymentToDelete?.monto_usd ?? 0)}</span>. El saldo del
            pedido se recalculará.
          </p>
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setPaymentToDelete(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button variant="danger" className="flex-1" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Spinner className="h-5 w-5" /> : null}
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>

      {paymentForReceipt ? (
        <ReceiptModal
          isOpen={Boolean(paymentForReceipt)}
          onClose={() => setPaymentForReceipt(null)}
          payment={paymentForReceipt}
          customer={paymentForReceipt ? customersMap.get(paymentForReceipt.cliente_id) : null}
          order={
            paymentForReceipt && orders
              ? orders.find((p) => p.id === paymentForReceipt.pedido_id)
              : null
          }
          collectorName={
            paymentForReceipt ? getProfileName(getCollectedByUserId(paymentForReceipt)) : undefined
          }
        />
      ) : null}

      {portfolioPdfOpen ? (
        <PortfolioPdfModal
          open={portfolioPdfOpen}
          onClose={() => setPortfolioPdfOpen(false)}
          orders={visibleOrders}
          customers={customers}
          zones={zones}
          payments={payments}
          profiles={profiles}
          currentExchangeRate={currentExchangeRate}
          defaultCollectorId={user?.role === "cobrador" ? user.id : null}
        />
      ) : null}

      {canVerifyPayments ? (
        <>
          <BatchReconciliationBar
            selectedCount={selectedIds.size}
            totalSelectedUsd={totalSelectedUsd}
            processing={processingBatch}
            onVerify={() => setBatchConfirmModalOpen(true)}
            onDeselectAll={deselectAllPayments}
          />

          {batchConfirmModalOpen ? (
            <BatchVerificationModal
              open={batchConfirmModalOpen}
              count={selectedIds.size}
              totalUsd={totalSelectedUsd}
              processing={processingBatch}
              onConfirm={() => void executeBatchVerification()}
              onClose={() => setBatchConfirmModalOpen(false)}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
