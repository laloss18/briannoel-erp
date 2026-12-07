"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  Check,
  Hash,
  Info,
  Landmark,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { AttributeChipRow, type AttributeChip } from "@/components/ui/attribute-chip-row";
import { Button } from "@/components/ui/button";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { Input, Select } from "@/components/ui/input";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import {
  SearchableListPopover,
  type SearchableOption,
} from "@/components/ui/searchable-list-popover";
import { Spinner } from "@/components/ui/spinner";
import { formatDate, formatNumber, formatUsd, formatVes } from "@/lib/utils/format";
import { PAYMENT_METHOD_LABELS, CURRENCY_LABELS } from "@/lib/utils/labels";
import { formatOrderNumber } from "@/lib/domain/orders";
import { VENEZUELAN_BANKS } from "@/lib/domain/banks";
import { canVerifyPayment } from "@/lib/domain/permissions";
import { cn } from "@/lib/utils/cn";
import { addDays, getTodayIso, subtractDays } from "@/lib/utils/date";
import { usePaymentForm } from "@/lib/hooks/use-payment-form";
import type { Currency, Order, Payment, PaymentMethod } from "@/types";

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

type PopoverKey = "date" | "collector" | "bank" | "transaction";

const EMPTY_ORDERS: Order[] = [];

function getPaymentMethodDisplayLabel(method: PaymentMethod): string {
  switch (method) {
    case "efectivo_bs":
    case "efectivo_usd":
    case "efectivo_eur":
      return "Efectivo";
    case "pago_movil":
      return "Pago Móvil";
    case "transferencia":
    case "transferencia_eur":
      return "Transferencia";
    case "zelle":
      return "Zelle";
    case "binance":
      return "Binance";
    case "saldo_a_favor":
      return "Billetera";
    default:
      return PAYMENT_METHOD_LABELS[method] || method;
  }
}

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

  const {
    user,
    isEditing,
    isManagement,
    collectibleOrders,
    selectedOrderId,
    setSelectedOrderId,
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
    markVerified,
    setMarkVerified,
    numericAmount,
    amountUsd,
    error,
    setError,
    isProcessing,
    savePayment,
  } = usePaymentForm({
    orders,
    initialOrderId,
    initialPayment,
    onSaved,
  });

  const [activePopover, setActivePopover] = useState<PopoverKey | null>(null);
  const [collectorSearch, setCollectorSearch] = useState("");
  const [bankSearch, setBankSearch] = useState("");
  const [showKeypad, setShowKeypad] = useState(false);
  const chipsContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activePopover) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (chipsContainerRef.current && !chipsContainerRef.current.contains(event.target as Node)) {
        setActivePopover(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [activePopover]);

  const togglePopover = (key: PopoverKey) => {
    setShowKeypad(false);
    setActivePopover((prev) => {
      const next = prev === key ? null : key;
      if (next === "collector") setCollectorSearch("");
      if (next === "bank") setBankSearch("");
      return next;
    });
  };

  const handleDigit = (digit: string) => {
    setError(null);
    if (digit === ",") {
      if (amountInput.includes(".") || amountInput.includes(",")) return;
      setAmountInput((prev) => (prev ? `${prev}.` : "0."));
      return;
    }
    if (digit === "00") {
      if (!amountInput || amountInput === "0") return;
      setAmountInput((prev) => `${prev}00`);
      return;
    }
    if (amountInput === "0") {
      setAmountInput(digit);
      return;
    }
    setAmountInput((prev) => `${prev}${digit}`);
  };

  const collectorOptions = useMemo<SearchableOption[]>(
    () => collectorProfiles.map((p) => ({ id: p.id, label: p.name })),
    [collectorProfiles],
  );
  const bankOptions = useMemo<SearchableOption[]>(
    () => VENEZUELAN_BANKS.map((bank) => ({ id: bank, label: bank })),
    [],
  );

  if (!isEditing && collectibleOrders.length === 0) {
    return (
      <p className="rounded-xl bg-warning-soft p-3 text-sm font-medium text-warning">
        No hay pedidos entregados con saldo por cobrar. Primero registra la entrega del pedido.
      </p>
    );
  }

  const currencySymbol = currency === "VES" ? "Bs" : currency === "EUR" ? "€" : "$";
  const todayIso = getTodayIso();
  const yesterdayIso = subtractDays(todayIso, 1);
  const tomorrowIso = addDays(todayIso, 1);

  const dateChipLabel =
    paymentDate === todayIso
      ? "Fecha: Hoy"
      : paymentDate === yesterdayIso
        ? "Fecha: Ayer"
        : paymentDate === tomorrowIso
          ? "Fecha: Mañana"
          : `Fecha: ${formatDate(paymentDate)}`;

  const collectorLabel =
    collectedByName && collectedByName !== "—" ? collectedByName : "Elegir cobrador";

  const quickChips: AttributeChip[] = [
    {
      id: "fecha",
      label: dateChipLabel,
      icon: <Calendar className="h-3.5 w-3.5" />,
      active: activePopover === "date",
      onClick: () => togglePopover("date"),
    },
  ];

  if (isManagement) {
    quickChips.push({
      id: "cobrador",
      label: collectorLabel,
      icon: <User className="h-3.5 w-3.5" />,
      active: activePopover === "collector",
      disabled: isEditing,
      ariaLabel: `Cobrado por: ${collectorLabel}`,
      onClick: () => {
        if (isEditing) return;
        togglePopover("collector");
      },
    });
  }

  if (requiresBank) {
    quickChips.push({
      id: "banco",
      label: issuingBank || "Banco",
      icon: <Landmark className="h-3.5 w-3.5" />,
      active: activePopover === "bank" || Boolean(issuingBank),
      ariaLabel: issuingBank ? `Banco emisor: ${issuingBank}` : "Seleccionar banco emisor",
      onClick: () => togglePopover("bank"),
    });
  }

  if (requiresTransaction) {
    quickChips.push({
      id: "referencia",
      label: transactionNumber ? `Ref: ${transactionNumber}` : "Ref.",
      icon: <Hash className="h-3.5 w-3.5" />,
      active: activePopover === "transaction" || Boolean(transactionNumber),
      ariaLabel: transactionNumber
        ? `Número de transacción: ${transactionNumber}`
        : "Ingresar número de transacción",
      onClick: () => togglePopover("transaction"),
    });
  }

  const amountSubtitle =
    currency === "VES" && amountUsd > 0 ? (
      <span>
        Equivale a <strong className="text-foreground">{formatUsd(amountUsd)}</strong>
      </span>
    ) : currency === "USD" && Number.isFinite(numericAmount) && numericAmount > 0 && appliedRate > 0 ? (
      <span>
        Equivale a <strong className="text-foreground">Bs {formatVes(numericAmount * appliedRate)}</strong> · tasa{" "}
        {formatNumber(appliedRate)} Bs/USD
      </span>
    ) : !showKeypad ? (
      <span className="text-primary font-semibold">Toca para editar monto</span>
    ) : undefined;

  const floatingKeypadNode = showKeypad ? (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/25 backdrop-blur-[1px] animate-in fade-in duration-150"
      role="dialog"
      aria-label="Teclado numérico flotante"
      onClick={() => setShowKeypad(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] md:rounded-3xl md:mb-4 bg-surface border border-border/80 shadow-float p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-4 duration-200"
      >
        <div className="flex items-center justify-between gap-2 px-2 pb-2 mb-1 border-b border-border/50">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-muted">Monto:</span>
            <span className="font-mono text-base font-extrabold text-foreground truncate">
              {currencySymbol} {amountInput || "0,00"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowKeypad(false)}
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer transition-colors"
            aria-label="Cerrar teclado numérico"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <NumericKeypad
          onDigit={handleDigit}
          onBackspace={() => setAmountInput((prev) => prev.slice(0, -1))}
          onClear={() => setAmountInput("")}
          onSubmit={() => setShowKeypad(false)}
          submitLabel="Listo"
        />
      </div>
    </div>
  ) : null;

  return (
    <div className="flex flex-col gap-3.5">
      {!isEditing && collectibleOrders.length > 1 ? (
        <CompactFieldRow label="Pedido">
          <Select
            id="cobro-pedido"
            aria-label="Pedido"
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="min-h-[44px] h-11 sm:h-9 sm:min-h-[36px] text-xs font-semibold"
          >
            {collectibleOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {getCustomerName(o.cliente_id)} · {formatOrderNumber(o)}
              </option>
            ))}
          </Select>
        </CompactFieldRow>
      ) : null}

      <CompactFieldRow label="Saldo pendiente">
        <span className="font-mono tabular-nums font-bold text-foreground">{formatUsd(pendingBalance)}</span>
      </CompactFieldRow>

      {customer?.saldo_a_favor_usd && customer.saldo_a_favor_usd > 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-success-border bg-success-soft/60 p-3 text-xs text-foreground">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-success flex items-center gap-1.5">
              <span>💳</span> Saldo a favor (Billetera)
            </span>
            <span className="text-sm font-bold font-mono tabular-nums text-success">
              {formatUsd(customer.saldo_a_favor_usd)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-success-border">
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
              className="min-h-[44px] sm:min-h-[32px] text-xs font-bold text-primary px-2.5"
            >
              Aplicar saldo a favor
            </Button>
          </div>
        </div>
      ) : null}

      <CapsuleToggle
        size="sm"
        fullWidth
        options={[
          { value: "VES", label: CURRENCY_LABELS["VES"] },
          { value: "USD", label: CURRENCY_LABELS["USD"] },
          { value: "EUR", label: CURRENCY_LABELS["EUR"] },
        ]}
        value={currency}
        onChange={(val) => changeCurrency(val as Currency)}
        className="w-full"
      />

      <button
        type="button"
        onClick={() => {
          setActivePopover(null);
          setShowKeypad((prev) => !prev);
        }}
        aria-expanded={showKeypad}
        aria-label="Editar monto con teclado numérico"
        className={cn(
          "w-full rounded-2xl transition-all cursor-pointer select-none border",
          showKeypad
            ? "border-primary/40 bg-primary-soft/20"
            : "border-transparent hover:bg-surface-muted/50",
        )}
      >
        <HeroAmountDisplay
          size="compact"
          currencySymbol={currencySymbol}
          amount={amountInput || "0,00"}
          subtitle={amountSubtitle}
        />
      </button>

      <div ref={chipsContainerRef} className="relative w-full">
        <AttributeChipRow chips={quickChips} />

        {activePopover === "date" && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 top-full mt-1.5 z-40 w-[296px] max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
          >
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <span className="font-bold text-xs text-foreground">Fecha del pago</span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                aria-label="Cerrar selector de fecha"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 py-2.5">
              {[
                { label: "Hoy", value: todayIso },
                { label: "Ayer", value: yesterdayIso },
                { label: "Mañana", value: tomorrowIso },
              ].map((quickOption) => {
                const isActive = paymentDate === quickOption.value;
                return (
                  <button
                    key={quickOption.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setPaymentDate(quickOption.value)}
                    className={cn(
                      "flex-1 min-h-[44px] rounded-full px-2.5 text-xs font-semibold transition-all cursor-pointer active:scale-95 border",
                      isActive
                        ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                        : "bg-surface-muted text-foreground border-border/60 hover:bg-border/50",
                    )}
                  >
                    {quickOption.label}
                  </button>
                );
              })}
            </div>
            <InlineCalendar
              value={paymentDate}
              onSelectDate={(selectedIso) => {
                setPaymentDate(selectedIso);
                setActivePopover(null);
              }}
            />
          </div>
        )}

        {activePopover === "collector" && isManagement && !isEditing && (
          <SearchableListPopover
            title="Cobrado por"
            closeAriaLabel="Cerrar selector de cobrador"
            listboxAriaLabel="Seleccionar cobrador"
            searchPlaceholder="Buscar cobrador…"
            searchAriaLabel="Buscar cobrador"
            searchValue={collectorSearch}
            onSearchChange={setCollectorSearch}
            options={collectorOptions}
            selectedId={collectedBy}
            emptyLabel="No se encontraron cobradores"
            onSelect={(id) => {
              setCollectedBy(id);
              setActivePopover(null);
            }}
            onClose={() => setActivePopover(null)}
          />
        )}

        {activePopover === "bank" && requiresBank && (
          <SearchableListPopover
            title="Banco emisor"
            closeAriaLabel="Cerrar selector de banco"
            listboxAriaLabel="Seleccionar banco emisor"
            searchPlaceholder="Buscar banco…"
            searchAriaLabel="Buscar banco"
            searchValue={bankSearch}
            onSearchChange={setBankSearch}
            options={bankOptions}
            selectedId={issuingBank}
            emptyLabel="No se encontraron bancos"
            onSelect={(bank) => {
              setIssuingBank(bank);
              setActivePopover(null);
            }}
            onClose={() => setActivePopover(null)}
          />
        )}

        {activePopover === "transaction" && requiresTransaction && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 right-0 sm:right-auto sm:w-72 top-full mt-1.5 z-40 p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
          >
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <span className="font-bold text-xs text-foreground">Número de transferencia / Ref.</span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                aria-label="Cerrar selector de referencia"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-col gap-2 pt-2.5">
              <Input
                id="cobro-transaccion"
                autoFocus
                inputMode="numeric"
                aria-label="Número de transacción"
                value={transactionNumber}
                onChange={(e) => setTransactionNumber(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setActivePopover(null);
                  }
                }}
                placeholder="Ej: 123456"
                className="font-mono h-10 text-sm"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">Solo números (mínimo 6 dígitos).</span>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActivePopover(null)}
                  className="min-h-[44px] px-4 text-xs font-bold"
                >
                  Listo
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">Método de pago</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {availableMethods.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => changePaymentMethod(m)}
              aria-pressed={paymentMethod === m}
              className={cn(
                "flex min-h-[44px] items-center justify-center py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border text-center",
                paymentMethod === m
                  ? "border-primary bg-primary/10 text-primary shadow-2xs ring-1 ring-primary/20"
                  : "border-border/70 bg-surface text-muted hover:text-foreground hover:bg-surface-muted",
              )}
            >
              <span>{getPaymentMethodDisplayLabel(m)}</span>
            </button>
          ))}
        </div>
      </div>

      {paymentMethod === "saldo_a_favor" && (
        <div className="rounded-2xl border border-primary/30 bg-primary-soft/40 p-3 text-xs text-foreground flex flex-col gap-1.5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <span className="font-bold text-primary flex items-center gap-1.5">
              <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Uso de Billetera (Saldo a favor)</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-foreground">
              Disponible: {formatUsd(customer?.saldo_a_favor_usd ?? 0)}
            </span>
          </div>
          <p className="text-muted leading-relaxed">
            La billetera utiliza el saldo acumulado por sobrepagos previos del cliente para amortizar esta deuda. Si el monto ingresado excede el saldo a favor, el resto deberá cobrarse con otro método.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-surface px-3.5 py-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-success animate-pulse" />
            <span className="text-muted font-medium">Tasa oficial:</span>
            <strong className="font-mono tabular-nums font-bold text-foreground">
              {officialRate > 0 ? `${officialRate.toFixed(2)} Bs` : "Consultando..."}
            </strong>
            <button
              type="button"
              onClick={refreshRate}
              disabled={isLoadingRate}
              aria-label="Actualizar tasa oficial"
              title="Actualizar tasa desde el BCV"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-primary hover:bg-primary-soft transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
            >
              {isLoadingRate ? (
                <Spinner className="h-3.5 w-3.5" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
          </div>

          {currency !== "USD" ? (
            <button
              type="button"
              onClick={() => {
                const nextType = rateType === "oficial" ? "personalizada" : "oficial";
                setRateType(nextType);
                if (nextType === "personalizada" && !customRate && officialRate > 0) {
                  setCustomRate(String(officialRate));
                }
              }}
              className="min-h-[36px] px-2.5 inline-flex items-center justify-center rounded-full bg-primary-soft/60 text-xs font-semibold text-primary hover:bg-primary-soft transition-colors cursor-pointer shrink-0"
            >
              {rateType === "oficial" ? "Personalizada" : "Oficial BCV"}
            </button>
          ) : (
            <span className="min-h-[36px] px-2.5 inline-flex items-center justify-center rounded-full bg-surface-muted/70 text-xs font-medium text-muted shrink-0">
              Base USD
            </span>
          )}
        </div>

        {currency !== "USD" && rateType === "personalizada" && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs">
            <label htmlFor="cobro-tasa" className="text-muted font-medium">
              Tasa acordada (Bs por 1 {currency}):
            </label>
            <Input
              id="cobro-tasa"
              aria-label="Tasa personalizada"
              inputMode="decimal"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder={currency === "EUR" ? "Ej: 46.50" : "Ej: 42.50"}
              className="font-mono tabular-nums min-h-[44px] h-11 sm:h-9 sm:min-h-[36px] text-xs max-w-[130px] text-right"
            />
          </div>
        )}
      </div>

      {paymentMethod !== "saldo_a_favor" && amountUsd > pendingBalance ? (
        <div className="rounded-xl border border-info-border bg-info-soft/70 p-3 text-xs text-foreground flex flex-col gap-1">
          <span className="font-bold text-info">
            ℹ️ Excedente a favor del cliente
          </span>
          <p className="text-muted leading-relaxed">
            El monto ingresado ({formatUsd(amountUsd)}) excede el saldo pendiente ({formatUsd(pendingBalance)}). El sobrante de{" "}
            <strong className="text-foreground">{formatUsd(amountUsd - pendingBalance)}</strong> se acreditará automáticamente en la billetera de saldo a favor del cliente para sus próximas compras.
          </p>
        </div>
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

      {isEditing && onCancel ? (
        <FormActionBar
          submitType="button"
          cancelLabel="Cancelar"
          submitLabel="Guardar"
          loading={isProcessing}
          onCancel={onCancel}
          onSubmit={savePayment}
          submitIcon={<Check className="h-4 w-4 shrink-0" aria-hidden />}
          className="pt-2 border-t border-border/60"
        />
      ) : (
        <Button size="lg" fullWidth disabled={isProcessing} onClick={savePayment}>
          {isProcessing ? (
            <Spinner className="h-5 w-5 mr-1.5" />
          ) : (
            <Check className="h-4 w-4 mr-1.5" aria-hidden />
          )}
          Guardar
        </Button>
      )}

      {typeof document !== "undefined" && floatingKeypadNode
        ? createPortal(floatingKeypadNode, document.body)
        : floatingKeypadNode}
    </div>
  );
}

export const CobroForm = PaymentForm;
