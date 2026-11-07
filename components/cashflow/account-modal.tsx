"use client";

import { useState } from "react";
import { Building2, Coins, DollarSign, Globe, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { formatUsd, formatVes } from "@/lib/utils/format";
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
}

export function AccountModal({
  open,
  onClose,
  currentUserId,
  currentExchangeRate,
  onSubmit,
  editingAccount,
  onUpdate,
}: AccountModalProps) {
  const isEditing = Boolean(editingAccount);

  const [nombre, setNombre] = useState("");
  const [monedaCategoria, setMonedaCategoria] = useState<"nacional" | "internacional">("internacional");
  const [tipo, setTipo] = useState<CashAccountType>("efectivo_usd");
  const [moneda, setMoneda] = useState<Currency>("USD");
  const [saldoInicial, setSaldoInicial] = useState<string>("");
  const [activo, setActivo] = useState<boolean>(true);

  // Reajuste de saldo (modo edición)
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
      setMonedaCategoria(editingAccount.moneda === "VES" ? "nacional" : "internacional");
      setTipo(editingAccount.tipo);
      setActivo(editingAccount.activo);
      const currentAmount = editingAccount.moneda === "USD"
        ? editingAccount.saldo_actual_usd
        : editingAccount.saldo_actual_ves;
      setSaldoAjustadoStr(currentAmount.toFixed(2));
      setMotivoReajuste("");
    } else {
      setNombre("");
      setMonedaCategoria("internacional");
      setTipo("efectivo_usd");
      setMoneda("USD");
      setSaldoInicial("");
      setSaldoAjustadoStr("");
      setMotivoReajuste("");
      setActivo(true);
    }
    setError(null);
  }

  const handleCurrencyCategoryChange = (cat: "nacional" | "internacional") => {
    setMonedaCategoria(cat);
    if (cat === "nacional") {
      setMoneda("VES");
      setTipo("banco_ves");
    } else {
      setMoneda("USD");
      setTipo("efectivo_usd");
    }
  };

  const parsedSaldo = parseVenezuelanNumber(saldoInicial);
  const approxEquivalent =
    moneda === "USD" ? parsedSaldo * rate : parsedSaldo / rate;

  // Difference in edit mode
  const currentAccountBalance = editingAccount
    ? editingAccount.moneda === "USD"
      ? editingAccount.saldo_actual_usd
      : editingAccount.saldo_actual_ves
    : 0;
  const parsedAjuste = parseVenezuelanNumber(saldoAjustadoStr);
  const balanceDiff = isEditing ? Math.round((parsedAjuste - currentAccountBalance) * 100) / 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("Por favor indica un nombre para la cuenta o caja.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      if (isEditing && editingAccount && onUpdate) {
        if (balanceDiff !== 0 && !motivoReajuste.trim()) {
          setError("Indica el motivo o justificación del reajuste de saldo.");
          setIsSubmitting(false);
          return;
        }

        await onUpdate(editingAccount.id, {
          nombre: nombre.trim(),
          activo,
          saldo_ajustado: balanceDiff !== 0 ? parsedAjuste : undefined,
          motivo_reajuste: balanceDiff !== 0 ? motivoReajuste.trim() : undefined,
          registrado_por: currentUserId,
          tasa_cambio: rate,
        });
      } else {
        await onSubmit({
          nombre: nombre.trim(),
          tipo,
          moneda,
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Editar Cuenta de Tesorería" : "Nueva Cuenta / Caja"}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* Nombre de la Cuenta */}
        <div>
          <label htmlFor="account-nombre" className="block text-xs font-semibold text-foreground mb-1">
            Nombre de la cuenta o caja *
          </label>
          <input
            id="account-nombre"
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Banesco, Bóveda USD"
            className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-semibold text-foreground placeholder:text-muted/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Clasificación por Moneda (solo en creación) */}
        {!isEditing ? (
          <div className="flex flex-col gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Clasificación por moneda *
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted/60 border border-border/70">
                <button
                  type="button"
                  onClick={() => handleCurrencyCategoryChange("nacional")}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    monedaCategoria === "nacional"
                      ? "bg-surface text-primary shadow-2xs ring-1 ring-border/70"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" aria-hidden />
                  <span>Nacional (Bs)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCurrencyCategoryChange("internacional")}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    monedaCategoria === "internacional"
                      ? "bg-surface text-primary shadow-2xs ring-1 ring-border/70"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  <DollarSign className="h-3.5 w-3.5" aria-hidden />
                  <span>Internacional ($)</span>
                </button>
              </div>
            </div>

            {/* Subtipo de Instrumento en cuadrícula compacta */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                {monedaCategoria === "nacional" ? "Instrumento (Bolívares) *" : "Instrumento (Dólares) *"}
              </label>

              {monedaCategoria === "nacional" ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipo("banco_ves")}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      tipo === "banco_ves"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border/80 bg-surface hover:border-border-strong"
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-primary">
                      <Building2 className="h-3.5 w-3.5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-foreground block truncate">Banco Nacional</span>
                      <span className="text-[10px] text-muted block truncate">Pago Móvil / Transf.</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipo("efectivo_ves")}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      tipo === "efectivo_ves"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border/80 bg-surface hover:border-border-strong"
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-primary">
                      <Coins className="h-3.5 w-3.5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-foreground block truncate">Efectivo Bs</span>
                      <span className="text-[10px] text-muted block truncate">Caja Ruta / Chica</span>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipo("efectivo_usd")}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      tipo === "efectivo_usd"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border/80 bg-surface hover:border-border-strong"
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-primary">
                      <DollarSign className="h-3.5 w-3.5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-foreground block truncate">Efectivo USD</span>
                      <span className="text-[10px] text-muted block truncate">Bóveda / Cartera</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipo("cuenta_usd")}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      tipo === "cuenta_usd"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border/80 bg-surface hover:border-border-strong"
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-primary">
                      <Globe className="h-3.5 w-3.5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-foreground block truncate">Cuenta Digital</span>
                      <span className="text-[10px] text-muted block truncate">Zelle, USDT, etc.</span>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Estado activo/inactivo en modo edición */
          <div className="flex items-center gap-2 p-2.5 rounded-xl border border-border/80 bg-surface-muted/30">
            <input
              id="account-activo"
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            <label htmlFor="account-activo" className="text-xs font-semibold text-foreground cursor-pointer">
              Cuenta activa para operaciones de cobranza y egresos
            </label>
          </div>
        )}

        {/* Saldo Inicial (solo en creación) */}
        {!isEditing ? (
          <div>
            <label htmlFor="account-saldo-inicial" className="block text-xs font-semibold text-foreground mb-1">
              Saldo inicial (opcional)
            </label>
            <div className="relative">
              <input
                id="account-saldo-inicial"
                type="text"
                inputMode="decimal"
                value={saldoInicial}
                onChange={(e) => setSaldoInicial(e.target.value)}
                placeholder="0,00"
                className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-bold text-foreground placeholder:text-muted/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">
                {moneda}
              </span>
            </div>
            {parsedSaldo > 0 && (
              <span className="text-[10px] text-muted block mt-1">
                ≈ {moneda === "USD" ? formatVes(approxEquivalent) : formatUsd(approxEquivalent)} · Tasa: {formatVes(rate)}
              </span>
            )}
          </div>
        ) : (
          /* Reajuste de Saldo en Modo Edición */
          <div className="rounded-xl border border-border/80 bg-surface-muted/30 p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Saldo Actual ({editingAccount?.moneda})
              </span>
              <span className="text-xs font-bold text-foreground">
                {editingAccount?.moneda === "USD"
                  ? formatUsd(editingAccount.saldo_actual_usd)
                  : formatVes(editingAccount?.saldo_actual_ves ?? 0)}
              </span>
            </div>

            <div>
              <label htmlFor="account-saldo-ajustado" className="block text-xs font-semibold text-foreground mb-1">
                Nuevo Saldo Reajustado
              </label>
              <div className="relative">
                <input
                  id="account-saldo-ajustado"
                  type="text"
                  inputMode="decimal"
                  value={saldoAjustadoStr}
                  onChange={(e) => setSaldoAjustadoStr(e.target.value)}
                  className="w-full rounded-xl border border-border/80 bg-surface px-3 py-2 text-xs font-bold text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">
                  {editingAccount?.moneda}
                </span>
              </div>
            </div>

            {balanceDiff !== 0 && (
              <div className="flex flex-col gap-2 pt-1 border-t border-border/50">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Diferencia contable:</span>
                  <span className={`font-extrabold ${balanceDiff > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {balanceDiff > 0 ? "+" : ""}
                    {editingAccount?.moneda === "USD" ? formatUsd(balanceDiff) : formatVes(balanceDiff)}
                  </span>
                </div>

                <div>
                  <label htmlFor="account-motivo-reajuste" className="block text-xs font-bold text-foreground mb-1">
                    Motivo o justificación del reajuste *
                  </label>
                  <textarea
                    id="account-motivo-reajuste"
                    required
                    rows={2}
                    value={motivoReajuste}
                    onChange={(e) => setMotivoReajuste(e.target.value)}
                    placeholder="Ej. Arqueo físico de caja / Corrección de comisión no debitada..."
                    className="w-full rounded-xl border border-border/80 bg-surface px-3 py-1.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-border/70 pb-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 sm:h-9 justify-center text-xs font-semibold"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 sm:h-9 justify-center gap-1.5 text-xs font-bold"
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span>{isSubmitting ? "Guardando..." : isEditing ? "Actualizar Cuenta" : "Crear Cuenta"}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
