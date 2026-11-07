"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { calculateAccountBalances } from "@/lib/domain/cashflow";
import { getDataProvider } from "@/lib/data";
import type { CashMovementTabType } from "@/components/cashflow/movement-list";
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

export function useCashFlowPage(user: Profile | null | undefined) {
  const router = useRouter();
  const dataProvider = getDataProvider();

  const [subTab, setSubTab] = useState<"tesoreria" | "cuentas_por_pagar">("tesoreria");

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

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeMovementTab, setActiveMovementTab] = useState<CashMovementTabType>("todos");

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

  return {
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
  };
}
