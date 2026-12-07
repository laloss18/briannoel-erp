"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeftRight,
  Plus,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import { AccountBalancesCards } from "@/components/cashflow/account-balances-cards";
import { MovementList } from "@/components/cashflow/movement-list";
import { PendingCommitmentsBanner } from "@/components/cashflow/pending-commitments-banner";
import { useSession } from "@/lib/session/session-provider";
import { useCashFlowPage } from "@/lib/hooks/use-cashflow-page";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { CashAccount, CashFlowMovement } from "@/types";

const NewExpenseModal = dynamic(
  () => import("@/components/cashflow/new-expense-modal").then((m) => m.NewExpenseModal),
  { ssr: false },
);
const TransferModal = dynamic(
  () => import("@/components/cashflow/transfer-modal").then((m) => m.TransferModal),
  { ssr: false },
);
const AccountModal = dynamic(
  () => import("@/components/cashflow/account-modal").then((m) => m.AccountModal),
  { ssr: false },
);
const AccountDetailDrawer = dynamic(
  () => import("@/components/cashflow/account-detail-drawer").then((m) => m.AccountDetailDrawer),
  { ssr: false },
);
const MovementDetailDrawer = dynamic(
  () => import("@/components/cashflow/movement-detail-drawer").then((m) => m.MovementDetailDrawer),
  { ssr: false },
);
const CategoriesManagerModal = dynamic(
  () => import("@/components/cashflow/categories-manager-modal").then((m) => m.CategoriesManagerModal),
  { ssr: false },
);
const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);

export default function FlujoEfectivoPage() {
  const { user } = useSession();
  const [accountToDelete, setAccountToDelete] = useState<CashAccount | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [detailAccount, setDetailAccount] = useState<CashAccount | null>(null);
  const [selectedMovementFromAccount, setSelectedMovementFromAccount] = useState<CashFlowMovement | null>(null);

  const {
    accounts,
    movements,
    categories,
    suppliers,
    payables,
    supplierPayments,
    profiles,
    exchangeRate,
    isLoading,
    activeMovementTab,
    setActiveMovementTab,
    showExpenseModal,
    setShowExpenseModal,
    defaultExpenseCondition,
    setDefaultExpenseCondition,
    editingMovement,
    setEditingMovement,
    showTransferModal,
    setShowTransferModal,
    showAccountModal,
    setShowAccountModal,
    editingAccount,
    setEditingAccount,
    showCategoriesModal,
    setShowCategoriesModal,
    payingPayable,
    setPayingPayable,
    canApprove,
    isSupervisorOnly,
    summary,
    handleCreateExpense,
    handleTransfer,
    handleCreateAccount,
    handleUpdateAccount,
    handleDeleteAccount,
    handleCreateCategory,
    handleUpdateCategory,
    handleCreatePayable,
    handleSupplierPayment,
    handleUpdateMovement,
    handleDeleteMovement,
  } = useCashFlowPage(user);

  if (!user) return null;

  return (
    <div className="flex flex-col gap-5 sm:gap-6 max-w-6xl mx-auto pb-36 sm:pb-28">
      <PageHeader
        title="Flujo de Efectivo"
        subtitle="Gestión de cuentas, tesorería, compromisos a crédito y egresos operativos."
        action={
          <div className="hidden md:flex items-center gap-2">
            {canApprove && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowCategoriesModal(true)}
              >
                <Tag className="h-4 w-4" aria-hidden />
                <span>Gestionar categorías</span>
              </Button>
            )}
            {canApprove && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowTransferModal(true)}
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden />
                <span>Transferir</span>
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingMovement(null);
                setDefaultExpenseCondition("contado");
                setShowExpenseModal(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden />
              <span>Nuevo movimiento</span>
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      ) : (
        <>
          <AccountBalancesCards
            accounts={summary.accounts}
            consolidatedTotalUsd={summary.consolidatedTotalUsd}
            consolidatedTotalVes={summary.consolidatedTotalVes}
            pendingExpensesCount={0}
            pendingExpensesTotalUsd={0}
            onSelectAccount={(acc) => setDetailAccount(acc)}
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
                ? (acc: CashAccount) => {
                    setEditingAccount(acc);
                    setShowAccountModal(true);
                  }
                : undefined
            }
          />

          <PendingCommitmentsBanner
            payables={payables}
            suppliers={suppliers}
            supplierPayments={supplierPayments}
            onPay={(p) => setPayingPayable(p)}
          />

          <div className="flex flex-col gap-3 mt-1 sm:mt-2">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Movimientos de Tesorería
            </h2>

            <MovementList
              movements={movements}
              accounts={accounts}
              profiles={profiles}
              canApprove={canApprove}
              onEditMovement={(m) => {
                setEditingMovement(m);
                setShowExpenseModal(true);
              }}
              onDeleteMovement={handleDeleteMovement}
              activeTab={activeMovementTab}
              onTabChange={setActiveMovementTab}
              currentExchangeRate={exchangeRate}
              payables={payables}
              suppliers={suppliers}
              supplierPayments={supplierPayments}
              onPayPayable={(p) => setPayingPayable(p)}
            />
          </div>
        </>
      )}

      {showExpenseModal && (
        <NewExpenseModal
          open={showExpenseModal}
          onClose={() => {
            setShowExpenseModal(false);
            setEditingMovement(null);
          }}
          accounts={accounts}
          categories={categories}
          suppliers={suppliers}
          profiles={profiles}
          defaultCondicion={defaultExpenseCondition}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          isSupervisorOnly={isSupervisorOnly}
          editingMovement={editingMovement}
          onSubmit={handleCreateExpense}
          onSubmitCredit={handleCreatePayable}
          onUpdate={handleUpdateMovement}
          onOpenCategoriesModal={() => {
            setShowExpenseModal(false);
            setEditingMovement(null);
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
          onDelete={canApprove ? (acc) => setAccountToDelete(acc) : undefined}
        />
      )}

      {accountToDelete && (
        <Modal
          open={Boolean(accountToDelete)}
          onClose={() => {
            if (!isDeletingAccount) setAccountToDelete(null);
          }}
          title="Eliminar cuenta"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 text-xs text-foreground">
              <p>
                ¿Estás seguro de que deseas eliminar la cuenta{" "}
                <strong>&ldquo;{accountToDelete.nombre}&rdquo;</strong>?
              </p>
              {accountToDelete.saldo_actual_usd > 0.01 || accountToDelete.saldo_actual_ves > 0.01 ? (
                <div className="rounded-xl border border-warning-border bg-warning-soft p-3 text-xs text-warning">
                  <p className="font-bold">Advertencia de saldo disponible:</p>
                  <p className="mt-0.5">
                    Esta cuenta tiene un saldo de{" "}
                    <strong>
                      {accountToDelete.moneda === "USD"
                        ? formatUsd(accountToDelete.saldo_actual_usd)
                        : formatVes(accountToDelete.saldo_actual_ves)}
                    </strong>
                    . Al eliminarla quedará archivada y no podrás utilizarla para nuevos cobros o pagos.
                  </p>
                </div>
              ) : (
                <p className="text-muted">
                  La cuenta se archivará y ya no aparecerá en la lista de tesorería ni en los selectores de cobros y pagos.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isDeletingAccount}
                onClick={() => setAccountToDelete(null)}
                className="min-h-[44px] text-xs font-semibold justify-center rounded-xl cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={isDeletingAccount}
                onClick={async () => {
                  try {
                    setIsDeletingAccount(true);
                    await handleDeleteAccount(accountToDelete.id);
                    setAccountToDelete(null);
                  } finally {
                    setIsDeletingAccount(false);
                  }
                }}
                className="min-h-[44px] text-xs font-bold justify-center rounded-xl cursor-pointer"
              >
                {isDeletingAccount ? "Eliminando..." : "Eliminar cuenta"}
              </Button>
            </div>
          </div>
        </Modal>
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

      {payingPayable && (
        <NewExpenseModal
          open={Boolean(payingPayable)}
          onClose={() => setPayingPayable(null)}
          accounts={accounts}
          categories={categories}
          suppliers={suppliers}
          profiles={profiles}
          currentExchangeRate={exchangeRate}
          currentUserId={user.id}
          isSupervisorOnly={isSupervisorOnly}
          linkedPayable={payingPayable}
          onSubmit={handleCreateExpense}
          onSubmitPayable={handleSupplierPayment}
          onOpenCategoriesModal={() => {
            setPayingPayable(null);
            setShowCategoriesModal(true);
          }}
        />
      )}

      {detailAccount && (
        <AccountDetailDrawer
          open={Boolean(detailAccount)}
          onClose={() => setDetailAccount(null)}
          account={detailAccount}
          movements={movements}
          onSelectMovement={(mov) => {
            setDetailAccount(null);
            setSelectedMovementFromAccount(mov);
          }}
          onEditAccount={
            canApprove
              ? (acc) => {
                  setEditingAccount(acc);
                  setShowAccountModal(true);
                }
              : undefined
          }
          onDeleteAccount={canApprove ? (acc) => setAccountToDelete(acc) : undefined}
        />
      )}

      {selectedMovementFromAccount && (
        <MovementDetailDrawer
          open={Boolean(selectedMovementFromAccount)}
          onClose={() => setSelectedMovementFromAccount(null)}
          movement={selectedMovementFromAccount}
          originAccount={accounts.find((a) => a.id === selectedMovementFromAccount.caja_cuenta_id)}
          destAccount={
            selectedMovementFromAccount.caja_destino_id
              ? accounts.find((a) => a.id === selectedMovementFromAccount.caja_destino_id) ?? null
              : null
          }
          operator={profiles.find((p) => p.id === selectedMovementFromAccount.registrado_por)}
          canApprove={canApprove}
          currentExchangeRate={exchangeRate}
          onEditMovement={(m) => {
            setEditingMovement(m);
            setShowExpenseModal(true);
          }}
          onDeleteMovement={handleDeleteMovement}
        />
      )}
    </div>
  );
}
