"use client";

import { useEffect, useMemo, useState } from "react";
import { getCollectedById } from "@/lib/domain/payments";
import { getDataProvider } from "@/lib/data";
import { formatUsd } from "@/lib/utils/format";
import { isCollectibleOrder } from "@/lib/domain/orders";
import { useSession } from "@/lib/session/session-provider";
import {
  fetchLiveExchangeRate,
  getStoredExchangeRate,
  setStoredExchangeRate,
  getReferenceCurrency,
} from "@/lib/domain/exchange-rate";
import { toLocalDateIso, getTodayIso } from "@/lib/utils/date";
import {
  convertPaymentToUsd,
  getPendingBalanceUsd,
  type Customer,
  type Payment,
  type PaymentMethod,
  type Currency,
  type Order,
  type Profile,
} from "@/types";

export const USD_METHODS: PaymentMethod[] = ["efectivo_usd", "zelle", "binance", "saldo_a_favor"];
export const EUR_METHODS: PaymentMethod[] = ["efectivo_eur", "transferencia_eur"];
export const VES_METHODS: PaymentMethod[] = ["efectivo_bs", "pago_movil", "transferencia"];
export const METHODS_WITH_TRANSACTION: PaymentMethod[] = [
  "zelle",
  "pago_movil",
  "transferencia",
  "binance",
  "transferencia_eur",
];
export const METHODS_WITH_BANK: PaymentMethod[] = ["pago_movil", "transferencia", "transferencia_eur"];

export interface UsePaymentFormParams {
  orders: Order[];
  initialOrderId?: string;
  initialPayment?: Payment;
  onSaved: () => void;
}

export function usePaymentForm({
  orders,
  initialOrderId,
  initialPayment,
  onSaved,
}: UsePaymentFormParams) {
  const { user } = useSession();
  const isEditing = Boolean(initialPayment);
  const isManagement = user?.role === "owner" || user?.role === "admin";
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [collectedBy, setCollectedBy] = useState(() =>
    initialPayment ? getCollectedById(initialPayment) : "",
  );
  const collectibleOrders = useMemo(
    () => orders.filter((order) => isCollectibleOrder(order.estado)),
    [orders],
  );
  const [selectedOrderId, setSelectedOrderId] = useState(() => {
    if (initialPayment) return initialPayment.pedido_id;
    if (initialOrderId && collectibleOrders.some((o) => o.id === initialOrderId)) {
      return initialOrderId;
    }
    return collectibleOrders[0]?.id ?? "";
  });
  const [paymentDate, setPaymentDate] = useState(
    initialPayment ? toLocalDateIso(initialPayment.fecha_cobro) : getTodayIso(),
  );
  const [amountInput, setAmountInput] = useState(
    initialPayment ? String(initialPayment.monto) : "",
  );
  const [currency, setCurrency] = useState<Currency>(() => {
    if (initialPayment) return initialPayment.moneda;
    const ref = getReferenceCurrency();
    return ref === "EUR" ? "EUR" : "USD";
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    if (initialPayment) return initialPayment.metodo_pago;
    const ref = getReferenceCurrency();
    return ref === "EUR" ? "efectivo_eur" : "efectivo_usd";
  });
  const [transactionNumber, setTransactionNumber] = useState(
    initialPayment?.numero_transaccion ?? "",
  );
  const [issuingBank, setIssuingBank] = useState(initialPayment?.banco_emisor ?? "");
  const [rateType, setRateType] = useState<"oficial" | "personalizada">(() =>
    initialPayment ? "personalizada" : "oficial",
  );
  const [officialRate, setOfficialRate] = useState(
    () => initialPayment?.tasa_aplicada ?? getStoredExchangeRate() ?? 0,
  );
  const [customRate, setCustomRate] = useState(() =>
    initialPayment?.tasa_aplicada ? String(initialPayment.tasa_aplicada) : "",
  );
  const [isLoadingRate, setIsLoadingRate] = useState(!initialPayment);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [receivedAmount, setReceivedAmount] = useState("");
  const [markVerified, setMarkVerified] = useState(false);

  const appliedRate = rateType === "oficial" ? officialRate : Number(customRate) || 0;
  const [usdRefRate, setUsdRefRate] = useState(() => getStoredExchangeRate("USD") ?? 42.5);

  useEffect(() => {
    if (initialPayment) return;
    let active = true;
    const targetCurrency = currency === "EUR" ? "EUR" : "USD";

    fetchLiveExchangeRate(targetCurrency)
      .then((bcvRate) => {
        if (!active) return;
        if (bcvRate && bcvRate > 0) {
          setOfficialRate(bcvRate);
        } else {
          const cached = getStoredExchangeRate(targetCurrency);
          const provider = getDataProvider();
          provider.getTasaActual(targetCurrency).then((row) => {
            if (!active) return;
            const systemRate = cached ?? row?.tasa ?? (targetCurrency === "EUR" ? 46.2 : 42.5);
            setOfficialRate(systemRate);
          });
        }
      })
      .catch(() => {
        if (!active) return;
        const cached = getStoredExchangeRate(targetCurrency);
        if (cached) setOfficialRate(cached);
      })
      .finally(() => {
        if (active) setIsLoadingRate(false);
      });

    return () => {
      active = false;
    };
  }, [currency, initialPayment]);

  useEffect(() => {
    if (currency !== "EUR") return;
    let active = true;
    fetchLiveExchangeRate("USD").then((usdRate) => {
      if (active && usdRate && usdRate > 0) {
        setUsdRefRate(usdRate);
      }
    });
    return () => {
      active = false;
    };
  }, [currency]);

  useEffect(() => {
    function handleRateUpdated(e: Event) {
      const custom = e as CustomEvent<{ tasa?: number; moneda_origen?: "USD" | "EUR" }>;
      if (custom.detail?.tasa) {
        const eventCurrency = custom.detail.moneda_origen ?? "USD";
        const currentCurrency = currency === "EUR" ? "EUR" : "USD";
        if (eventCurrency === currentCurrency) {
          setOfficialRate(custom.detail.tasa);
        }
      }
    }
    window.addEventListener("tasa:actualizada", handleRateUpdated);
    return () => {
      window.removeEventListener("tasa:actualizada", handleRateUpdated);
    };
  }, [currency]);

  useEffect(() => {
    let active = true;
    getDataProvider()
      .listProfiles()
      .then((list) => {
        if (!active) return;
        setProfiles(list);
        if (isManagement && !initialPayment) {
          const collectors = list.filter((p) => p.role === "cobrador" || p.role === "supervisor");
          if (collectors.length > 0) {
            setCollectedBy((prev) => prev || collectors[0].id);
          }
        }
      });
    return () => {
      active = false;
    };
  }, [isManagement, initialPayment]);

  const collectorProfiles = useMemo(
    () =>
      profiles
        .filter((p) => p.role === "cobrador" || p.role === "supervisor")
        .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" })),
    [profiles],
  );
  const collectedByName = useMemo(() => {
    const id = collectedBy || user?.id || "";
    return profiles.find((p) => p.id === id)?.name ?? "—";
  }, [profiles, collectedBy, user?.id]);

  const availableMethods =
    currency === "USD" ? USD_METHODS : currency === "EUR" ? EUR_METHODS : VES_METHODS;
  const requiresTransaction = METHODS_WITH_TRANSACTION.includes(paymentMethod);
  const requiresBank = METHODS_WITH_BANK.includes(paymentMethod);

  function changePaymentMethod(method: PaymentMethod) {
    setPaymentMethod(method);
    if (!METHODS_WITH_BANK.includes(method)) setIssuingBank("");
    if (!METHODS_WITH_TRANSACTION.includes(method)) setTransactionNumber("");
  }

  function changeCurrency(nextCurrency: Currency) {
    setCurrency(nextCurrency);
    const nextMethods =
      nextCurrency === "USD" ? USD_METHODS : nextCurrency === "EUR" ? EUR_METHODS : VES_METHODS;
    if (!nextMethods.includes(paymentMethod)) changePaymentMethod(nextMethods[0]);
    if (nextCurrency === "USD") setIssuingBank("");
  }

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;
  const pendingBalance = selectedOrder ? getPendingBalanceUsd(selectedOrder) : 0;
  const [customer, setCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    if (!selectedOrder) return;
    let active = true;
    getDataProvider()
      .getCliente(selectedOrder.cliente_id)
      .then((c) => {
        if (active) setCustomer(c);
      });
    return () => {
      active = false;
    };
  }, [selectedOrder]);

  const numericAmount = Number(amountInput.replace(",", "."));
  const amountUsd =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? convertPaymentToUsd(numericAmount, currency, appliedRate, usdRefRate)
      : 0;

  async function refreshRate() {
    setIsLoadingRate(true);
    try {
      const targetCurrency = currency === "EUR" ? "EUR" : "USD";
      const rate = await fetchLiveExchangeRate(targetCurrency);
      if (rate) {
        setOfficialRate(rate);
        setStoredExchangeRate(rate, targetCurrency);
      } else {
        setError(
          `No hay conexión para consultar el BCV (${targetCurrency}). Puedes usar una tasa personalizada.`,
        );
      }
    } finally {
      setIsLoadingRate(false);
    }
  }

  async function savePayment() {
    setError(null);
    if (!user) {
      setError("Tu sesión no está activa. Vuelve a entrar.");
      return;
    }
    if (!selectedOrder) {
      setError("Selecciona un pedido.");
      return;
    }
    if (!isEditing && isManagement && !collectedBy) {
      setError("Elige quién cobró el pago.");
      return;
    }
    if (!isEditing && !isCollectibleOrder(selectedOrder.estado)) {
      setError(
        "Este pedido aún no ha sido entregado. Primero registra la entrega para poder cobrar.",
      );
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Ingresa un monto mayor a cero.");
      return;
    }
    if (paymentMethod === "saldo_a_favor") {
      const availableCredit = customer?.saldo_a_favor_usd ?? 0;
      if (numericAmount > availableCredit) {
        setError(
          `El saldo a favor disponible (${formatUsd(availableCredit)}) no alcanza para cubrir ${formatUsd(numericAmount)}.`,
        );
        return;
      }
    }
    if (currency !== "USD" && (!Number.isFinite(appliedRate) || appliedRate <= 0)) {
      setError("La tasa debe ser un número mayor a 0.");
      return;
    }
    if (requiresBank && !issuingBank) {
      setError("Elige el banco desde donde se hizo el pago.");
      return;
    }
    let cleanDigits = "";
    if (requiresTransaction) {
      cleanDigits = transactionNumber.replace(/\D/g, "");
      if (!cleanDigits) {
        setError("Escribe el número de transacción para evitar pagos duplicados.");
        return;
      }
      if (cleanDigits.length < 6) {
        setError("El número de transacción debe tener al menos 6 dígitos.");
        return;
      }
    }

    const paymentDateIso = new Date(`${paymentDate}T12:00:00`).toISOString();
    const txRef = requiresTransaction ? cleanDigits : null;
    const bank = requiresBank ? issuingBank || null : null;
    const collectorProfile = isManagement
      ? collectorProfiles.find((p) => p.id === collectedBy) ?? null
      : null;

    setIsProcessing(true);
    try {
      if (requiresTransaction) {
        const existingPayments = await getDataProvider().listCobros();
        const isDuplicate = existingPayments.some((c) => {
          if (isEditing && initialPayment && c.id === initialPayment.id) return false;
          if (c.moneda !== currency || c.monto !== numericAmount) return false;
          if ((c.numero_transaccion ?? "").replace(/\D/g, "") !== cleanDigits) return false;
          if ((c.banco_emisor ?? null) !== bank) return false;
          return toLocalDateIso(c.fecha_cobro) === paymentDate;
        });
        if (isDuplicate) {
          setError(
            "Ya existe un pago con ese número de transacción, banco, fecha y monto. Revisa antes de guardar.",
          );
          return;
        }
      }

      const provider = getDataProvider();
      if (isEditing && initialPayment) {
        await provider.updateCobro(initialPayment.id, {
          monto: numericAmount,
          moneda: currency,
          metodo_pago: paymentMethod,
          numero_transaccion: txRef,
          banco_emisor: bank,
          tasa_bcv: appliedRate,
          fecha_cobro: paymentDateIso,
          editado_por: user.id,
        });
        if (markVerified) {
          await provider.verificarCobro(initialPayment.id, true, user.id);
        }
      } else {
        await provider.createCobro({
          pedido_id: selectedOrder.id,
          cliente_id: selectedOrder.cliente_id,
          monto: numericAmount,
          moneda: currency,
          metodo_pago: paymentMethod,
          numero_transaccion: txRef,
          banco_emisor: bank,
          tasa_bcv: appliedRate,
          fecha_cobro: paymentDateIso,
          registrado_por: user.id,
          cobrador_id: collectorProfile?.role === "cobrador" ? collectorProfile.id : null,
          supervisor_id: collectorProfile?.role === "supervisor" ? collectorProfile.id : null,
        });
      }
      onSaved();
    } finally {
      setIsProcessing(false);
    }
  }

  return {
    user,
    isEditing,
    isManagement,
    collectibleOrders,
    selectedOrderId,
    setSelectedOrderId,
    selectedOrder,
    pendingBalance,
    customer,
    collectorProfiles,
    collectedBy,
    setCollectedBy,
    collectedByName,
    paymentDate,
    setPaymentDate,
    amountInput,
    setAmountInput,
    currency,
    changeCurrency,
    paymentMethod,
    changePaymentMethod,
    availableMethods,
    requiresTransaction,
    requiresBank,
    transactionNumber,
    setTransactionNumber,
    issuingBank,
    setIssuingBank,
    rateType,
    setRateType,
    officialRate,
    customRate,
    setCustomRate,
    appliedRate,
    isLoadingRate,
    refreshRate,
    receivedAmount,
    setReceivedAmount,
    markVerified,
    setMarkVerified,
    numericAmount,
    amountUsd,
    error,
    setError,
    isProcessing,
    savePayment,
  };
}
