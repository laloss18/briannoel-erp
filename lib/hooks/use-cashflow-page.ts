"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { calculateAccountBalances, summarizePendingCommitments } from "@/lib/domain/cashflow";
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
  SupplierPayment,
} from "@/types";
import type {
  CashMovementInput,
  CreateCashAccountInput,
  CreateCategoryInput,
  CreatePayableInput,
  CreateSupplierInput,
  PaySupplierInput,
  TransferCashInput,
  UpdateCashAccountInput,
} from "@/lib/data/provider";

export function useCashFlowPage(user: Profile | null | undefined) {
  const router = useRouter();
  const dataProvider = getDataProvider();

  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [movements, setMovements] = useState<CashFlowMovement[]>([]);
  const [categories, setCategories] = useState<CashCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [payables, setPayables] = useState<AccountPayable[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);
  const [clients, setClients] = useState<Cliente[]>([]);
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [exchangeRate, setExchangeRate] = useState<number>(40);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeMovementTab, setActiveMovementTab] = useState<CashMovementTabType>("todos");

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [defaultExpenseCondition, setDefaultExpenseCondition] = useState<"contado" | "credito">("contado");
  const [editingMovement, setEditingMovement] = useState<CashFlowMovement | null>(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<CashAccount | null>(null);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [payingPayable, setPayingPayable] = useState<AccountPayable | null>(null);

  const canApprove = user?.role === "admin" || user?.role === "owner";
  const isSupervisorOnly = user?.role === "supervisor";

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [accs, movs, cats, provs, cxps, pagos, clis, ords, profs, tasa] = await Promise.all([
        dataProvider.listCajasCuentas(),
        dataProvider.listFlujoCajaMovimientos(),
        dataProvider.listCategoriasFlujo(),
        dataProvider.listProveedores(),
        dataProvider.listCuentasPorPagar(),
        dataProvider.listPagosProveedores(),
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
      setSupplierPayments(pagos);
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
      if (custom.detail?.action === "gasto") {
        setDefaultExpenseCondition("contado");
        setShowExpenseModal(true);
      }
      if (custom.detail?.action === "traspaso") setShowTransferModal(true);
      if (custom.detail?.action === "factura") {
        setDefaultExpenseCondition("credito");
        setShowExpenseModal(true);
      }
      if (custom.detail?.action === "categorias") setShowCategoriesModal(true);
    }
    window.addEventListener("fab-cashflow-action", handleFabAction);
    return () => window.removeEventListener("fab-cashflow-action", handleFabAction);
  }, []);

  const summary = useMemo(() => {
    return calculateAccountBalances(accounts, movements, exchangeRate);
  }, [accounts, movements, exchangeRate]);

  const pendingCommitments = useMemo(() => {
    return summarizePendingCommitments(payables);
  }, [payables]);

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

  async function handleToggleDefaultAccount(account: CashAccount) {
    const nextVal = !account.es_predeterminada;
    await dataProvider.updateCajaCuenta(account.id, { es_predeterminada: nextVal });
    await loadData();
  }

  async function handleDeleteAccount(id: string) {
    await dataProvider.deleteCajaCuenta(id);
    if (selectedAccountId === id) {
      setSelectedAccountId(null);
    }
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

  async function handleUpdateMovement(id: string, patch: Partial<CashMovementInput>) {
    await dataProvider.updateFlujoCajaMovimiento(id, patch);
    await loadData();
  }

  async function handleDeleteMovement(id: string) {
    await dataProvider.deleteFlujoCajaMovimiento(id);
    await loadData();
  }

  return {
    accounts,
    movements,
    categories,
    suppliers,
    payables,
    supplierPayments,
    pendingCommitments,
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
    displayedMovements,
    handleCreateExpense,
    handleTransfer,
    handleCreateAccount,
    handleUpdateAccount,
    handleDeleteAccount,
    handleToggleDefaultAccount,
    handleCreateCategory,
    handleUpdateCategory,
    handleCreateSupplier,
    handleCreatePayable,
    handleSupplierPayment,
    handleUpdateMovement,
    handleDeleteMovement,
  };
}
