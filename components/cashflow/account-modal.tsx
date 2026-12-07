"use client";

import { useState } from "react";
import { Banknote, Building2, Trash2, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Textarea } from "@/components/ui/input";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { formatUsd, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, CashAccountType, Currency } from "@/types";
import type { CreateCashAccountInput, UpdateCashAccountInput } from "@/lib/data/provider";

export interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  currentUserId: string;
  currentExchangeRate: number;
  onSubmit: (input: CreateCashAccountInput) => Promise<void>;
  editingAccount?: CashAccount | null;
  onUpdate?: (id: string, patch: UpdateCashAccountInput) => Promise<void>;
  onDelete?: (account: CashAccount) => void;
}

export function AccountModal({
  open,
  onClose,
  currentUserId,
  currentExchangeRate,
  onSubmit,
  editingAccount,
  onUpdate,
  onDelete,
}: AccountModalProps) {
  const isEditing = Boolean(editingAccount);

  const [nombre, setNombre] = useState(editingAccount?.nombre ?? "");
  const [moneda, setMoneda] = useState<Currency>(editingAccount?.moneda ?? "USD");
  const [tipo, setTipo] = useState<CashAccountType>(editingAccount?.tipo ?? "efectivo_usd");
  const [saldoInicial, setSaldoInicial] = useState<string>("");
  const [activo, setActivo] = useState<boolean>(editingAccount?.activo ?? true);
  const [esPredeterminada, setEsPredeterminada] = useState<boolean>(
    Boolean(editingAccount?.es_predeterminada),
  );

  const [saldoAjustadoStr, setSaldoAjustadoStr] = useState<string>("");
  const [motivoReajuste, setMotivoReajuste] = useState<string>("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rate = currentExchangeRate > 0 ? currentExchangeRate : 40;

  const [prevEditingAccount, setPrevEditingAccount] = useState<CashAccount | null | undefined>(editingAccount);
  const [prevOpen, setPrevOpen] = useState(open);
  if (editingAccount !== prevEditingAccount || open !== prevOpen) {
    setPrevEditingAccount(editingAccount);
    setPrevOpen(open);
    if (editingAccount) {
      setNombre(editingAccount.nombre);
      setMoneda(editingAccount.moneda);
      setTipo(editingAccount.tipo);
      setActivo(editingAccount.activo);
      setEsPredeterminada(Boolean(editingAccount.es_predeterminada));
      setSaldoAjustadoStr("");
      setMotivoReajuste("");
    } else {
      setNombre("");
      setMoneda("USD");
      setTipo("efectivo_usd");
      setSaldoInicial("");
      setSaldoAjustadoStr("");
      setMotivoReajuste("");
      setActivo(true);
      setEsPredeterminada(false);
    }
    setError(null);
  }

  const handleCurrencyChange = (nextMoneda: Currency) => {
    setMoneda(nextMoneda);
    if (tipo === "efectivo_usd" || tipo === "efectivo_ves") {
      setTipo(nextMoneda === "VES" ? "efectivo_ves" : "efectivo_usd");
    }
  };

  const parsedSaldo = parseVenezuelanNumber(saldoInicial);
  const approxEquivalent = moneda === "USD" ? parsedSaldo * rate : parsedSaldo / rate;

  const currentAccountBalance = editingAccount
    ? editingAccount.moneda === "USD"
      ? editingAccount.saldo_actual_usd
      : editingAccount.saldo_actual_ves
    : 0;
  const trimmedAjuste = saldoAjustadoStr.trim();
  const hasExplicitBalance = isEditing && trimmedAjuste.length > 0 && /\d/.test(trimmedAjuste);
  const parsedAjuste = hasExplicitBalance ? parseVenezuelanNumber(trimmedAjuste) : currentAccountBalance;
  const balanceDiff =
    isEditing && hasExplicitBalance
      ? Math.round((parsedAjuste - currentAccountBalance) * 100) / 100
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("Por favor indica un nombre para la cuenta.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      if (isEditing && editingAccount && onUpdate) {
        if (hasExplicitBalance && balanceDiff !== 0 && !motivoReajuste.trim()) {
          setError("Indica el motivo o justificación del reajuste de saldo.");
          setIsSubmitting(false);
          return;
        }

        await onUpdate(editingAccount.id, {
          nombre: nombre.trim(),
          activo,
          es_predeterminada: esPredeterminada,
          saldo_ajustado: hasExplicitBalance && balanceDiff !== 0 ? parsedAjuste : undefined,
          motivo_reajuste: hasExplicitBalance && balanceDiff !== 0 ? motivoReajuste.trim() : undefined,
          registrado_por: currentUserId,
          tasa_cambio: rate,
        });
      } else {
        await onSubmit({
          nombre: nombre.trim(),
          tipo,
          moneda,
          es_predeterminada: esPredeterminada,
          saldo_inicial: parsedSaldo > 0 ? parsedSaldo : undefined,
          tasa_cambio: rate,
          registrado_por: currentUserId,
        });
      }

      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al guardar la cuenta.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const effectiveCashType: CashAccountType = moneda === "VES" ? "efectivo_ves" : "efectivo_usd";
  const instrumentOptions: { tipo: CashAccountType; label: string; icon: typeof Banknote }[] = [
    { tipo: effectiveCashType, label: "Efectivo", icon: Banknote },
    { tipo: "cuenta_usd", label: "Billetera", icon: Wallet },
    { tipo: "banco_ves", label: "Banco", icon: Building2 },
  ];

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={isEditing ? "Editar cuenta" : "Nueva cuenta"}
      headerExtra={
        isEditing && onDelete && editingAccount ? (
          <button
            type="button"
            onClick={() => {
              const target = editingAccount;
              onClose();
              onDelete(target);
            }}
            disabled={isSubmitting}
            aria-label="Eliminar cuenta"
            title="Eliminar cuenta"
            className="flex min-h-[44px] min-w-[44px] h-11 w-11 -mr-1.5 items-center justify-center rounded-full text-danger/80 hover:text-danger hover:bg-danger-soft active:scale-95 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        ) : undefined
      }
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5 p-4 sm:p-5">
        {error && (
          <div className="rounded-xl border border-danger-border bg-danger-soft p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        <CompactFieldRow label="Nombre *">
          <input
            id="account-nombre"
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Banesco, Bóveda USD"
            className="w-full px-2 py-1 text-right bg-transparent text-sm font-semibold text-foreground placeholder:text-subtle focus:outline-none"
          />
        </CompactFieldRow>

        {!isEditing && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle px-1">
              Moneda *
            </span>
            <CapsuleToggle
              size="md"
              className="w-full"
              value={moneda}
              onChange={(val) => handleCurrencyChange(val as Currency)}
              options={[
                { value: "VES", label: "Bolívares" },
                { value: "USD", label: "Dólares" },
                { value: "EUR", label: "Euros" },
              ]}
            />
          </div>
        )}

        {!isEditing && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle px-1">
              Tipo de cuenta *
            </span>
            <div className="grid grid-cols-3 gap-2">
              {instrumentOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setTipo(opt.tipo)}
                  className={cn(
                    "flex min-h-[48px] items-center justify-center gap-2 px-3 py-2.5 rounded-2xl border text-center transition-[border-color,background-color,transform] duration-150 ease-out active:scale-[0.98] cursor-pointer",
                    tipo === opt.tipo
                      ? "border-primary bg-primary-soft text-primary font-bold"
                      : "border-border/70 bg-surface hover:bg-surface-hover text-muted hover:text-foreground",
                  )}
                >
                  <opt.icon className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="text-xs font-semibold">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!isEditing ? (
          <div className="flex flex-col gap-1.5">
            <CompactFieldRow label="Saldo inicial">
              <div className="flex items-center justify-end gap-1.5 w-full min-w-0">
                <input
                  id="account-saldo-inicial"
                  type="text"
                  inputMode="decimal"
                  value={saldoInicial}
                  onChange={(e) => setSaldoInicial(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-w-0 flex-1 px-1 py-1 text-right bg-transparent text-sm font-bold font-mono tabular-nums text-foreground placeholder:text-subtle focus:outline-none"
                />
                <Badge tone="neutral" size="sm" className="font-mono shrink-0">
                  {moneda === "VES" ? "Bs" : moneda}
                </Badge>
              </div>
            </CompactFieldRow>
            <p className="text-xs text-subtle px-1">
              Opcional — puedes dejarlo en 0 y reajustarlo luego.
              {parsedSaldo > 0 && moneda !== "EUR" && (
                <span className="block mt-0.5 font-semibold font-mono tabular-nums text-muted">
                  ≈ {moneda === "USD" ? formatVes(approxEquivalent) : formatUsd(approxEquivalent)} (Tasa: {formatVes(rate)})
                </span>
              )}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-subtle whitespace-nowrap">
                Saldo actual
              </span>
              <span className="text-sm font-bold font-mono tabular-nums text-foreground whitespace-nowrap">
                {editingAccount?.moneda === "USD"
                  ? formatUsd(editingAccount.saldo_actual_usd)
                  : formatVes(editingAccount?.saldo_actual_ves ?? 0)}
              </span>
            </div>

            <CompactFieldRow label="Nuevo saldo">
              <div className="flex items-center justify-end gap-1.5 w-full min-w-0">
                <input
                  id="account-saldo-ajustado"
                  type="text"
                  inputMode="decimal"
                  aria-label="Nuevo saldo (opcional)"
                  placeholder="Sin cambios"
                  value={saldoAjustadoStr}
                  onChange={(e) => setSaldoAjustadoStr(e.target.value)}
                  className="w-full min-w-0 flex-1 px-1 py-1 text-right bg-transparent text-sm font-bold font-mono tabular-nums text-foreground placeholder:text-subtle placeholder:font-sans placeholder:font-medium placeholder:text-xs focus:outline-none"
                />
                <Badge tone="neutral" size="sm" className="font-mono shrink-0">
                  {editingAccount?.moneda}
                </Badge>
              </div>
            </CompactFieldRow>

            {!hasExplicitBalance && (
              <p className="text-xs text-subtle px-1">
                Opcional — déjalo vacío para conservar el saldo actual. Para llevarlo a 0, escribe 0.
              </p>
            )}

            {balanceDiff !== 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="text-muted font-medium">Diferencia contable:</span>
                  <span className={`font-bold font-mono tabular-nums ${balanceDiff > 0 ? "text-success" : "text-danger"}`}>
                    {balanceDiff > 0 ? "+" : ""}
                    {editingAccount?.moneda === "USD" ? formatUsd(balanceDiff) : formatVes(balanceDiff)}
                  </span>
                </div>

                <div>
                  <label htmlFor="account-motivo-reajuste" className="block text-xs font-bold text-foreground mb-1 px-1">
                    Motivo del reajuste *
                  </label>
                  <Textarea
                    id="account-motivo-reajuste"
                    required
                    rows={2}
                    value={motivoReajuste}
                    onChange={(e) => setMotivoReajuste(e.target.value)}
                    placeholder="Ej. Arqueo físico de cuenta / Corrección de comisión..."
                    className="min-h-20 border border-border/80 bg-surface px-3.5 py-2.5 text-xs font-medium focus:border-primary"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <FormActionBar
          size="md"
          cancelLabel="Cancelar"
          submitLabel="Guardar"
          loading={isSubmitting}
          onCancel={onClose}
          className="pt-3 border-t border-border/60"
        />
      </form>
    </SheetDrawer>
  );
}
