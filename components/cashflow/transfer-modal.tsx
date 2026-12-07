"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpDown, Calendar, Check, Hash, X } from "lucide-react";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { AttributeChipRow, type AttributeChip } from "@/components/ui/attribute-chip-row";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { Button } from "@/components/ui/button";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input } from "@/components/ui/input";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import { addDays, getTodayIso, subtractDays } from "@/lib/utils/date";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { cn } from "@/lib/utils/cn";
import type { CashAccount, Currency } from "@/types";
import type { TransferCashInput } from "@/lib/data/provider";

export interface TransferModalProps {
  open: boolean;
  onClose: () => void;
  accounts: CashAccount[];
  currentExchangeRate: number;
  currentUserId: string;
  onSubmit: (input: TransferCashInput) => Promise<void>;
}

type PopoverKey = "date" | "ref" | "origin" | "dest";

export function TransferModal({
  open,
  onClose,
  accounts,
  currentExchangeRate,
  currentUserId,
  onSubmit,
}: TransferModalProps) {
  const defaultAcc = accounts.find((a) => a.activo && a.es_predeterminada) || accounts[0];
  const otherAcc = accounts.find((a) => a.id !== defaultAcc?.id) || accounts[1] || accounts[0];

  const [originId, setOriginId] = useState<string>(defaultAcc?.id ?? "");
  const [destId, setDestId] = useState<string>(otherAcc?.id ?? "");
  const [moneda, setMoneda] = useState<Currency>(defaultAcc?.moneda ?? "USD");
  const [montoStr, setMontoStr] = useState<string>("");
  const [referencia, setReferencia] = useState<string>("");
  const [notas, setNotas] = useState<string>("");
  const [fecha, setFecha] = useState<string>(() => getTodayIso());

  const originAccount = accounts.find((a) => a.id === originId) || defaultAcc;
  const destAccount = accounts.find((a) => a.id === destId) || otherAcc;

  const [showKeypad, setShowKeypad] = useState(false);
  const [activePopover, setActivePopover] = useState<PopoverKey | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLFormElement>(null);

  const rate = currentExchangeRate > 0 ? currentExchangeRate : 40;
  const numMonto = parseVenezuelanNumber(montoStr);

  // Equivalente en la otra moneda
  const approxEquivalent =
    moneda === "USD" ? numMonto * rate : numMonto / (rate > 0 ? rate : 1);

  // Cerrar popovers al hacer clic fuera
  useEffect(() => {
    if (!activePopover) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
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
    setActivePopover((prev) => (prev === key ? null : key));
  };

  function handleSwapAccounts() {
    if (!originId || !destId || originId === destId) return;
    const temp = originId;
    setOriginId(destId);
    setDestId(temp);
  }

  // Teclado numérico táctil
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!originId || !destId) {
      setError("Selecciona las cuentas de origen y destino.");
      return;
    }
    if (originId === destId) {
      setError("La cuenta de destino debe ser diferente a la de origen.");
      return;
    }
    if (numMonto <= 0) {
      setError("El monto a transferir debe ser mayor a cero.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      await onSubmit({
        caja_origen_id: originId,
        caja_destino_id: destId,
        monto: numMonto,
        moneda,
        tasa_aplicada: rate,
        referencia: referencia.trim() || null,
        registrado_por: currentUserId,
        notas: notas.trim() || null,
      });

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al procesar transferencia.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Etiqueta del chip de fecha
  const todayIso = getTodayIso();
  const dateChipLabel =
    fecha === todayIso
      ? "Fecha: Hoy"
      : fecha === subtractDays(todayIso, 1)
        ? "Fecha: Ayer"
        : `Fecha: ${formatDate(fecha)}`;

  // Chips táctiles horizontales
  const quickChips: AttributeChip[] = [
    {
      id: "fecha",
      label: dateChipLabel,
      icon: <Calendar className="h-3.5 w-3.5" />,
      active: activePopover === "date",
      onClick: () => togglePopover("date"),
    },
    {
      id: "referencia",
      label: referencia ? `Ref: ${referencia}` : "Referencia",
      icon: <Hash className="h-3.5 w-3.5" />,
      active: activePopover === "ref" || Boolean(referencia),
      onClick: () => togglePopover("ref"),
    },
  ];

  // Teclado numérico flotante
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
            <span className="font-mono tabular-nums text-base font-extrabold text-foreground truncate">
              {moneda === "USD" ? "$" : moneda === "EUR" ? "€" : "Bs"} {montoStr || "0,00"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowKeypad(false)}
            className="h-11 w-11 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
            aria-label="Cerrar teclado"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <NumericKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onSubmit={() => setShowKeypad(false)}
          submitLabel="Guardar"
        />
      </div>
    </div>
  ) : null;

  return (
    <SheetDrawer
      open={open}
      onClose={onClose}
      title="Transferencia entre Cuentas"
      className="max-w-md"
    >
      <form ref={containerRef} onSubmit={handleSubmit} className="flex flex-col gap-3 p-4 sm:p-5">
        {error && (
          <div className="rounded-xl border border-danger-border bg-danger-soft p-2.5 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {/* 1. Conmutador de Moneda (3 monedas fullWidth homogeneizado) */}
        <CapsuleToggle
          value={moneda}
          options={[
            { value: "USD", label: "Dólares" },
            { value: "VES", label: "Bolívares" },
            { value: "EUR", label: "Euros" },
          ]}
          onChange={(val) => {
            const nextCurr = val as Currency;
            setMoneda(nextCurr);
            const match = accounts.find((a) => a.activo && a.moneda === nextCurr);
            if (match) setOriginId(match.id);
          }}
          size="sm"
          fullWidth
        />

        {/* 2. Hero Amount Display */}
        <button
          type="button"
          onClick={() => {
            setActivePopover(null);
            setShowKeypad((prev) => !prev);
          }}
          aria-expanded={showKeypad}
          aria-label="Ingresar monto a transferir"
          className={cn(
            "w-full rounded-2xl transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer select-none border",
            showKeypad
              ? "border-primary/40 bg-primary-soft/20"
              : "border-transparent hover:bg-surface-muted/50",
          )}
        >
          <HeroAmountDisplay
            size="compact"
            currencySymbol={moneda === "USD" ? "$" : moneda === "EUR" ? "€" : "Bs"}
            amount={montoStr || "0,00"}
            subtitle={
              numMonto > 0 ? (
                <span className="font-mono tabular-nums">
                  ≈ {moneda === "USD" ? formatVes(approxEquivalent) : formatUsd(approxEquivalent)}
                </span>
              ) : !showKeypad ? (
                <span className="text-primary font-semibold">Toca para editar monto</span>
              ) : null
            }
          />
        </button>

        {/* 3. Selector de Cuentas Desde y Hacia con Popover estilizado */}
        <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-surface p-3.5 shadow-2xs relative">
          {/* Fila Desde */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted shrink-0 w-12">
              Desde
            </span>
            <button
              type="button"
              onClick={() => togglePopover("origin")}
              aria-label="Cuenta de origen"
              className={cn(
                "flex-1 min-h-[44px] flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer text-left",
                activePopover === "origin"
                  ? "border-primary bg-primary/5 text-primary shadow-2xs font-semibold"
                  : "border-border/70 bg-surface-muted/30 hover:bg-surface-muted/60 text-foreground/90"
              )}
            >
              <span className="break-words">{originAccount?.nombre ?? "Seleccionar cuenta..."}</span>
              <span className="text-xs text-muted font-mono tabular-nums shrink-0 ml-2">
                {originAccount
                  ? originAccount.moneda === "USD"
                    ? formatUsd(originAccount.saldo_actual_usd)
                    : formatVes(originAccount.saldo_actual_ves)
                  : ""}
              </span>
            </button>
          </div>

          {/* Popover de Cuenta de Origen */}
          {activePopover === "origin" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-3 right-3 top-14 z-40 p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
            >
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="font-bold text-xs text-foreground">Cuenta de Origen</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                  aria-label="Cerrar selector de origen"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto flex flex-col gap-1 py-1">
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setOriginId(acc.id);
                      setMoneda(acc.moneda);
                      setActivePopover(null);
                    }}
                    className={cn(
                      "w-full min-h-[44px] text-left p-2 rounded-xl transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer flex items-center justify-between",
                      originId === acc.id
                        ? "bg-primary/10 text-primary font-bold"
                        : "hover:bg-surface-muted text-foreground font-medium"
                    )}
                  >
                    <span className="break-words text-xs">{acc.nombre}</span>
                    <span className="text-xs text-muted font-mono tabular-nums shrink-0 ml-2">
                      {acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Divisor con Botón Invertir (Swap) centrado respecto a los selectores */}
          <div className="flex items-center gap-3 my-1">
            <span className="w-12 shrink-0" aria-hidden="true" />
            <div className="relative flex-1 flex items-center justify-center">
              <div className="w-full border-t border-border/40" />
              {accounts.length > 1 && (
                <button
                  type="button"
                  onClick={handleSwapAccounts}
                  className="group absolute flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-primary-soft text-primary border border-primary/25 ring-4 ring-surface shadow-xs hover:bg-primary hover:text-primary-foreground hover:border-primary hover:shadow-sm transition-all duration-150 ease-out cursor-pointer active:scale-90"
                  title="Invertir cuentas"
                  aria-label="Invertir cuentas de origen y destino"
                >
                  <ArrowUpDown
                    className="h-4 w-4 transition-transform duration-200 group-hover:rotate-180"
                    aria-hidden
                  />
                </button>
              )}
            </div>
          </div>

          {/* Fila Hacia */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted shrink-0 w-12">
              Hacia
            </span>
            <button
              type="button"
              onClick={() => togglePopover("dest")}
              aria-label="Cuenta de destino"
              className={cn(
                "flex-1 min-h-[44px] flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer text-left",
                activePopover === "dest"
                  ? "border-primary bg-primary/5 text-primary shadow-2xs font-semibold"
                  : "border-border/70 bg-surface-muted/30 hover:bg-surface-muted/60 text-foreground/90"
              )}
            >
              <span className="break-words">{destAccount?.nombre ?? "Seleccionar cuenta..."}</span>
              <span className="text-xs text-muted font-mono tabular-nums shrink-0 ml-2">
                {destAccount
                  ? destAccount.moneda === "USD"
                    ? formatUsd(destAccount.saldo_actual_usd)
                    : formatVes(destAccount.saldo_actual_ves)
                  : ""}
              </span>
            </button>
          </div>

          {/* Popover de Cuenta de Destino */}
          {activePopover === "dest" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-3 right-3 top-28 z-40 p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
            >
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="font-bold text-xs text-foreground">Cuenta de Destino</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                  aria-label="Cerrar selector de destino"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto flex flex-col gap-1 py-1">
                {accounts
                  .filter((a) => a.id !== originId)
                  .map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setDestId(acc.id);
                        setActivePopover(null);
                      }}
                      className={cn(
                        "w-full min-h-[44px] text-left p-2 rounded-xl transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer flex items-center justify-between",
                        destId === acc.id
                          ? "bg-primary/10 text-primary font-bold"
                          : "hover:bg-surface-muted text-foreground font-medium"
                      )}
                    >
                      <span className="break-words text-xs">{acc.nombre}</span>
                      <span className="text-xs text-muted font-mono tabular-nums shrink-0 ml-2">
                        {acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* 4. Fila de Chips Táctiles (Fecha y Comprobante) */}
        <div className="relative w-full">
          <AttributeChipRow chips={quickChips} />

          {/* Popover de Fecha con InlineCalendar */}
          {activePopover === "date" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-1.5 z-40 w-[296px] max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
            >
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="font-bold text-xs text-foreground">Fecha de transferencia</span>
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
                  { label: "Hoy", val: todayIso },
                  { label: "Ayer", val: subtractDays(todayIso, 1) },
                  { label: "Mañana", val: addDays(todayIso, 1) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFecha(preset.val);
                      setActivePopover(null);
                    }}
                    className={`flex-1 min-h-[44px] px-2 rounded-lg text-center text-xs font-semibold border transition-colors cursor-pointer ${
                      fecha === preset.val
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-surface-muted/60 text-foreground border-border/50 hover:bg-surface-muted"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <InlineCalendar
                value={fecha}
                onSelectDate={(nextIso) => {
                  setFecha(nextIso);
                  setActivePopover(null);
                }}
              />
            </div>
          )}

          {/* Popover de Referencia */}
          {activePopover === "ref" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-1.5 z-40 w-[296px] max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
            >
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="font-bold text-xs text-foreground">Comprobante o referencia</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted cursor-pointer"
                  aria-label="Cerrar referencia"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-col gap-2 pt-2.5">
                <Input
                  id="transfer-ref"
                  autoFocus
                  placeholder="Ej. DEP-99120, PLANILLA"
                  aria-label="Número de comprobante"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setActivePopover(null);
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setActivePopover(null)}
                  className="justify-center min-h-[44px] text-xs font-bold rounded-xl cursor-pointer"
                >
                  Confirmar
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* 5. Tarjeta de Descripción */}
        <div className="flex flex-col gap-1.5 rounded-2xl border border-border/70 bg-surface p-3 transition-colors shadow-2xs">
          <label htmlFor="transfer-notes" className="text-xs font-semibold text-foreground flex items-center justify-between">
            <span>Descripción</span>
            <span className="text-xs font-normal text-muted">Opcional</span>
          </label>
          <textarea
            id="transfer-notes"
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Tu descripción o concepto de la transferencia..."
            style={{ outline: "none", boxShadow: "none" }}
            className="w-full bg-transparent text-left text-xs font-medium text-foreground placeholder:text-muted/50 border-0 outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 resize-none leading-relaxed"
          />
        </div>

        {/* 6. Cluster de Tasa de Cambio (homogeneizado con ExpenseForm) */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-surface px-3.5 py-2.5 shadow-2xs text-xs">
          <div className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-success animate-pulse" />
            <span className="text-muted font-medium">Tasa oficial:</span>
            <strong className="font-mono tabular-nums font-bold text-foreground">
              {rate.toFixed(2)} Bs
            </strong>
          </div>
          <span className="min-h-[36px] px-2.5 inline-flex items-center justify-center rounded-full bg-surface-muted/70 text-xs font-medium text-muted shrink-0">
            {moneda === "USD" && originAccount?.moneda !== "VES" && destAccount?.moneda !== "VES"
              ? "Base USD"
              : "Oficial"}
          </span>
        </div>

        {/* 6. Acciones Finales homogeneizadas (35% / 65%) */}
        <FormActionBar
          cancelLabel="Cancelar"
          submitLabel="Guardar"
          loading={isSubmitting}
          disabled={numMonto <= 0}
          onCancel={onClose}
          submitIcon={<Check className="h-4 w-4 shrink-0" aria-hidden />}
          className="pt-2 border-t border-border/60"
        />

        {/* Portal del Teclado Flotante */}
        {typeof document !== "undefined" && floatingKeypadNode
          ? createPortal(floatingKeypadNode, document.body)
          : floatingKeypadNode}
      </form>
    </SheetDrawer>
  );
}
