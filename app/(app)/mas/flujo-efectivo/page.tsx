"use client";

import dynamic from "next/dynamic";
import {
  ArrowLeftRight,
  Building2,
  Plus,
  RotateCcw,
  Tag,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AccountBalancesCards } from "@/components/cashflow/account-balances-cards";
import { MovementList } from "@/components/cashflow/movement-list";
import { PayablesSection } from "@/components/cashflow/payables-section";
import { useSession } from "@/lib/session/session-provider";
import { useCashFlowPage } from "@/lib/hooks/use-cashflow-page";

const NewExpenseModal = dynamic(
  () => import("@/components/cashflow/new-expense-modal").then((m) => m.NewExpenseModal),
  { ssr: false },
);
const TransferModal = dynamic(
  () => import("@/components/cashflow/transfer-modal").then((m) => m.TransferModal),
  { ssr: false },
);
const MovementReviewModal = dynamic(
  () => import("@/components/cashflow/movement-review-modal").then((m) => m.MovementReviewModal),
  { ssr: false },
);
const AccountModal = dynamic(
  () => import("@/components/cashflow/account-modal").then((m) => m.AccountModal),
  { ssr: false },
);
const CategoriesManagerModal = dynamic(
  () => import("@/components/cashflow/categories-manager-modal").then((m) => m.CategoriesManagerModal),
  { ssr: false },
);
const RefundModal = dynamic(
  () => import("@/components/cashflow/refund-modal").then((m) => m.RefundModal),
  { ssr: false },
);
const PayableModal = dynamic(
  () => import("@/components/cashflow/payable-modal").then((m) => m.PayableModal),
  { ssr: false },
);
const SupplierModal = dynamic(
  () => import("@/components/cashflow/supplier-modal").then((m) => m.SupplierModal),
  { ssr: false },
);
const SupplierPaymentModal = dynamic(
  () => import("@/components/cashflow/supplier-payment-modal").then((m) => m.SupplierPaymentModal),
  { ssr: false },
);

export default function FlujoEfectivoPage() {
  const { user } = useSession();

  const {
    subTab,
    setSubTab,
    accounts,
    movements,
    categories,
    suppliers,
    payables,
    clients,
    orders,
    profiles,
    exchangeRate,
    isLoading,
    selectedAccountId,
    setSelectedAccountId,
    activeMovementTab,
    setActiveMovementTab,
    showExpenseModal,
    setShowExpenseModal,
    showTransferModal,
    setShowTransferModal,
    showAccountModal,
    setShowAccountModal,
    editingAccount,
    setEditingAccount,
    showCategoriesModal,
    setShowCategoriesModal,
    showRefundModal,
    setShowRefundModal,
    showSupplierModal,
    setShowSupplierModal,
    showPayableModal,
    setShowPayableModal,
    payingPayable,
    setPayingPayable,
    reviewMovement,
    setReviewMovement,
    canApprove,
    isSupervisorOnly,
    summary,
    displayedMovements,
    handleCreateExpense,
    handleTransfer,
    handleCreateAccount,
    handleUpdateAccount,
    handleCreateCategory,
    handleUpdateCategory,
    handleCreateSupplier,
    handleCreatePayable,
    handleSupplierPayment,
    handleRefundCustomer,
    handleRefundExpense,
    handleApprove,
    handleReject,
  } = useCashFlowPage(user);

  if (!user) return null;

  return (
    <div className="flex flex-col gap-5 sm:gap-6 max-w-6xl mx-auto pb-28">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground">
            Flujo de Efectivo
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Gestión multi-caja, tesorería, cuentas por pagar y egresos operativos.
          </p>
        </div>

        <div className="hidden md:flex flex-col sm:flex-row sm:items-center gap-2">
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowExpenseModal(true)}
            className="w-full sm:w-auto h-11 sm:h-9 gap-2 text-sm sm:text-xs font-bold shadow-sm rounded-xl justify-center"
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span>Registrar Gasto</span>
          </Button>

          {canApprove && (
            <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowTransferModal(true)}
                className="h-9 w-full sm:w-auto gap-1.5 text-xs font-semibold rounded-xl justify-center px-2.5"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                <span>Traspaso</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowRefundModal(true)}
                className="h-9 w-full sm:w-auto gap-1.5 text-xs font-semibold rounded-xl justify-center px-2.5"
              >
                <RotateCcw className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                <span>Reembolso</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowCategoriesModal(true)}
                className="h-9 w-full sm:w-auto gap-1.5 text-xs font-semibold rounded-xl justify-center px-2.5"
              >
                <Tag className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
                <span>Categorías</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-surface-muted/70 border border-border/80">
        <button
          type="button"
          onClick={() => setSubTab("tesoreria")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            subTab === "tesoreria"
              ? "bg-surface text-foreground shadow-soft ring-1 ring-border/50"
              : "text-muted hover:text-foreground"
          }`}
        >
          <Wallet className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span className="whitespace-nowrap">Tesorería</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("cuentas_por_pagar")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            subTab === "cuentas_por_pagar"
              ? "bg-surface text-foreground shadow-soft ring-1 ring-border/50"
              : "text-muted hover:text-foreground"
          }`}
        >
          <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span className="sm:hidden">Por Pagar</span>
          <span className="hidden sm:inline">Cuentas por Pagar</span>
          {payables.filter((p) => p.estado === "pendiente" || p.estado === "vencido").length > 0 && (
            <span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-xs font-bold shrink-0">
              {payables.filter((p) => p.estado === "pendiente" || p.estado === "vencido").length}
            </span>
          )}
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      ) : subTab === "tesoreria" ? (
        <>
          <AccountBalancesCards
            accounts={summary.accounts}
            consolidatedTotalUsd={summary.consolidatedTotalUsd}
            consolidatedTotalVes={summary.consolidatedTotalVes}
            pendingExpensesCount={summary.pendingExpensesCount}
            pendingExpensesTotalUsd={summary.pendingExpensesTotalUsd}
            selectedAccountId={selectedAccountId}
            onFilterAccount={setSelectedAccountId}
            onSelectPendingTab={() => setActiveMovementTab("pendientes")}
            onOpenNewAccount={
              canApprove
                ? () => {
                    setEditingAccount(null);
                    setShowAccountModal(true);
                  }
                : undefined
            }
            onEditAccount={
              canApprove
                ? (acc) => {
                    setEditingAccount(acc);
                    setShowAccountModal(true);
                  }
                : undefined
            }
          />

          <div className="flex flex-col gap-3 mt-1 sm:mt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Movimientos de Tesorería
                {selectedAccountId && (
                  <span className="ml-2 text-xs font-normal text-muted">
                    (Filtrado por cuenta seleccionada)
                  </span>
                )}
              </h2>
              {selectedAccountId && (
                <button
                  type="button"
                  onClick={() => setSelectedAccountId(null)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Ver todas las cuentas
                </button>
              )}
            </div>

            <MovementList
              movements={displayedMovements}
              accounts={accounts}
              profiles={profiles}
              canApprove={canApprove}
              onReviewMovement={setReviewMovement}
              activeTab={activeMovementTab}
              onTabChange={setActiveMovementTab}
            />
          </div>
        </>
      ) : (
        <PayablesSection
          payables={payables}
          suppliers={suppliers}
          currentExchangeRate={exchangeRate}
          onOpenNewPayable={() => setShowPayableModal(true)}
          onOpenNewSupplier={() => setShowSupplierModal(true)}
          onOpenPaymentModal={(p) => setPayingPayable(p)}
        />
      )}

      {showExpenseModal && (
        <NewExpenseModal
          open={showExpenseModal}
          onClose={() => setShowExpenseModal(false)}
          accounts={accounts}
          categories={categories}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          isSupervisorOnly={isSupervisorOnly}
          onSubmit={handleCreateExpense}
          onOpenCategoriesModal={() => {
            setShowExpenseModal(false);
            setShowCategoriesModal(true);
          }}
        />
      )}

      {showTransferModal && (
        <TransferModal
          open={showTransferModal}
          onClose={() => setShowTransferModal(false)}
          accounts={accounts}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          onSubmit={handleTransfer}
        />
      )}

      {showAccountModal && (
        <AccountModal
          open={showAccountModal}
          onClose={() => {
            setShowAccountModal(false);
            setEditingAccount(null);
          }}
          currentUserId={user.id}
          currentExchangeRate={exchangeRate}
          onSubmit={handleCreateAccount}
          editingAccount={editingAccount}
          onUpdate={handleUpdateAccount}
        />
      )}

      {showCategoriesModal && (
        <CategoriesManagerModal
          open={showCategoriesModal}
          onClose={() => setShowCategoriesModal(false)}
          categories={categories}
          onCreateCategory={handleCreateCategory}
          onUpdateCategory={handleUpdateCategory}
        />
      )}

      {showRefundModal && (
        <RefundModal
          open={showRefundModal}
          onClose={() => setShowRefundModal(false)}
          accounts={accounts}
          recentExpenses={movements}
          clients={clients}
          recentOrders={orders}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          onRefundCustomer={handleRefundCustomer}
          onRefundExpense={handleRefundExpense}
        />
      )}

      {showSupplierModal && (
        <SupplierModal
          open={showSupplierModal}
          onClose={() => setShowSupplierModal(false)}
          onSubmit={async (input) => {
            await handleCreateSupplier(input);
          }}
        />
      )}

      {showPayableModal && (
        <PayableModal
          open={showPayableModal}
          onClose={() => setShowPayableModal(false)}
          suppliers={suppliers}
          accounts={accounts}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          onSubmit={handleCreatePayable}
          onCreateSupplier={async (nombre) => {
            const s = await handleCreateSupplier({ nombre });
            return s.id;
          }}
          onOpenNewSupplier={() => {
            setShowPayableModal(false);
            setShowSupplierModal(true);
          }}
        />
      )}

      {payingPayable && (
        <SupplierPaymentModal
          open={Boolean(payingPayable)}
          onClose={() => setPayingPayable(null)}
          payable={payingPayable}
          suppliers={suppliers}
          accounts={accounts}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          onSubmit={handleSupplierPayment}
        />
      )}

      {reviewMovement && (
        <MovementReviewModal
          open={Boolean(reviewMovement)}
          onClose={() => setReviewMovement(null)}
          movement={reviewMovement}
          accounts={accounts}
          profiles={profiles}
          currentUserId={user.id}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}
