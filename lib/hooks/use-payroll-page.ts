"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getDataProvider } from "@/lib/data";
import type {
  CashAccount,
  PayrollAdvance,
  PayrollDetail,
  PayrollPeriod,
  Profile,
  ProfileCompensationConfig,
} from "@/types";
import type {
  CreatePayrollAdvanceInput,
  CreatePayrollPeriodInput,
  DisbursePayrollInput,
} from "@/lib/data/provider";

export type PayrollTabType = "ciclos" | "adelantos" | "esquemas";

export function usePayrollPage(user: Profile | null | undefined) {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PayrollTabType>("ciclos");

  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [details, setDetails] = useState<PayrollDetail[]>([]);
  const [advances, setAdvances] = useState<PayrollAdvance[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [exchangeRate, setExchangeRate] = useState(40.0);

  const [showNewPeriodModal, setShowNewPeriodModal] = useState(false);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<PayrollPeriod | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const dp = getDataProvider();
      const [pList, aList, profList, accList, rateObj] = await Promise.all([
        dp.listPayrollPeriods(),
        dp.listPayrollAdvances(),
        dp.listProfiles(),
        dp.listCajasCuentas(),
        dp.getTasaActual(),
      ]);

      setPeriods(pList);
      setAdvances(aList);
      setProfiles(profList);
      setAccounts(accList);
      if (rateObj?.tasa) setExchangeRate(rateObj.tasa);

      if (pList.length > 0) {
        const dList = await dp.listPayrollDetails(pList[0].id);
        setDetails(dList);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role !== "supervisor" && user.role !== "admin" && user.role !== "owner") {
      router.replace("/");
      return;
    }
    loadData();
  }, [user, router, loadData]);

  useEffect(() => {
    function handleFabPayroll(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "nuevo-ciclo") {
        setShowNewPeriodModal(true);
      } else if (custom.detail?.action === "adelanto") {
        setShowAdvanceModal(true);
      } else if (custom.detail?.action === "configuracion") {
        setShowConfigModal(true);
      }
    }
    window.addEventListener("fab-payroll-action", handleFabPayroll);
    return () => window.removeEventListener("fab-payroll-action", handleFabPayroll);
  }, []);

  const activePeriod = useMemo(() => {
    return periods.find((p) => p.estado === "borrador" || p.estado === "aprobada") || periods[0] || null;
  }, [periods]);

  const profileMap = useMemo(() => {
    return new Map(profiles.map((p) => [p.id, p]));
  }, [profiles]);

  const pendingAdvancesCount = useMemo(() => {
    return advances.filter((a) => a.estado === "pendiente" || a.estado === "aprobado").length;
  }, [advances]);

  async function handleCreatePeriod(input: CreatePayrollPeriodInput) {
    const dp = getDataProvider();
    const created = await dp.createPayrollPeriod(input);
    await loadData();
    setSelectedPeriod(created);
  }

  async function handleCreateAdvance(input: CreatePayrollAdvanceInput) {
    const dp = getDataProvider();
    await dp.createPayrollAdvance(input);
    await loadData();
  }

  async function handleSaveCompensation(profileId: string, config: ProfileCompensationConfig) {
    const dp = getDataProvider();
    await dp.updateProfileCompensation(profileId, config);
    await loadData();
  }

  async function handleUpdateDetail(detailId: string, patch: Partial<PayrollDetail>) {
    const dp = getDataProvider();
    await dp.updatePayrollDetail(detailId, patch);
    await loadData();
    if (selectedPeriod) {
      const refreshedPeriod = await dp.getPayrollPeriod(selectedPeriod.id);
      if (refreshedPeriod) setSelectedPeriod(refreshedPeriod);
    }
  }

  async function handleApprovePeriod(periodId: string) {
    const dp = getDataProvider();
    await dp.updatePayrollPeriod(periodId, {
      estado: "aprobada",
      aprobada_por: user?.id,
    });
    await loadData();
    if (selectedPeriod) {
      const refreshed = await dp.getPayrollPeriod(periodId);
      if (refreshed) setSelectedPeriod(refreshed);
    }
  }

  async function handleDisbursePeriod(input: DisbursePayrollInput) {
    const dp = getDataProvider();
    await dp.disbursePayroll(input);
    await loadData();
  }

  async function handleApproveAdvance(advanceId: string) {
    const dp = getDataProvider();
    await dp.updatePayrollAdvance(advanceId, {
      estado: "aprobado",
      aprobado_por: user?.id,
    });
    await loadData();
  }

  async function handleRejectAdvance(advanceId: string) {
    const dp = getDataProvider();
    await dp.updatePayrollAdvance(advanceId, {
      estado: "rechazado",
    });
    await loadData();
  }

  async function openPeriodDetail(period: PayrollPeriod) {
    const dp = getDataProvider();
    const dList = await dp.listPayrollDetails(period.id);
    setDetails(dList);
    setSelectedPeriod(period);
  }

  const isOwnerOrAdmin = user?.role === "owner" || user?.role === "admin";

  return {
    loading,
    activeTab,
    setActiveTab,
    periods,
    details,
    advances,
    profiles,
    accounts,
    exchangeRate,
    showNewPeriodModal,
    setShowNewPeriodModal,
    showAdvanceModal,
    setShowAdvanceModal,
    showConfigModal,
    setShowConfigModal,
    selectedPeriod,
    setSelectedPeriod,
    loadData,
    activePeriod,
    profileMap,
    pendingAdvancesCount,
    isOwnerOrAdmin,
    handleCreatePeriod,
    handleCreateAdvance,
    handleSaveCompensation,
    handleUpdateDetail,
    handleApprovePeriod,
    handleDisbursePeriod,
    handleApproveAdvance,
    handleRejectAdvance,
    openPeriodDetail,
  };
}
