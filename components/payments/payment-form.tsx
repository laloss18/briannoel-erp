"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { getCollectedById } from "@/lib/domain/payments";
import { getDataProvider } from "@/lib/data";
import { formatNumber, formatUsd, formatVes } from "@/lib/utils/format";
import { PAYMENT_METHOD_LABELS, CURRENCY_LABELS } from "@/lib/utils/labels";
import { getShortId, isCollectibleOrder } from "@/lib/domain/orders";
import { VENEZUELAN_BANKS } from "@/lib/domain/banks";
import { canVerifyPayment } from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import {
  fetchOfficialExchangeRate,
  getLocalExchangeRate,
  saveLocalExchangeRate,
  getReferenceCurrency,
} from "@/lib/domain/exchange-rate";
import { cn } from "@/lib/utils/cn";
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

const USD_METHODS: PaymentMethod[] = ["efectivo_usd", "zelle", "binance", "saldo_a_favor"];
const EUR_METHODS: PaymentMethod[] = ["efectivo_eur", "transferencia_eur"];
const VES_METHODS: PaymentMethod[] = ["efectivo_bs", "pago_movil", "transferencia"];
const METHODS_WITH_TRANSACTION: PaymentMethod[] = [
  "zelle",
  "pago_movil",
  "transferencia",
  "binance",
  "transferencia_eur",
];
const METHODS_WITH_BANK: PaymentMethod[] = ["pago_movil", "transferencia", "transferencia_eur"];

export interface PaymentFormProps {
  pedidos?: Order[];
  orders?: Order[];
  pedidoIdInicial?: string;
  initialOrderId?: string;
  nombreCliente?: (clienteId: string) => string;
  getCustomerName?: (clienteId: string) => string;
  onGuardado?: () => void;
  onSaved?: () => void;
  cobroInicial?: Payment;
  initialPayment?: Payment;
  onCancelar?: () => void;
  onCancel?: () => void;
}

export type CobroFormProps = PaymentFormProps;

const EMPTY_ORDERS: Order[] = [];

export function PaymentForm({
  pedidos,
  orders: ordersProp,
  pedidoIdInicial,
  initialOrderId: initialOrderIdProp,
  nombreCliente,
  getCustomerName: getCustomerNameProp,
  onGuardado,
  onSaved: onSavedProp,
  cobroInicial,
  initialPayment: initialPaymentProp,
  onCancelar,
  onCancel: onCancelProp,
}: PaymentFormProps) {
  const orders = ordersProp ?? pedidos ?? EMPTY_ORDERS;
  const initialOrderId = initialOrderIdProp ?? pedidoIdInicial;
  const getCustomerName = getCustomerNameProp ?? nombreCliente ?? ((id: string) => id);
  const onSaved = onSavedProp ?? onGuardado ?? (() => {});
  const initialPayment = initialPaymentProp ?? cobroInicial;
  const onCancel = onCancelProp ?? onCancelar;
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
    () => initialPayment?.tasa_aplicada ?? getLocalExchangeRate() ?? 0,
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
  const [usdRefRate, setUsdRefRate] = useState(() => getLocalExchangeRate("USD") ?? 42.5);

  useEffect(() => {
    if (initialPayment) return;
    let active = true;
    const targetCurrency = currency === "EUR" ? "EUR" : "USD";

    fetchOfficialExchangeRate(targetCurrency)
      .then((bcvRate) => {
        if (!active) return;
        if (bcvRate && bcvRate > 0) {
          setOfficialRate(bcvRate);
        } else {
          const cached = getLocalExchangeRate(targetCurrency);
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
        const cached = getLocalExchangeRate(targetCurrency);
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
    fetchOfficialExchangeRate("USD").then((usdRate) => {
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
    () => profiles.filter((p) => p.role === "cobrador" || p.role === "supervisor"),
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

  const numericAmount = Number(amountInput);
  const amountUsd =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? convertPaymentToUsd(numericAmount, currency, appliedRate, usdRefRate)
      : 0;

  async function refreshRate() {
    setIsLoadingRate(true);
    try {
      const targetCurrency = currency === "EUR" ? "EUR" : "USD";
      const rate = await fetchOfficialExchangeRate(targetCurrency);
      if (rate) {
        setOfficialRate(rate);
        saveLocalExchangeRate(rate, targetCurrency);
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

  if (!isEditing && collectibleOrders.length === 0) {
    return (
      <p className="rounded-xl bg-warning-soft p-3 text-sm font-medium text-warning">
        No hay pedidos entregados con saldo por cobrar. Primero registra la entrega del pedido.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!isEditing && collectibleOrders.length > 1 ? (
        <Field label="Pedido" htmlFor="cobro-pedido">
          <Select
            id="cobro-pedido"
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
          >
            {collectibleOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {getCustomerName(o.cliente_id)} · {getShortId(o.id)}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {!isEditing && isManagement ? (
        <Field
          label="Cobrado por"
          htmlFor="cobro-cobrado-por"
          required
          hint="Cobrador o supervisor que recibió el pago."
        >
          <Select
            id="cobro-cobrado-por"
            value={collectedBy}
            onChange={(e) => setCollectedBy(e.target.value)}
          >
            <option value="">Selecciona quién cobró</option>
            {collectorProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {isEditing && isManagement ? (
        <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm">
          <span className="text-muted">Cobrado por</span>
          <span className="font-semibold text-foreground">{collectedByName}</span>
        </div>
      ) : null}

      <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-sm">
        <span className="text-muted">Saldo pendiente</span>
        <span className="font-semibold text-foreground">{formatUsd(pendingBalance)}</span>
      </div>

      {customer?.saldo_a_favor_usd && customer.saldo_a_favor_usd > 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-3.5 text-xs text-foreground">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <span>💳</span> Saldo a favor (Billetera)
            </span>
            <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
              {formatUsd(customer.saldo_a_favor_usd)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-emerald-500/20">
            <span className="text-muted">¿Deseas usar este saldo para amortizar?</span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={() => {
                changeCurrency("USD");
                changePaymentMethod("saldo_a_favor");
                const available = Math.min(customer.saldo_a_favor_usd ?? 0, pendingBalance);
                setAmountInput(String(available));
              }}
              className="text-xs font-bold text-primary h-auto p-1"
            >
              Aplicar saldo a favor
            </Button>
          </div>
        </div>
      ) : null}

      <Field label="Fecha del pago" htmlFor="cobro-fecha" required>
        <Input
          id="cobro-fecha"
          type="date"
          value={paymentDate}
          max={getTodayIso()}
          onChange={(e) => setPaymentDate(e.target.value)}
        />
      </Field>

      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">Moneda</label>
        <CapsuleToggle
          size="sm"
          options={[
            { value: "VES", label: CURRENCY_LABELS["VES"] },
            { value: "USD", label: CURRENCY_LABELS["USD"] },
            { value: "EUR", label: CURRENCY_LABELS["EUR"] },
          ]}
          value={currency}
          onChange={(val) => changeCurrency(val as Currency)}
          className="w-full"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">Método de pago</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {availableMethods.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => changePaymentMethod(m)}
              aria-pressed={paymentMethod === m}
              className={cn(
                "flex items-center justify-center py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer border text-center truncate",
                paymentMethod === m
                  ? "border-primary bg-primary/10 text-primary shadow-2xs ring-1 ring-primary/20"
                  : "border-border/70 bg-surface text-muted hover:text-foreground hover:bg-surface-muted",
              )}
            >
              <span className="truncate">{PAYMENT_METHOD_LABELS[m]}</span>
            </button>
          ))}
        </div>
      </div>

      <Field label={`Monto en ${CURRENCY_LABELS[currency]}`} htmlFor="cobro-monto" required>
        <Input
          id="cobro-monto"
          inputMode="decimal"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          placeholder="0,00"
        />
      </Field>

      {paymentMethod !== "saldo_a_favor" && amountUsd > pendingBalance ? (
        <div className="rounded-xl border border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/20 p-3 text-xs text-foreground flex flex-col gap-1">
          <span className="font-bold text-sky-700 dark:text-sky-300">
            ℹ️ Excedente a favor del cliente
          </span>
          <p className="text-muted leading-relaxed">
            El monto ingresado ({formatUsd(amountUsd)}) excede el saldo pendiente ({formatUsd(pendingBalance)}). El sobrante de{" "}
            <strong className="text-foreground">{formatUsd(amountUsd - pendingBalance)}</strong> se acreditará automáticamente en la billetera de saldo a favor del cliente para sus próximas compras.
          </p>
        </div>
      ) : null}

      <Field
        label="Monto recibido del cliente (opcional)"
        htmlFor="cobro-recibido"
        hint="Ingresa el billete o importe recibido para calcular el vuelto en vivo."
      >
        <Input
          id="cobro-recibido"
          inputMode="decimal"
          value={receivedAmount}
          onChange={(e) => setReceivedAmount(e.target.value)}
          placeholder={amountInput ? `Ej: ${amountInput}` : "0"}
        />
      </Field>

      {(() => {
        const receivedNumeric = Number(receivedAmount);
        if (!receivedAmount || Number.isNaN(receivedNumeric) || receivedNumeric <= 0) return null;
        const chargeNumeric = Number(amountInput) || 0;
        const diff = receivedNumeric - chargeNumeric;

        if (diff < 0) {
          return (
            <div className="rounded-xl border border-warning/40 bg-warning-soft/60 p-3 text-xs text-warning-foreground flex items-center justify-between">
              <span>⚠️ El monto recibido es menor al monto a cobrar.</span>
              <span className="font-bold">
                Faltan {currency === "USD" ? formatUsd(Math.abs(diff)) : formatVes(Math.abs(diff))}
              </span>
            </div>
          );
        }

        const changeInCurrency = diff;
        let changeAltText = "";
        if (currency === "USD" && appliedRate > 0) {
          changeAltText = `(${formatVes(changeInCurrency * appliedRate)})`;
        } else if (currency === "VES" && appliedRate > 0) {
          changeAltText = `(${formatUsd(changeInCurrency / appliedRate)})`;
        }

        return (
          <div className="rounded-2xl border border-success/35 bg-success-soft p-3.5 shadow-2xs flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-success">
              Vuelto a entregar al cliente
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black text-success">
                {currency === "USD" ? formatUsd(changeInCurrency) : formatVes(changeInCurrency)}
              </span>
              {changeAltText ? (
                <span className="text-xs sm:text-sm font-semibold text-muted">{changeAltText}</span>
              ) : null}
            </div>
          </div>
        );
      })()}

      {currency !== "USD" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4 shadow-2xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted select-none whitespace-nowrap">
              {currency === "EUR" ? "Tasa (EUR / Bs)" : "Tasa (USD / Bs)"}
            </span>
            <div
              role="group"
              aria-label="Modalidad de tasa de cambio"
              className="grid grid-cols-2 sm:inline-flex rounded-xl bg-surface-muted p-1 border border-border/60 text-xs shadow-2xs"
            >
              <button
                type="button"
                onClick={() => setRateType("oficial")}
                className={cn(
                  "flex h-8.5 items-center justify-center rounded-lg px-3 text-xs font-bold transition-all cursor-pointer whitespace-nowrap select-none",
                  rateType === "oficial"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-foreground",
                )}
              >
                Oficial BCV
              </button>
              <button
                type="button"
                onClick={() => {
                  setRateType("personalizada");
                  if (!customRate && officialRate > 0) {
                    setCustomRate(String(officialRate));
                  }
                }}
                className={cn(
                  "flex h-8.5 items-center justify-center rounded-lg px-3 text-xs font-bold transition-all cursor-pointer whitespace-nowrap select-none",
                  rateType === "personalizada"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-foreground",
                )}
              >
                Personalizada
              </button>
            </div>
          </div>

          {rateType === "oficial" ? (
            <div className="flex flex-col gap-2.5 rounded-xl bg-surface-muted/60 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success animate-pulse" />
                  <span className="text-xs font-medium text-muted">Tasa oficial BCV:</span>
                </div>
                <strong className="font-mono text-sm sm:text-base font-bold text-foreground whitespace-nowrap">
                  {officialRate > 0 ? `${officialRate.toFixed(2)} Bs` : "Consultando..."}
                </strong>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={refreshRate}
                disabled={isLoadingRate}
                aria-label="Actualizar tasa de cambio desde el BCV"
                title="Consultar tasa oficial del BCV ahora"
                className="h-8 w-full sm:w-auto justify-center px-3 text-xs font-semibold text-primary hover:bg-primary-soft cursor-pointer whitespace-nowrap"
              >
                {isLoadingRate ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5 shrink-0" aria-hidden />
                    Actualizar BCV
                  </>
                )}
              </Button>
            </div>
          ) : (
            <Field
              label={
                currency === "EUR"
                  ? "Tasa personalizada (Bs por 1 EUR)"
                  : "Tasa personalizada (Bs por 1 USD)"
              }
              htmlFor="cobro-tasa"
              required
              hint="Indica el valor de tasa acordado para este cobro."
            >
              <Input
                id="cobro-tasa"
                inputMode="decimal"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                placeholder={currency === "EUR" ? "Ej: 46.50" : "Ej: 42.50"}
                className="font-mono"
              />
            </Field>
          )}
        </div>
      )}

      {requiresTransaction ? (
        <Field
          label="Número de transacción"
          htmlFor="cobro-transaccion"
          required
          hint="Solo números (mínimo 6 dígitos). Evita pagos duplicados."
        >
          <Input
            id="cobro-transaccion"
            inputMode="numeric"
            value={transactionNumber}
            onChange={(e) => setTransactionNumber(e.target.value.replace(/\D/g, ""))}
            placeholder="Ej: 123456"
          />
        </Field>
      ) : null}

      {requiresBank ? (
        <Field
          label="Banco emisor"
          htmlFor="cobro-banco"
          required
          hint="Banco desde donde se hizo el pago."
        >
          <Select id="cobro-banco" value={issuingBank} onChange={(e) => setIssuingBank(e.target.value)}>
            <option value="">Selecciona el banco</option>
            {VENEZUELAN_BANKS.map((bank) => (
              <option key={bank} value={bank}>
                {bank}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {currency === "VES" && amountUsd > 0 ? (
        <p className="text-sm text-muted">
          Equivale a <span className="font-semibold text-foreground">{formatUsd(amountUsd)}</span>
        </p>
      ) : null}
      {currency === "USD" && Number.isFinite(numericAmount) && numericAmount > 0 ? (
        <p className="text-sm text-muted">
          {appliedRate > 0 ? (
            <>
              Equivale a{" "}
              <span className="font-semibold text-foreground">
                Bs {formatVes(numericAmount * appliedRate)}
              </span>{" "}
              · tasa {formatNumber(appliedRate)} Bs/USD
            </>
          ) : isLoadingRate ? (
            "Obteniendo tasa…"
          ) : (
            "Escribe la tasa de cambio arriba para ver el equivalente en Bs."
          )}
        </p>
      ) : null}
      {amountUsd > pendingBalance && pendingBalance > 0 ? (
        <p className="text-sm text-warning">
          El monto supera el saldo pendiente ({formatUsd(pendingBalance)}).
        </p>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {isEditing && user && canVerifyPayment(user.role) ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted/70 p-3">
          <p className="text-sm font-medium text-foreground">Verificación del pago</p>
          <button
            type="button"
            onClick={() => setMarkVerified((v) => !v)}
            aria-pressed={markVerified}
            className={
              markVerified
                ? "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success-soft px-4 text-sm font-semibold text-success"
                : "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-surface px-4 text-sm font-medium text-muted shadow-soft"
            }
          >
            <ShieldCheck className="h-4 w-4" aria-hidden />
            {markVerified ? "Marcado como verificado" : "Sin verificar"}
          </button>
          <p className="text-xs text-muted">
            Al guardar, la edición deja el pago sin verificar. Marca esta opción si quieres que
            quede verificado.
          </p>
        </div>
      ) : null}

      {isEditing ? (
        <div className="flex gap-3">
          {onCancel ? (
            <Button
              variant="secondary"
              size="lg"
              onClick={onCancel}
              disabled={isProcessing}
              className="flex-1"
            >
              Cancelar
            </Button>
          ) : null}
          <Button
            size="lg"
            onClick={savePayment}
            disabled={isProcessing}
            className={onCancel ? "flex-[2]" : ""}
          >
            {isProcessing ? <Spinner className="h-5 w-5" /> : null}
            Guardar cambios
          </Button>
        </div>
      ) : (
        <Button size="lg" fullWidth disabled={isProcessing} onClick={savePayment}>
          {isProcessing ? <Spinner className="h-5 w-5" /> : null}
          Guardar cobro
        </Button>
      )}
    </div>
  );
}

export const CobroForm = PaymentForm;
