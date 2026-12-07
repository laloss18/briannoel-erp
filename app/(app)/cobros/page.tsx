"use client";

import dynamic from "next/dynamic";
import {
  CheckSquare,
  CreditCard,
  Printer,
  Wallet,
} from "lucide-react";
import { PaymentCard } from "@/components/payments/payment-card";
import { CashCloseSummary } from "@/components/payments/cash-close-summary";
import { BatchReconciliationBar } from "@/components/payments/batch-reconciliation-bar";
import { CardMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { DataLedgerTable } from "@/components/ui/data-ledger-table";
import { FilterSearchBar } from "@/components/ui/filter-search-bar";
import { ActiveFilterChipsBar } from "@/components/ui/active-filter-chips-bar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import {
  ViewModeToggle,
  useResponsiveViewMode,
} from "@/components/ui/view-mode-toggle";
import { formatDate, formatNumber, formatUsd } from "@/lib/utils/format";
import { METODO_PAGO_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/utils/labels";
import { formatOrderNumber, formatShortId } from "@/lib/domain/orders";
import { canRegisterCustomerPayment } from "@/lib/domain/permissions";
import { getCollectedByUserId } from "@/lib/domain/payments";
import type { Payment } from "@/types";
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
const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);
const SheetDrawer = dynamic(
  () => import("@/components/ui/sheet-drawer").then((m) => m.SheetDrawer),
  { ssr: false },
);

export default function CobrosPage() {
  const { viewMode, effectiveMode, setViewMode } = useResponsiveViewMode("cards");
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
    startSelectionWithPayment,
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
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPortfolioPdfOpen(true)}
              className="gap-1.5 font-semibold shadow-none border border-border"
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
          <FilterSearchBar
            value={searchText}
            onChange={updateSearch}
            placeholder="Cliente, cédula o teléfono"
            searchAriaLabel="Buscar cobros"
            onOpenFilters={() => setFiltersModalOpen(true)}
            activeFilterCount={activeChips.length}
          />

          <ActiveFilterChipsBar
            chips={activeChips.map((chip) => ({
              key: chip.key,
              label: chip.label,
              onRemove: () => removeChip(chip.key),
            }))}
            onClearAll={() => setFilters(INITIAL_PAYMENT_FILTERS)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-muted">Cobros recientes</h2>
            <span className="text-xs text-muted">
              {formatNumber(visiblePayments.length)} {visiblePayments.length === 1 ? "cobro" : "cobros"}
            </span>
          </div>

          {canVerifyPayments && visiblePayments.length > 0 && selectionMode ? (
            <div className="flex items-center gap-1.5 ml-auto">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={selectVisiblePendingPayments}
                className="min-h-[44px] text-xs font-semibold text-primary hover:bg-primary-soft active:scale-[0.98]"
              >
                Marcar pendientes
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={toggleSelectionMode}
                className="min-h-[44px] text-xs font-semibold gap-1.5 active:scale-[0.98]"
              >
                <CheckSquare className="h-4 w-4" aria-hidden />
                <span>Listo</span>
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
            {effectiveMode === "table" ? (
              <DataLedgerTable<Payment>
                ariaLabel="Tabla de cobros"
                rows={paginatedPayments}
                getRowKey={(c) => c.id}
                isRowSelected={(c) => selectedIds.has(c.id)}
                onRowClick={(c) => {
                  if (selectionMode) {
                    togglePaymentSelection(c);
                  } else {
                    setPaymentForReceipt(c);
                  }
                }}
                columns={[
                  {
                    key: "recibo",
                    header: "Recibo",
                    render: (c) => (
                      <span className="font-mono tabular-nums font-bold text-foreground">
                        {c.numero_recibo || `REC-${formatShortId(c.id)}`}
                      </span>
                    ),
                  },
                  {
                    key: "cliente",
                    header: "Cliente",
                    render: (c) => (
                      <span className="font-semibold text-foreground">
                        {getCustomerName(c.cliente_id)}
                      </span>
                    ),
                  },
                  {
                    key: "fecha",
                    header: "Fecha",
                    render: (c) => (
                      <span className="font-mono tabular-nums text-muted">
                        {formatDate(c.fecha_cobro)}
                      </span>
                    ),
                  },
                  {
                    key: "metodo",
                    header: "Método / Ref",
                    render: (c) => (
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground">
                          {PAYMENT_METHOD_LABELS[c.metodo_pago]}
                        </span>
                        {c.numero_transaccion ? (
                          <span className="font-mono tabular-nums text-xs text-muted">
                            Ref: {c.numero_transaccion}
                          </span>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    key: "estado",
                    header: "Estado",
                    render: (c) =>
                      c.verificado ? (
                        <Badge tone="success">Verificado</Badge>
                      ) : (
                        <Badge tone="warning">Sin verificar</Badge>
                      ),
                  },
                  {
                    key: "monto",
                    header: "Monto USD",
                    align: "right",
                    render: (c) => (
                      <span className="font-mono tabular-nums font-bold text-foreground">
                        {formatUsd(c.monto_usd)}
                      </span>
                    ),
                  },
                  {
                    key: "acciones",
                    header: "Acción",
                    align: "right",
                    render: (c) => (
                      <div className="flex items-center justify-end gap-1.5">
                        {canVerifyPayments ? (
                          <Button
                            size="compact"
                            variant={c.verificado ? "secondary" : "success"}
                            onClick={() => void toggleVerified(c)}
                          >
                            {c.verificado ? "Desmarcar" : "Verificar"}
                          </Button>
                        ) : null}
                        <Button
                          size="compact"
                          variant="secondary"
                          onClick={() => setPaymentForReceipt(c)}
                        >
                          Recibo
                        </Button>
                        <CardMenu items={buildPaymentActions(c)} />
                      </div>
                    ),
                  },
                ]}
              />
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {paginatedPayments.map((c) => {
                  const linkedOrder = orders?.find((o) => o.id === c.pedido_id);
                  return (
                    <li key={c.id}>
                      <PaymentCard
                        payment={c}
                        customerName={getCustomerName(c.cliente_id)}
                        orderLabel={linkedOrder ? formatOrderNumber(linkedOrder) : undefined}
                        getProfileName={getProfileName}
                        menuItems={buildPaymentActions(c)}
                        canVerify={canVerifyPayments}
                        selectionMode={selectionMode}
                        selected={selectedIds.has(c.id)}
                        onLongPress={canVerifyPayments ? startSelectionWithPayment : undefined}
                        onToggleSelect={togglePaymentSelection}
                        onToggleVerified={(payment) => void toggleVerified(payment)}
                        onViewReceipt={(payment) => setPaymentForReceipt(payment)}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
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
          <Badge tone="warning" size="sm">
            Edición
          </Badge>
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
        title="Filtros de cobros"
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
        title="Eliminar cobro"
        onClose={() => setPaymentToDelete(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el cobro de{" "}
            <span className="font-semibold">{getCustomerName(paymentToDelete?.cliente_id ?? "")}</span> por{" "}
            <span className="font-semibold font-mono tabular-nums">{formatRef(paymentToDelete?.monto_usd ?? 0)}</span>. El saldo del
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
