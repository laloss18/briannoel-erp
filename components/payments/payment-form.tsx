"use client";

import { useState } from "react";
import { Calendar, CreditCard, RefreshCw, ShieldCheck } from "lucide-react";
import { AttributeChipRow } from "@/components/ui/attribute-chip-row";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { Field } from "@/components/ui/field";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { Input, Select } from "@/components/ui/input";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { Spinner } from "@/components/ui/spinner";
import { formatNumber, formatUsd, formatVes } from "@/lib/utils/format";
import { PAYMENT_METHOD_LABELS, CURRENCY_LABELS } from "@/lib/utils/labels";
import { getShortId } from "@/lib/domain/orders";
import { VENEZUELAN_BANKS } from "@/lib/domain/banks";
import { canVerifyPayment } from "@/lib/domain/permissions";
import { cn } from "@/lib/utils/cn";
import { getTodayIso } from "@/lib/utils/date";
import { usePaymentForm } from "@/lib/hooks/use-payment-form";
import type { Currency, Order, Payment } from "@/types";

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
  } = usePaymentForm({
    orders,
    initialOrderId,
    initialPayment,
    onSaved,
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showKeypad, setShowKeypad] = useState(false);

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

  if (!isEditing && collectibleOrders.length === 0) {
    return (
      <p className="rounded-xl bg-warning-soft p-3 text-sm font-medium text-warning">
        No hay pedidos entregados con saldo por cobrar. Primero registra la entrega del pedido.
      </p>
    );
  }

  const currencySymbol = currency === "VES" ? "Bs" : currency === "EUR" ? "€" : "$";

  return (
    <div className="flex flex-col gap-3.5">
      {!isEditing && collectibleOrders.length > 1 ? (
        <CompactFieldRow label="Pedido">
          <Select
            id="cobro-pedido"
            aria-label="Pedido"
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="h-9 min-h-[36px] text-xs font-semibold"
          >
            {collectibleOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {getCustomerName(o.cliente_id)} · {getShortId(o.id)}
              </option>
            ))}
          </Select>
        </CompactFieldRow>
      ) : null}

      {!isEditing && isManagement ? (
        <CompactFieldRow label="Cobrado por *">
          <Select
            id="cobro-cobrado-por"
            aria-label="Cobrado por"
            value={collectedBy}
            onChange={(e) => setCollectedBy(e.target.value)}
            className="h-9 min-h-[36px] text-xs font-semibold"
          >
            <option value="">Selecciona quién cobró</option>
            {collectorProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </CompactFieldRow>
      ) : null}

      {isEditing && isManagement ? (
        <CompactFieldRow label="Cobrado por">
          <span className="font-semibold text-foreground">{collectedByName}</span>
        </CompactFieldRow>
      ) : null}

      <CompactFieldRow label="Saldo pendiente">
        <span className="font-mono font-bold text-foreground">{formatUsd(pendingBalance)}</span>
      </CompactFieldRow>

      {customer?.saldo_a_favor_usd && customer.saldo_a_favor_usd > 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 text-xs text-foreground">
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

      <HeroAmountDisplay
        size="compact"
        currencySymbol={currencySymbol}
        amount={amountInput || "0,00"}
        subtitle={
          currency === "VES" && amountUsd > 0 ? (
            <span>
              Equivale a <strong className="text-foreground">{formatUsd(amountUsd)}</strong>
            </span>
          ) : currency === "USD" && Number.isFinite(numericAmount) && numericAmount > 0 && appliedRate > 0 ? (
            <span>
              Equivale a <strong className="text-foreground">Bs {formatVes(numericAmount * appliedRate)}</strong> · tasa{" "}
              {formatNumber(appliedRate)} Bs/USD
            </span>
          ) : undefined
        }
      />

      <AttributeChipRow
        chips={[
          {
            id: "fecha",
            label: paymentDate === getTodayIso() ? "Fecha: Hoy" : `Fecha: ${paymentDate}`,
            icon: <Calendar className="h-3.5 w-3.5" />,
            active: showDatePicker,
            onClick: () => setShowDatePicker((prev) => !prev),
          },
          {
            id: "teclado",
            label: showKeypad ? "Ocultar teclado" : "Teclado táctil",
            icon: <CreditCard className="h-3.5 w-3.5" />,
            active: showKeypad,
            onClick: () => setShowKeypad((prev) => !prev),
          },
        ]}
      />

      {showDatePicker ? (
        <CompactFieldRow label="Fecha del pago">
          <Input
            id="cobro-fecha"
            type="date"
            value={paymentDate}
            max={getTodayIso()}
            onChange={(e) => setPaymentDate(e.target.value)}
            className="h-9 min-h-[36px] text-xs font-semibold max-w-[160px]"
          />
        </CompactFieldRow>
      ) : null}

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

      {showKeypad ? (
        <NumericKeypad
          onDigit={handleDigit}
          onBackspace={() => setAmountInput((prev) => prev.slice(0, -1))}
          onClear={() => setAmountInput("")}
          onSubmit={savePayment}
          submitDisabled={isProcessing}
          submitLabel={isEditing ? "Guardar cambios" : "Guardar cobro"}
        />
      ) : null}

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
