"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PayrollTabType>("ciclos");

  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [activePeriodDetails, setActivePeriodDetails] = useState<PayrollDetail[]>([]);
  const [selectedPeriodDetails, setSelectedPeriodDetails] = useState<PayrollDetail[]>([]);
  const [myDetailsByPeriod, setMyDetailsByPeriod] = useState<Map<string, PayrollDetail>>(
    () => new Map(),
  );
  const [advances, setAdvances] = useState<PayrollAdvance[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [exchangeRate, setExchangeRate] = useState(40.0);

  const [showNewPeriodModal, setShowNewPeriodModal] = useState(false);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<PayrollPeriod | null>(null);

  const isOwnerOrAdmin = user?.role === "owner" || user?.role === "admin";
  const isSelfService = Boolean(user && !isOwnerOrAdmin);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const dp = getDataProvider();

      if (isSelfService) {
        const [pList, aList, allMyDetails, rateObj] = await Promise.all([
          dp.listPayrollPeriods(),
          dp.listPayrollAdvances(user.id),
          dp.listPayrollDetails(),
          dp.getTasaActual(),
        ]);

        const mine = allMyDetails.filter((d) => d.colaborador_id === user.id);
        const byPeriod = new Map<string, PayrollDetail>();
        for (const d of mine) {
          byPeriod.set(d.nomina_periodo_id, d);
        }

        setPeriods(pList);
        setAdvances(aList);
        setProfiles([user]);
        setAccounts([]);
        setMyDetailsByPeriod(byPeriod);
        if (rateObj?.tasa) setExchangeRate(rateObj.tasa);

        const openPeriod =
          pList.find((p) => p.estado === "aprobada") ??
          pList.find((p) => p.estado === "borrador") ??
          pList[0] ??
          null;
        const openDetail = openPeriod ? byPeriod.get(openPeriod.id) : undefined;
        setActivePeriodDetails(openDetail ? [openDetail] : []);
      } else {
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
        setMyDetailsByPeriod(new Map());
        if (rateObj?.tasa) setExchangeRate(rateObj.tasa);

        const currentOpen =
          pList.find((p) => p.estado === "aprobada") ??
          pList.find((p) => p.estado === "borrador") ??
          null;

        if (currentOpen) {
          if (currentOpen.estado === "borrador") {
            const { period: livePeriod, details: liveDetails } =
              await dp.recalculatePayrollPeriod(currentOpen.id);
            setPeriods(pList.map((p) => (p.id === livePeriod.id ? livePeriod : p)));
            setActivePeriodDetails(liveDetails);
          } else {
            const dList = await dp.listPayrollDetails(currentOpen.id);
            setActivePeriodDetails(dList);
          }
        } else {
          setActivePeriodDetails([]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isSelfService, user]);

  useEffect(() => {
    if (!user) return;
    loadData();
  }, [user, loadData]);

  const visibleActiveDetails = useMemo(
    () =>
      isSelfService && user
        ? activePeriodDetails.filter((d) => d.colaborador_id === user.id)
        : activePeriodDetails,
    [activePeriodDetails, isSelfService, user],
  );
  const visibleSelectedDetails = useMemo(
    () =>
      isSelfService && user
        ? selectedPeriodDetails.filter((d) => d.colaborador_id === user.id)
        : selectedPeriodDetails,
    [selectedPeriodDetails, isSelfService, user],
  );
  const visibleAdvances = useMemo(
    () => (isSelfService && user ? advances.filter((a) => a.colaborador_id === user.id) : advances),
    [advances, isSelfService, user],
  );
  const visibleProfiles = useMemo(
    () => (isSelfService && user ? profiles.filter((p) => p.id === user.id) : profiles),
    [profiles, isSelfService, user],
  );

  useEffect(() => {
    function handleFabPayroll(e: Event) {
      const custom = e as CustomEvent<{ action: string }>;
      if (custom.detail?.action === "nuevo-ciclo" && isOwnerOrAdmin) {
        setShowNewPeriodModal(true);
      } else if (custom.detail?.action === "adelanto") {
        setShowAdvanceModal(true);
      } else if (custom.detail?.action === "configuracion" && isOwnerOrAdmin) {
        setShowConfigModal(true);
      }
    }
    window.addEventListener("fab-payroll-action", handleFabPayroll);
    return () => window.removeEventListener("fab-payroll-action", handleFabPayroll);
  }, [isOwnerOrAdmin]);

  const activePeriod = useMemo(() => {
    return (
      periods.find((p) => p.estado === "aprobada") ??
      periods.find((p) => p.estado === "borrador") ??
      null
    );
  }, [periods]);

  const profileMap = useMemo(() => {
    return new Map(visibleProfiles.map((p) => [p.id, p]));
  }, [visibleProfiles]);

  const pendingAdvancesCount = useMemo(() => {
    return visibleAdvances.filter((a) => a.estado === "pendiente").length;
  }, [visibleAdvances]);

  async function handleCreatePeriod(input: CreatePayrollPeriodInput) {
    const dp = getDataProvider();
    const created = await dp.createPayrollPeriod(input);
    const createdDetails = await dp.listPayrollDetails(created.id);
    setPeriods((prev) => [created, ...prev]);
    setActivePeriodDetails(createdDetails);
  }

  async function handleRecalculatePeriod(periodId: string) {
    const dp = getDataProvider();
    const { period: updated, details: updatedDetails } = await dp.recalculatePayrollPeriod(periodId);
    setPeriods((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (activePeriod?.id === updated.id) {
      setActivePeriodDetails(updatedDetails);
    }
    if (selectedPeriod?.id === updated.id) {
      setSelectedPeriod(updated);
      setSelectedPeriodDetails(updatedDetails);
    }
  }

  async function refreshOpenDrafts(currentPeriods: PayrollPeriod[]) {
    if (!isOwnerOrAdmin) return;
    const drafts = currentPeriods.filter((p) => p.estado === "borrador");
    if (drafts.length === 0) return;
    const dp = getDataProvider();
    const results = await Promise.all(
      drafts.map((d) => dp.recalculatePayrollPeriod(d.id)),
    );
    const byId = new Map(results.map((r) => [r.period.id, r]));
    setPeriods((prev) => prev.map((p) => byId.get(p.id)?.period ?? p));
    if (activePeriod && byId.has(activePeriod.id)) {
      setActivePeriodDetails(byId.get(activePeriod.id)!.details);
    }
    if (selectedPeriod && byId.has(selectedPeriod.id)) {
      setSelectedPeriod(byId.get(selectedPeriod.id)!.period);
      setSelectedPeriodDetails(byId.get(selectedPeriod.id)!.details);
    }
  }

  async function handleCreateAdvance(input: CreatePayrollAdvanceInput) {
    const dp = getDataProvider();
    const created = await dp.createPayrollAdvance(input);
    setAdvances((prev) => [created, ...prev]);
    if (isOwnerOrAdmin) {
      const accList = await dp.listCajasCuentas();
      setAccounts(accList);
      await refreshOpenDrafts(periods);
    }
  }

  async function handleSaveCompensation(profileId: string, config: ProfileCompensationConfig) {
    const dp = getDataProvider();
    const updatedProfile = await dp.updateProfileCompensation(profileId, config);
    setProfiles((prev) => prev.map((p) => (p.id === profileId ? updatedProfile : p)));
    await refreshOpenDrafts(periods);
  }

  async function handleDeleteCompensation(profileId: string) {
    const dp = getDataProvider();
    const updatedProfile = await dp.updateProfileCompensation(profileId, null);
    setProfiles((prev) => prev.map((p) => (p.id === profileId ? updatedProfile : p)));
    await refreshOpenDrafts(periods);
  }

  async function handleUpdateDetail(detailId: string, patch: Partial<PayrollDetail>) {
    const dp = getDataProvider();
    const updatedDetail = await dp.updatePayrollDetail(detailId, patch);
    setActivePeriodDetails((prev) => prev.map((d) => (d.id === detailId ? updatedDetail : d)));
    setSelectedPeriodDetails((prev) => prev.map((d) => (d.id === detailId ? updatedDetail : d)));

    const refreshedPeriod = await dp.getPayrollPeriod(updatedDetail.nomina_periodo_id);
    if (refreshedPeriod) {
      setPeriods((prev) => prev.map((p) => (p.id === refreshedPeriod.id ? refreshedPeriod : p)));
      if (selectedPeriod?.id === refreshedPeriod.id) {
        setSelectedPeriod(refreshedPeriod);
      }
    }
  }

  async function handleApprovePeriod(periodId: string) {
    const dp = getDataProvider();
    const updated = await dp.updatePayrollPeriod(periodId, {
      estado: "aprobada",
      aprobada_por: user?.id,
    });
    setPeriods((prev) => prev.map((p) => (p.id === periodId ? updated : p)));
    if (selectedPeriod?.id === periodId) {
      setSelectedPeriod(updated);
    }
  }

  async function handleDeletePeriod(periodId: string) {
    const dp = getDataProvider();
    await dp.deletePayrollPeriod(periodId);
    const nextPeriods = periods.filter((p) => p.id !== periodId);
    setPeriods(nextPeriods);

    if (selectedPeriod?.id === periodId) {
      setSelectedPeriod(null);
      setSelectedPeriodDetails([]);
    }

    if (isOwnerOrAdmin) {
      const [accList, advList] = await Promise.all([
        dp.listCajasCuentas(),
        dp.listPayrollAdvances(),
      ]);
      setAccounts(accList);
      setAdvances(advList);
    }

    const nextOpen =
      nextPeriods.find((p) => p.estado === "aprobada") ??
      nextPeriods.find((p) => p.estado === "borrador") ??
      null;
    if (nextOpen) {
      const nextDetails = await dp.listPayrollDetails(nextOpen.id);
      setActivePeriodDetails(nextDetails);
    } else {
      setActivePeriodDetails([]);
    }
  }

  async function handleDisbursePeriod(input: DisbursePayrollInput) {
    const dp = getDataProvider();
    const { period: paidPeriod } = await dp.disbursePayroll(input);
    const nextPeriods = periods.map((p) => (p.id === paidPeriod.id ? paidPeriod : p));
    setPeriods(nextPeriods);

    const [dList, accList, advList] = await Promise.all([
      dp.listPayrollDetails(paidPeriod.id),
      dp.listCajasCuentas(),
      dp.listPayrollAdvances(),
    ]);

    setAccounts(accList);
    setAdvances(advList);

    if (selectedPeriod?.id === paidPeriod.id) {
      setSelectedPeriod(paidPeriod);
      setSelectedPeriodDetails(dList);
    }

    const nextOpen =
      nextPeriods.find((p) => p.estado === "aprobada") ??
      nextPeriods.find((p) => p.estado === "borrador") ??
      null;
    if (nextOpen) {
      const nextDetails = await dp.listPayrollDetails(nextOpen.id);
      setActivePeriodDetails(nextDetails);
    } else {
      setActivePeriodDetails([]);
    }
  }

  async function handleUpdateAdvance(advanceId: string, patch: Partial<PayrollAdvance>) {
    const dp = getDataProvider();
    const updated = await dp.updatePayrollAdvance(advanceId, patch);
    setAdvances((prev) => prev.map((a) => (a.id === advanceId ? updated : a)));
    if (isOwnerOrAdmin) {
      const accList = await dp.listCajasCuentas();
      setAccounts(accList);
      await refreshOpenDrafts(periods);
    }
  }

  async function handleApproveAdvance(advanceId: string, cajaOrigenId?: string) {
    const dp = getDataProvider();
    const updated = await dp.updatePayrollAdvance(advanceId, {
      estado: "aprobado",
      aprobado_por: user?.id,
      ...(cajaOrigenId ? { caja_origen_id: cajaOrigenId } : {}),
    });
    setAdvances((prev) => prev.map((a) => (a.id === advanceId ? updated : a)));
    if (isOwnerOrAdmin) {
      const accList = await dp.listCajasCuentas();
      setAccounts(accList);
      await refreshOpenDrafts(periods);
    }
  }

  async function handleRejectAdvance(advanceId: string) {
    const dp = getDataProvider();
    const updated = await dp.updatePayrollAdvance(advanceId, {
      estado: "rechazado",
    });
    setAdvances((prev) => prev.map((a) => (a.id === advanceId ? updated : a)));
    await refreshOpenDrafts(periods);
  }

  async function handleDeleteAdvance(advanceId: string) {
    const dp = getDataProvider();
    await dp.deletePayrollAdvance(advanceId);
    setAdvances((prev) => prev.filter((a) => a.id !== advanceId));
  }

  async function openPeriodDetail(period: PayrollPeriod) {
    const dp = getDataProvider();
    if (isOwnerOrAdmin && period.estado === "borrador") {
      const { period: livePeriod, details: liveDetails } =
        await dp.recalculatePayrollPeriod(period.id);
      setPeriods((prev) => prev.map((p) => (p.id === livePeriod.id ? livePeriod : p)));
      setSelectedPeriodDetails(liveDetails);
      setSelectedPeriod(livePeriod);
      return;
    }
    const dList = await dp.listPayrollDetails(period.id);
    setSelectedPeriodDetails(dList);
    setSelectedPeriod(period);
  }

  return {
    loading,
    activeTab,
    setActiveTab,
    periods,
    details: visibleActiveDetails,
    activePeriodDetails: visibleActiveDetails,
    selectedPeriodDetails: visibleSelectedDetails,
    myDetailsByPeriod,
    advances: visibleAdvances,
    profiles: visibleProfiles,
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
    isSelfService,
    handleCreatePeriod,
    handleRecalculatePeriod,
    handleCreateAdvance,
    handleSaveCompensation,
    handleDeleteCompensation,
    handleUpdateDetail,
    handleApprovePeriod,
    handleDeletePeriod,
    handleDisbursePeriod,
    handleUpdateAdvance,
    handleApproveAdvance,
    handleRejectAdvance,
    handleDeleteAdvance,
    openPeriodDetail,
  };
}
