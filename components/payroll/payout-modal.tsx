"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Landmark, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { cn } from "@/lib/utils/cn";
import { formatUsd, formatVes } from "@/lib/utils/format";
import type { DisbursePayrollInput } from "@/lib/data/provider";
import { roundCurrency, type CashAccount, type PayrollPeriod } from "@/types";

interface PayoutModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: DisbursePayrollInput) => Promise<void>;
  period: PayrollPeriod;
  accounts: CashAccount[];
  exchangeRate: number;
  currentUserId: string;
}

function formatNumberForKeypad(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "";
  return roundCurrency(value).toFixed(2).replace(".", ",");
}

export function PayoutModal({
  open,
  onClose,
  onSubmit,
  period,
  accounts,
  exchangeRate,
  currentUserId,
}: PayoutModalProps) {
  const safeRate = exchangeRate > 0 ? exchangeRate : 40.0;
  const alreadyPaidUsd = roundCurrency(period.monto_pagado_usd ?? 0);
  const remainingUsd = roundCurrency(Math.max(0, period.total_pagar_usd - alreadyPaidUsd));
  const isZeroPayout = remainingUsd <= 0;

  const [moneda, setMoneda] = useState<"USD" | "VES">("USD");
  const [montoStr, setMontoStr] = useState<string>(() => formatNumberForKeypad(remainingUsd));
  const [isFullRemaining, setIsFullRemaining] = useState<boolean>(true);
  const [showKeypad, setShowKeypad] = useState(false);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => a.activo && a.moneda === moneda);
  }, [accounts, moneda]);

  const [cajaOrigenId, setCajaOrigenId] = useState<string>(() => {
    const usdAccounts = accounts.filter((a) => a.activo && a.moneda === "USD");
    const preferred = usdAccounts.find((a) => a.es_predeterminada) ?? usdAccounts[0];
    return preferred?.id ?? "";
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedInput = parseVenezuelanNumber(montoStr);
  const payAmountUsd = isZeroPayout
    ? 0
    : isFullRemaining
      ? remainingUsd
      : moneda === "VES"
        ? roundCurrency(parsedInput / safeRate)
        : roundCurrency(parsedInput);

  const payAmountVes = isZeroPayout
    ? 0
    : isFullRemaining
      ? roundCurrency(remainingUsd * safeRate)
      : moneda === "VES"
        ? roundCurrency(parsedInput)
        : roundCurrency(payAmountUsd * safeRate);

  const selectedAccount = filteredAccounts.find((a) => a.id === cajaOrigenId) ?? null;

  const isInsufficientBalance = Boolean(
    !isZeroPayout &&
      selectedAccount &&
      payAmountUsd > 0 &&
      (moneda === "VES"
        ? selectedAccount.saldo_actual_ves < payAmountVes
        : selectedAccount.saldo_actual_usd < payAmountUsd),
  );

  function handleCurrencyChange(nextMoneda: "USD" | "VES") {
    setMoneda(nextMoneda);
    setError(null);
    const nextAccounts = accounts.filter((a) => a.activo && a.moneda === nextMoneda);
    const preferred = nextAccounts.find((a) => a.es_predeterminada) ?? nextAccounts[0];
    setCajaOrigenId(preferred?.id ?? "");

    if (isFullRemaining) {
      setMontoStr(
        nextMoneda === "VES"
          ? formatNumberForKeypad(remainingUsd * safeRate)
          : formatNumberForKeypad(remainingUsd),
      );
    } else {
      const converted =
        nextMoneda === "VES" ? roundCurrency(payAmountUsd * safeRate) : payAmountUsd;
      setMontoStr(formatNumberForKeypad(converted));
    }
  }

  function applyQuickShare(ratio: number) {
    setError(null);
    const full = ratio >= 1;
    setIsFullRemaining(full);
    const targetUsd = full ? remainingUsd : roundCurrency(remainingUsd * ratio);
    setMontoStr(
      moneda === "VES"
        ? formatNumberForKeypad(targetUsd * safeRate)
        : formatNumberForKeypad(targetUsd),
    );
  }

  const handleDigit = (digit: string) => {
    setError(null);
    setIsFullRemaining(false);
    setMontoStr((prev) => {
      if (!prev || prev === "0") return digit === "," ? "0," : digit;
      if (digit === "," && prev.includes(",")) return prev;
      if (prev.includes(",")) {
        const [, dec] = prev.split(",");
        if (dec && dec.length >= 2) return prev;
      }
      return prev + digit;
    });
  };

  const handleBackspace = () => {
    setError(null);
    setIsFullRemaining(false);
    setMontoStr((prev) => (prev.length <= 1 ? "" : prev.slice(0, -1)));
  };

  const handleClear = () => {
    setError(null);
    setIsFullRemaining(false);
    setMontoStr("");
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isZeroPayout) {
      if (!selectedAccount) {
        setError(`No hay una caja activa en ${moneda} seleccionada.`);
        return;
      }
      if (payAmountUsd <= 0) {
        setError("Ingresa un monto válido mayor a $0.00.");
        return;
      }
      if (payAmountUsd > remainingUsd + 0.01) {
        setError(`El abono supera el saldo pendiente (${formatUsd(remainingUsd)}).`);
        return;
      }
    }

    try {
      setSubmitting(true);
      setError(null);
      await onSubmit({
        periodId: period.id,
        cajaOrigenId: selectedAccount?.id ?? "",
        moneda,
        tasa: safeRate,
        operadorId: currentUserId,
        montoUsd: isZeroPayout ? 0 : isFullRemaining ? remainingUsd : payAmountUsd,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al pagar la nómina");
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    !submitting &&
    (isZeroPayout ||
      (Boolean(selectedAccount) && payAmountUsd > 0 && payAmountUsd <= remainingUsd + 0.01));

  const previousPayments = period.pagos_parciales ?? [];

  const floatingKeypadNode = showKeypad ? (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/25 backdrop-blur-[1px] animate-in fade-in duration-150"
      role="dialog"
      aria-label="Teclado numérico de abono"
      onClick={() => setShowKeypad(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] md:rounded-3xl md:mb-4 bg-surface border border-border/80 shadow-float p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-4 duration-200"
      >
        <div className="flex items-center justify-between gap-2 px-2 pb-2 mb-1 border-b border-border/50">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-muted">Abono:</span>
            <span className="font-mono text-base font-extrabold text-foreground truncate">
              {moneda === "VES" ? "Bs" : "$"} {montoStr || "0,00"}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowKeypad(false)}
            className="h-11 w-11 min-w-[44px] px-0 rounded-full"
            aria-label="Cerrar teclado"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <NumericKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onSubmit={() => setShowKeypad(false)}
          submitLabel="Listo"
        />
      </div>
    </div>
  ) : null;

  return (
    <SheetDrawer open={open} onClose={onClose} title="Pagar Nómina" className="max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[82vh]">
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3.5 p-4 sm:p-5">
          {error && (
            <div className="p-3 bg-danger-soft border border-danger-border text-danger text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          {/* Currency Selector */}
          {!isZeroPayout && (
            <CapsuleToggle<"USD" | "VES">
              size="sm"
              fullWidth
              value={moneda}
              ariaLabel="Moneda de pago"
              onChange={handleCurrencyChange}
              options={[
                { value: "USD", label: "Dólares (USD)" },
                { value: "VES", label: "Bolívares (VES)" },
              ]}
            />
          )}

          {/* Editable Hero Partial Amount Display */}
          <button
            type="button"
            disabled={isZeroPayout}
            onClick={() => !isZeroPayout && setShowKeypad((prev) => !prev)}
            aria-expanded={showKeypad}
            aria-label="Editar monto del abono a nómina"
            className={cn(
              "w-full rounded-2xl border px-3 py-2 transition-colors select-none",
              isZeroPayout
                ? "border-border/70 bg-surface-muted/35 cursor-default"
                : showKeypad
                  ? "border-primary/40 bg-primary-soft/20 cursor-pointer"
                  : "border-border/70 bg-surface-muted/35 hover:bg-surface-muted/60 cursor-pointer",
            )}
          >
            <p className="text-center text-xs font-bold uppercase tracking-wider text-muted">
              {alreadyPaidUsd > 0 ? `Saldo pendiente · ${period.codigo}` : `Monto a pagar · ${period.codigo}`}
            </p>
            <HeroAmountDisplay
              size="compact"
              currencySymbol={moneda === "VES" ? "Bs" : "$"}
              amount={montoStr || "0,00"}
              subtitle={
                <span className="font-mono tabular-nums">
                  {moneda === "VES" ? `≈ ${formatUsd(payAmountUsd)}` : `≈ ${formatVes(payAmountVes)}`}
                  {!isZeroPayout && (
                    <span className="font-sans text-primary font-semibold"> · Toca para abono parcial</span>
                  )}
                </span>
              }
            />
          </button>

          {/* Quick partial payout chips */}
          {!isZeroPayout && (
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {[
                { label: "25%", ratio: 0.25 },
                { label: "50%", ratio: 0.5 },
                { label: "Saldo total", ratio: 1 },
              ].map((chip) => {
                const active =
                  chip.ratio === 1
                    ? isFullRemaining
                    : !isFullRemaining && Math.abs(payAmountUsd - remainingUsd * chip.ratio) < 0.02;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => applyQuickShare(chip.ratio)}
                    className={cn(
                      "min-h-[38px] px-3.5 text-xs font-semibold rounded-full border transition-colors cursor-pointer active:scale-95",
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-surface-muted/70 border-border/60 hover:border-primary/40 text-foreground",
                    )}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Previous partial payments history */}
          {previousPayments.length > 0 && (
            <div className="p-3 rounded-2xl bg-surface-muted/50 border border-border/70 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between font-bold text-foreground">
                <span>Abonos previos ({previousPayments.length})</span>
                <span className="font-mono tabular-nums text-success">
                  {formatUsd(alreadyPaidUsd)} / {formatUsd(period.total_pagar_usd)}
                </span>
              </div>
              {previousPayments.map((pp) => (
                <div key={pp.id} className="flex items-center justify-between text-muted">
                  <span className="truncate">{pp.caja_nombre}</span>
                  <span className="font-mono tabular-nums font-semibold text-foreground shrink-0">
                    {pp.moneda === "VES"
                      ? `${formatVes(pp.monto)} (${formatUsd(pp.monto_usd)})`
                      : formatUsd(pp.monto_usd)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Zero-payout explanation OR tactile account cards */}
          {isZeroPayout ? (
            <div className="p-3 bg-success-soft/60 border border-success-border rounded-2xl text-xs text-foreground">
              El saldo pendiente es <strong>$0.00</strong>. Al confirmar, se cerrará la nómina sin
              debitar cajas.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Caja o cuenta pagadora ({moneda})
              </p>

              {filteredAccounts.length === 0 ? (
                <div className="p-3.5 rounded-2xl border border-danger-border bg-danger-soft text-xs text-danger font-medium">
                  No tienes cajas activas en {moneda}. Cambia de moneda o activa una cuenta en Flujo
                  de Efectivo.
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-44 overflow-y-auto">
                  {filteredAccounts.map((acc) => {
                    const isSelected = acc.id === selectedAccount?.id;
                    const balanceDisplay =
                      moneda === "VES"
                        ? formatVes(acc.saldo_actual_ves)
                        : formatUsd(acc.saldo_actual_usd);

                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setCajaOrigenId(acc.id)}
                        aria-pressed={isSelected}
                        className={cn(
                          "w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer active:scale-[0.99]",
                          isSelected
                            ? "bg-primary-soft/60 border-primary text-foreground"
                            : "bg-surface border-border/80 hover:border-border-strong text-foreground",
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={cn(
                              "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                              isSelected
                                ? "bg-primary text-primary-foreground"
                                : "bg-surface-muted text-muted",
                            )}
                          >
                            <Landmark className="w-4 h-4" aria-hidden />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">{acc.nombre}</p>
                            <p className="text-xs text-muted">Saldo disponible</p>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-bold shrink-0">
                          {balanceDisplay}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Non-blocking insufficient balance warning evaluated against current partial payout */}
          {isInsufficientBalance && selectedAccount && (
            <div className="p-3 bg-warning-soft border border-warning-border rounded-2xl flex items-start gap-2 text-xs text-warning">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
              <p>
                El saldo registrado en <strong>{selectedAccount.nombre}</strong> es menor al abono
                actual. Puedes continuar o reducir el monto para pagar desde otra cuenta.
              </p>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-xs text-muted justify-center">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden />
            <span>Se registrará el egreso automático en Flujo de Efectivo</span>
          </div>
        </div>

        {/* Actions */}
        <div className="shrink-0 grid grid-cols-2 gap-3 p-4 sm:p-5 pt-3 border-t border-border/60 bg-surface">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={!canSubmit}>
            <Check className="h-4 w-4 mr-1.5" aria-hidden />
            <span>
              {submitting
                ? "Procesando..."
                : !isZeroPayout && payAmountUsd < remainingUsd - 0.01
                  ? "Registrar abono"
                  : "Confirmar y pagar"}
            </span>
          </Button>
        </div>

        {typeof document !== "undefined" && floatingKeypadNode
          ? createPortal(floatingKeypadNode, document.body)
          : floatingKeypadNode}
      </form>
    </SheetDrawer>
  );
}
