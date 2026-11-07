"use client";

import { useState } from "react";
import {
  Calendar,
  FileText,
  Fuel,
  HelpCircle,
  Plus,
  Tag,
  Truck,
  Utensils,
  Wallet,
  Wrench,
} from "lucide-react";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { Pill } from "@/components/ui/pill";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { AttributeChipRow } from "@/components/ui/attribute-chip-row";
import { Button } from "@/components/ui/button";
import { formatUsd, formatVes } from "@/lib/utils/format";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { roundCurrency } from "@/types";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, CashCategory, CashFlowCategory, Currency } from "@/types";
import type { CashMovementInput } from "@/lib/data/provider";

export interface NewExpenseModalProps {
  open: boolean;
  onClose: () => void;
  accounts: CashAccount[];
  categories?: CashCategory[];
  currentExchangeRate: number;
  currentUserId: string;
  isSupervisorOnly: boolean;
  onSubmit: (input: CashMovementInput) => Promise<void>;
  onOpenCategoriesModal?: () => void;
}

const DEFAULT_CATEGORY_OPTIONS: { value: CashFlowCategory; label: string; icon: typeof Fuel }[] = [
  { value: "combustible", label: "Combustible (Gasolina/Gasoil)", icon: Fuel },
  { value: "viaticos", label: "Viáticos / Alimentación en ruta", icon: Utensils },
  { value: "mantenimiento", label: "Mantenimiento Vehicular", icon: Wrench },
  { value: "flete", label: "Flete / Carga", icon: Truck },
  { value: "otro", label: "Otro Gasto Operativo", icon: HelpCircle },
];

export function NewExpenseModal({
  open,
  onClose,
  accounts,
  categories,
  currentExchangeRate,
  currentUserId,
  isSupervisorOnly,
  onSubmit,
  onOpenCategoriesModal,
}: NewExpenseModalProps) {
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? "");
  const [categoria, setCategoria] = useState<string>("combustible");
  const [moneda, setMoneda] = useState<Currency>("USD");
  const [montoStr, setMontoStr] = useState<string>("");
  const [referencia, setReferencia] = useState<string>("");
  const [concepto, setConcepto] = useState<string>("");
  const [fecha, setFecha] = useState<string>(() => new Date().toISOString().slice(0, 10));

  // Secondary attribute pickers visibility
  const [showAccountPicker, setShowAccountPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showRefInput, setShowRefInput] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedAccount =
    accounts.find((a) => a.id === accountId) ||
    accounts.find((a) => a.activo && (moneda === "USD" ? a.moneda === "USD" : a.moneda === "VES")) ||
    accounts[0];
  const rate = currentExchangeRate > 0 ? currentExchangeRate : 40;

  const parsedMonto = parseVenezuelanNumber(montoStr);
  const montoUsd =
    moneda === "USD" ? parsedMonto : roundCurrency(parsedMonto / (rate > 0 ? rate : 1));

  // Active Category Name
  const activeCustomCat = categories?.find((c) => c.id === categoria);
  const activeDefaultCat = DEFAULT_CATEGORY_OPTIONS.find((c) => c.value === categoria);
  const activeCategoryLabel = activeCustomCat?.nombre || activeDefaultCat?.label || "Combustible";

  // Keypad Handlers
  const handleDigit = (digit: string) => {
    setError(null);
    if (digit === ",") {
      if (montoStr.includes(",")) return;
      setMontoStr((prev) => (prev ? `${prev},` : "0,"));
      return;
    }
    if (digit === "00") {
      if (!montoStr || montoStr === "0") return;
      setMontoStr((prev) => `${prev}00`);
      return;
    }
    if (montoStr === "0") {
      setMontoStr(digit);
      return;
    }
    const parts = montoStr.split(",");
    if (parts.length === 2 && parts[1].length >= 2) return;
    setMontoStr((prev) => `${prev}${digit}`);
  };

  const handleBackspace = () => {
    setError(null);
    setMontoStr((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError(null);
    setMontoStr("");
  };

  const handleSubmit = async () => {
    if (parsedMonto <= 0) {
      setError("Indica un monto válido mayor a 0.");
      return;
    }

    if (!selectedAccount) {
      setError("Debes seleccionar una cuenta de origen.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const computedMontoUsd =
        moneda === "USD" ? parsedMonto : roundCurrency(parsedMonto / (rate > 0 ? rate : 1));

      await onSubmit({
        caja_cuenta_id: selectedAccount.id,
        tipo: "egreso",
        categoria: categoria as CashFlowCategory,
        monto: parsedMonto,
        moneda,
        monto_usd: computedMontoUsd,
        tasa_aplicada: rate,
        referencia: referencia.trim() || null,
        fecha,
        registrado_por: currentUserId,
        notas: concepto.trim() || null,
      });

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al registrar gasto.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title="Registrar Gasto"
      headerExtra={
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-black">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          <span>Egreso</span>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        {isSupervisorOnly && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
            <strong>Aviso:</strong> Este egreso requerirá aprobación de administración.
          </div>
        )}

        {/* 1. Currency Segmented Toggle (Apple-Fintech Capsule) */}
        <CapsuleToggle
          options={[
            { value: "VES", label: "Bs Bolívares" },
            { value: "USD", label: "$ Dólares" },
          ]}
          value={moneda}
          onChange={(val) => setMoneda(val as Currency)}
          className="mx-auto"
        />

        {/* 2. Hero Amount Display */}
        <HeroAmountDisplay
          currencySymbol={moneda === "VES" ? "Bs" : "$"}
          amount={montoStr || "0,00"}
          subtitle={
            parsedMonto > 0 ? (
              <span>
                ≈ {moneda === "VES" ? formatUsd(montoUsd) : formatVes(parsedMonto * rate)} · Tasa: {formatVes(rate)}
              </span>
            ) : undefined
          }
        />

        {/* 3. Account Selector Pill (Centered Rial Style) */}
        <div className="relative mx-auto w-full max-w-xs flex justify-center">
          <Pill
            icon={<Wallet className="h-3.5 w-3.5" />}
            label={
              selectedAccount
                ? `${selectedAccount.nombre} (${
                    selectedAccount.moneda === "USD"
                      ? formatUsd(selectedAccount.saldo_actual_usd)
                      : formatVes(selectedAccount.saldo_actual_ves)
                  })`
                : "Selecciona una cuenta"
            }
            active={showAccountPicker}
            onClick={() => setShowAccountPicker((prev) => !prev)}
            aria-label="Seleccionar cuenta de origen"
            className="w-full"
          />

          {/* Account Dropdown */}
          {showAccountPicker && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-2xl border border-border bg-surface p-1 shadow-lg animate-in fade-in-0 zoom-in-95 duration-100">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setAccountId(acc.id);
                    setMoneda(acc.moneda);
                    setShowAccountPicker(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                    acc.id === accountId
                      ? "bg-primary/10 text-primary font-bold"
                      : "hover:bg-surface-muted text-foreground/80",
                  )}
                >
                  <span className="truncate">{acc.nombre}</span>
                  <span className="text-[10px] text-muted shrink-0">
                    {acc.moneda === "USD"
                      ? formatUsd(acc.saldo_actual_usd)
                      : formatVes(acc.saldo_actual_ves)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 4. Description Input (Compact Field Row) */}
        <CompactFieldRow label="Descripción">
          <input
            id="expense-desc"
            type="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Tu gasto o concepto..."
            className="w-full bg-transparent text-right text-xs font-semibold text-foreground placeholder:text-muted/60 focus:outline-none"
          />
        </CompactFieldRow>

        {/* 5. Horizontal Attribute Chips (Categoría, Fecha, Referencia) */}
        <AttributeChipRow
          chips={[
            {
              id: "categoria",
              label: `Categoría: ${activeCategoryLabel}`,
              icon: <Tag className="h-3 w-3" />,
              active: showCategoryPicker,
              onClick: () => setShowCategoryPicker((prev) => !prev),
            },
            {
              id: "fecha",
              label: fecha === new Date().toISOString().slice(0, 10) ? "Hoy" : fecha,
              icon: <Calendar className="h-3 w-3" />,
              active: showDatePicker,
              onClick: () => setShowDatePicker((prev) => !prev),
            },
            {
              id: "referencia",
              label: referencia ? `Ref: ${referencia}` : "+ Referencia",
              icon: <FileText className="h-3 w-3" />,
              active: showRefInput || !!referencia,
              onClick: () => setShowRefInput((prev) => !prev),
            },
          ]}
        />

        {/* Category Picker Popover */}
        {showCategoryPicker && (
          <div className="rounded-2xl border border-border bg-surface p-2 space-y-1 shadow-sm animate-in fade-in-0 duration-150">
            <div className="flex items-center justify-between pb-1 px-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                Categoría del gasto
              </span>
              {onOpenCategoriesModal && (
                <Button
                  variant="ghost"
                  size="compact"
                  onClick={onOpenCategoriesModal}
                  className="text-[10px] text-primary h-auto p-1"
                >
                  <Plus className="h-2.5 w-2.5 mr-0.5" />
                  <span>Nueva</span>
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1 max-h-36 overflow-y-auto">
              {categories && categories.length > 0
                ? categories
                    .filter((c) => c.activo && c.tipo === "egreso")
                    .map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoria(cat.id);
                          setShowCategoryPicker(false);
                        }}
                        className={cn(
                          "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer",
                          categoria === cat.id
                            ? "bg-primary text-primary-foreground font-bold"
                            : "hover:bg-surface-muted text-foreground/80",
                        )}
                      >
                        <Tag className="h-3 w-3 shrink-0" />
                        <span className="truncate">{cat.nombre}</span>
                      </button>
                    ))
                : DEFAULT_CATEGORY_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setCategoria(opt.value);
                          setShowCategoryPicker(false);
                        }}
                        className={cn(
                          "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer",
                          categoria === opt.value
                            ? "bg-primary text-primary-foreground font-bold"
                            : "hover:bg-surface-muted text-foreground/80",
                        )}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
            </div>
          </div>
        )}

        {/* Date Picker Input */}
        {showDatePicker && (
          <div className="flex items-center gap-2 p-2 rounded-2xl bg-surface-muted/50 border border-border/80">
            <label htmlFor="expense-date" className="text-xs font-bold text-muted">
              Fecha de egreso:
            </label>
            <input
              id="expense-date"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-bold text-foreground focus:outline-none"
            />
          </div>
        )}

        {/* Reference Input */}
        {showRefInput && (
          <div className="flex items-center gap-2 p-2 rounded-2xl bg-surface-muted/50 border border-border/80">
            <label htmlFor="expense-ref" className="text-xs font-bold text-muted">
              N° Factura / Ticket:
            </label>
            <input
              id="expense-ref"
              type="text"
              value={referencia}
              onChange={(e) => setReferencia(e.target.value)}
              placeholder="Ej. FAC-1029, TICKET-01"
              className="flex-1 rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground focus:outline-none"
            />
          </div>
        )}

        {/* 6. Built-in Ergonomic Numeric Keypad */}
        <div className="mt-1 pt-1 border-t border-border/50">
          <NumericKeypad
            onDigit={handleDigit}
            onBackspace={handleBackspace}
            onClear={handleClear}
            onSubmit={handleSubmit}
            submitLabel={isSubmitting ? "Guardando..." : "Guardar Gasto"}
            submitDisabled={isSubmitting || parsedMonto <= 0}
          />
        </div>
      </div>
    </SheetDrawer>
  );
}
