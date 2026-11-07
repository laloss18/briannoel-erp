"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { MovementList, type CashMovementTabType } from "@/components/cashflow/movement-list";
import { NewExpenseModal } from "@/components/cashflow/new-expense-modal";
import { TransferModal } from "@/components/cashflow/transfer-modal";
import { MovementReviewModal } from "@/components/cashflow/movement-review-modal";
import { AccountModal } from "@/components/cashflow/account-modal";
import { CategoriesManagerModal } from "@/components/cashflow/categories-manager-modal";
import { RefundModal } from "@/components/cashflow/refund-modal";
import { PayablesSection } from "@/components/cashflow/payables-section";
import { PayableModal } from "@/components/cashflow/payable-modal";
import { SupplierModal } from "@/components/cashflow/supplier-modal";
import { SupplierPaymentModal } from "@/components/cashflow/supplier-payment-modal";
import { calculateAccountBalances } from "@/lib/domain/cashflow";
import { getDataProvider } from "@/lib/data";
import { useSession } from "@/lib/session/session-provider";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowMovement,
  Cliente,
  Pedido,
  Profile,
  Supplier,
} from "@/types";
import type {
  CashMovementInput,
  CreateCashAccountInput,
  CreateCategoryInput,
  CreatePayableInput,
  CreateSupplierInput,
  PaySupplierInput,
  RefundCustomerInput,
  RefundExpenseInput,
  TransferCashInput,
  UpdateCashAccountInput,
} from "@/lib/data/provider";

export default function FlujoEfectivoPage() {
  const router = useRouter();
  const { user } = useSession();
  const dataProvider = getDataProvider();

  const [subTab, setSubTab] = useState<"tesoreria" | "cuentas_por_pagar">("tesoreria");

  // State
  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [movements, setMovements] = useState<CashFlowMovement[]>([]);
  const [categories, setCategories] = useState<CashCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [payables, setPayables] = useState<AccountPayable[]>([]);
  const [clients, setClients] = useState<Cliente[]>([]);
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [exchangeRate, setExchangeRate] = useState<number>(40);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & selection
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeMovementTab, setActiveMovementTab] = useState<CashMovementTabType>("todos");

  // Modals state
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<CashAccount | null>(null);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showPayableModal, setShowPayableModal] = useState(false);
  const [payingPayable, setPayingPayable] = useState<AccountPayable | null>(null);
  const [reviewMovement, setReviewMovement] = useState<CashFlowMovement | null>(null);

  const canApprove = user?.role === "admin" || user?.role === "owner";
  const isSupervisorOnly = user?.role === "supervisor";

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [accs, movs, cats, provs, cxps, clis, ords, profs, tasa] = await Promise.all([
        dataProvider.listCajasCuentas(),
        dataProvider.listFlujoCajaMovimientos(),
        dataProvider.listCategoriasFlujo(),
        dataProvider.listProveedores(),
        dataProvider.listCuentasPorPagar(),
        dataProvider.listClientes(),
        dataProvider.listPedidos(),
        dataProvider.listProfiles(),
        dataProvider.getTasaActual("USD"),
      ]);
      setAccounts(accs);
      setMovements(movs);
      setCategories(cats);
      setSuppliers(provs);
      setPayables(cxps);
      setClients(clis);
      setOrders(ords);
      setProfiles(profs);
      if (tasa && tasa.tasa > 0) {
        setExchangeRate(tasa.tasa);
      }
    } finally {
      setIsLoading(false);
    }
  }, [dataProvider]);

  useEffect(() => {
    if (user && user.role !== "supervisor" && user.role !== "admin" && user.role !== "owner") {
      router.replace("/");
      return;
    }
    loadData();
  }, [user, router, loadData]);

  // FAB Speed Dial integration
  useEffect(() => {
    function handleFabAction(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "gasto") setShowExpenseModal(true);
      if (custom.detail?.action === "traspaso") setShowTransferModal(true);
      if (custom.detail?.action === "reembolso") setShowRefundModal(true);
      if (custom.detail?.action === "factura") setShowPayableModal(true);
    }
    window.addEventListener("fab-cashflow-action", handleFabAction);
    return () => window.removeEventListener("fab-cashflow-action", handleFabAction);
  }, []);

  const summary = useMemo(() => {
    return calculateAccountBalances(accounts, movements, exchangeRate);
  }, [accounts, movements, exchangeRate]);

  const displayedMovements = useMemo(() => {
    if (!selectedAccountId) return movements;
    return movements.filter(
      (m) =>
        m.caja_cuenta_id === selectedAccountId ||
        m.caja_destino_id === selectedAccountId,
    );
  }, [movements, selectedAccountId]);

  // Handlers
  async function handleCreateExpense(input: CashMovementInput) {
    await dataProvider.createFlujoCajaMovimiento(input);
    await loadData();
  }

  async function handleTransfer(input: TransferCashInput) {
    await dataProvider.transferirEntreCajas(input);
    await loadData();
  }

  async function handleCreateAccount(input: CreateCashAccountInput) {
    await dataProvider.createCajaCuenta(input);
    await loadData();
  }

  async function handleUpdateAccount(id: string, patch: UpdateCashAccountInput) {
    await dataProvider.updateCajaCuenta(id, patch);
    await loadData();
  }

  async function handleCreateCategory(input: CreateCategoryInput) {
    await dataProvider.createCategoriaFlujo(input);
    await loadData();
  }

  async function handleUpdateCategory(id: string, patch: { nombre: string; activo: boolean }) {
    await dataProvider.updateCategoriaFlujo(id, patch);
    await loadData();
  }

  async function handleCreateSupplier(input: CreateSupplierInput) {
    const s = await dataProvider.createProveedor(input);
    await loadData();
    return s;
  }

  async function handleCreatePayable(input: CreatePayableInput) {
    await dataProvider.createCuentaPorPagar(input);
    await loadData();
  }

  async function handleSupplierPayment(input: PaySupplierInput) {
    await dataProvider.registrarAbonoProveedor(input);
    await loadData();
  }

  async function handleRefundCustomer(input: RefundCustomerInput) {
    await dataProvider.registrarReembolsoCliente(input);
    await loadData();
  }

  async function handleRefundExpense(input: RefundExpenseInput) {
    await dataProvider.registrarReembolsoGasto(input);
    await loadData();
  }

  async function handleApprove(movementId: string, approvedBy: string) {
    await dataProvider.updateFlujoCajaEstado(movementId, "aprobado", approvedBy);
    await loadData();
  }

  async function handleReject(movementId: string, rejectedBy: string) {
    await dataProvider.updateFlujoCajaEstado(movementId, "rechazado", rejectedBy);
    await loadData();
  }

  if (!user) return null;

  return (
    <div className="flex flex-col gap-5 sm:gap-6 max-w-6xl mx-auto pb-28">
      {/* Page Header & Actions */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground">
            Flujo de Efectivo
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Gestión multi-caja, tesorería, cuentas por pagar y egresos operativos.
          </p>
        </div>

        {/* Action Buttons: Prominent primary + compact secondary row on desktop, hidden on mobile (delegated to FAB) */}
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

      {/* Segmented Control de Sub-Pestañas Superiores */}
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
            <span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-bold shrink-0">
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
          {/* Account Balances Cards */}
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

          {/* Movements Section */}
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
        /* Cuentas por Pagar Section */
        <PayablesSection
          payables={payables}
          suppliers={suppliers}
          currentExchangeRate={exchangeRate}
          onOpenNewPayable={() => setShowPayableModal(true)}
          onOpenNewSupplier={() => setShowSupplierModal(true)}
          onOpenPaymentModal={(p) => setPayingPayable(p)}
        />
      )}

      {/* Modales */}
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
