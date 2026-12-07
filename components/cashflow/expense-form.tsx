"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Fuel,
  Hash,
  HelpCircle,
  Layers,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Tag,
  Truck,
  User,
  Utensils,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { AttributeChipRow, type AttributeChip } from "@/components/ui/attribute-chip-row";
import { Button } from "@/components/ui/button";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { IdChip } from "@/components/ui/id-chip";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { Input } from "@/components/ui/input";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { Pill } from "@/components/ui/pill";
import {
  SearchableListPopover,
  type SearchableOption,
} from "@/components/ui/searchable-list-popover";
import { Spinner } from "@/components/ui/spinner";
import { CreditPaymentPlanCard } from "@/components/cashflow/credit-payment-plan-card";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { addDays, getTodayIso, subtractDays } from "@/lib/utils/date";
import { roundCurrency } from "@/types";
import { cn } from "@/lib/utils/cn";
import type {
  AccountPayable,
  CashAccount,
  CashCategory,
  CashFlowCategory,
  CashFlowMovement,
  CounterpartyType,
  Currency,
  InstallmentFrequency,
  Profile,
  Supplier,
} from "@/types";
import type {
  CashMovementInput,
  CreatePayableInput,
  PaySupplierInput,
} from "@/lib/data/provider";

export interface ExpenseFormProps {
  accounts: CashAccount[];
  categories?: CashCategory[];
  suppliers?: Supplier[];
  profiles?: Profile[];
  currentExchangeRate: number;
  currentUserId: string;
  isSupervisorOnly?: boolean;
  defaultTipo?: "egreso" | "ingreso";
  defaultCondicion?: "contado" | "credito";
  initialMovement?: CashFlowMovement | null;
  linkedPayable?: AccountPayable | null;
  linkedPayableCounterparty?: string;
  onTipoMovimientoChange?: (tipo: "egreso" | "ingreso") => void;
  onSubmit: (input: CashMovementInput) => Promise<void>;
  onSubmitCredit?: (input: CreatePayableInput) => Promise<void>;
  onSubmitPayable?: (input: PaySupplierInput) => Promise<void>;
  onCancel?: () => void;
  onOpenCategoriesModal?: () => void;
}

const DEFAULT_EXPENSE_CATEGORIES: { value: CashFlowCategory; label: string; icon: typeof Fuel }[] = [
  { value: "combustible", label: "Combustible", icon: Fuel },
  { value: "viaticos", label: "Viáticos", icon: Utensils },
  { value: "mantenimiento", label: "Mantenimiento", icon: Wrench },
  { value: "flete", label: "Flete", icon: Truck },
  { value: "pago_proveedor", label: "Pago de Deuda", icon: Receipt },
  { value: "otro", label: "Otro Egreso", icon: HelpCircle },
];

const DEFAULT_INCOME_CATEGORIES: { value: CashFlowCategory; label: string; icon: typeof Fuel }[] = [
  { value: "cobro_pedido", label: "Cobro de Pedido", icon: Receipt },
  { value: "reembolso", label: "Reembolsos", icon: RotateCcw },
  { value: "otro", label: "Otro Ingreso", icon: HelpCircle },
];

type PopoverKey = "category" | "date" | "ref" | "account" | "counterparty" | "installments";

interface CounterpartySelection {
  tipo: CounterpartyType;
  id: string | null;
  nombre: string;
}

export function ExpenseForm({
  accounts,
  categories,
  suppliers = [],
  profiles = [],
  currentExchangeRate,
  currentUserId,
  defaultTipo = "egreso",
  defaultCondicion = "contado",
  initialMovement,
  linkedPayable,
  linkedPayableCounterparty,
  onTipoMovimientoChange,
  onSubmit,
  onSubmitCredit,
  onSubmitPayable,
  onCancel,
  onOpenCategoriesModal,
}: ExpenseFormProps) {
  const isEditing = Boolean(initialMovement);
  const isPayablePayment = Boolean(linkedPayable);
  const supportsCredit = Boolean(onSubmitCredit) && !isEditing && !isPayablePayment;
  const officialRate = currentExchangeRate > 0 ? currentExchangeRate : 40;

  const [tipoMovimiento, setTipoMovimiento] = useState<"egreso" | "ingreso">(
    linkedPayable
      ? linkedPayable.tipo === "ingreso"
        ? "ingreso"
        : "egreso"
      : initialMovement?.tipo === "ingreso"
        ? "ingreso"
        : initialMovement?.tipo === "egreso"
          ? "egreso"
          : defaultTipo,
  );
  const [condicionPago, setCondicionPago] = useState<"contado" | "credito">(
    supportsCredit ? defaultCondicion : "contado",
  );
  const defaultAcc = accounts.find((a) => a.activo && a.es_predeterminada) || accounts[0];
  const [moneda, setMoneda] = useState<Currency>(
    linkedPayable?.moneda ?? initialMovement?.moneda ?? defaultAcc?.moneda ?? "USD",
  );
  const [accountId, setAccountId] = useState<string>(initialMovement?.caja_cuenta_id ?? defaultAcc?.id ?? "");
  const [counterparty, setCounterparty] = useState<CounterpartySelection | null>(() =>
    suppliers[0] ? { tipo: "proveedor", id: suppliers[0].id, nombre: suppliers[0].nombre } : null,
  );
  const [counterpartySearch, setCounterpartySearch] = useState("");
  const [numeroCuotas, setNumeroCuotas] = useState<number>(1);
  const [frecuenciaCuotas, setFrecuenciaCuotas] = useState<InstallmentFrequency>("unica");
  const [inicialStr, setInicialStr] = useState<string>("");
  const [categoria, setCategoria] = useState<string>(
    linkedPayable
      ? linkedPayable.tipo === "ingreso"
        ? "cobro_pedido"
        : "pago_proveedor"
      : initialMovement?.categoria ?? (defaultTipo === "ingreso" ? "cobro_pedido" : "combustible"),
  );
  const [montoStr, setMontoStr] = useState<string>(() => {
    if (linkedPayable) {
      const initialAmount =
        linkedPayable.moneda === "VES"
          ? roundCurrency(linkedPayable.saldo_pendiente_usd * officialRate)
          : linkedPayable.saldo_pendiente_usd;
      return initialAmount.toFixed(2).replace(".", ",");
    }
    return initialMovement ? initialMovement.monto.toString().replace(".", ",") : "";
  });
  const [referencia, setReferencia] = useState<string>(initialMovement?.referencia ?? "");
  const [concepto, setConcepto] = useState<string>(initialMovement?.notas ?? "");
  const [fecha, setFecha] = useState<string>(() =>
    initialMovement?.fecha ? initialMovement.fecha.slice(0, 10) : getTodayIso(),
  );

  // Tasa de cambio
  const [rateType, setRateType] = useState<"oficial" | "personalizada">("oficial");
  const [customRate, setCustomRate] = useState<string>("");

  // Búsqueda en selector de categorías
  const [categorySearch, setCategorySearch] = useState("");

  // Popovers y teclado táctil (oculto inicialmente; se despliega al dar click en el monto)
  const [activePopover, setActivePopover] = useState<PopoverKey | null>(null);
  const [showKeypad, setShowKeypad] = useState(false);
  const chipsContainerRef = useRef<HTMLDivElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appliedRate =
    rateType === "personalizada" && parseFloat(customRate.replace(",", ".")) > 0
      ? parseFloat(customRate.replace(",", "."))
      : officialRate;

  const [prevDefaultTipo, setPrevDefaultTipo] = useState(defaultTipo);
  if (defaultTipo !== prevDefaultTipo && !isPayablePayment) {
    setPrevDefaultTipo(defaultTipo);
    setTipoMovimiento(defaultTipo);
    setCategoria(defaultTipo === "ingreso" ? "cobro_pedido" : "combustible");
  }

  // Cerrar popovers al hacer clic fuera de cualquier contenedor de popover
  useEffect(() => {
    if (!activePopover) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-popover-container]")) return;
      setActivePopover(null);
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
      if (next === "category") setCategorySearch("");
      if (next === "counterparty") setCounterpartySearch("");
      return next;
    });
  };

  // Cuenta seleccionada
  const selectedAccount =
    accounts.find((a) => a.id === accountId) ||
    accounts.find((a) => a.activo && a.es_predeterminada) ||
    accounts.find((a) => a.activo && a.moneda === moneda) ||
    accounts[0];

  const handleCurrencyChange = (nextCurrency: Currency) => {
    setMoneda(nextCurrency);
  };

  const parsedMonto = parseVenezuelanNumber(montoStr);
  const montoUsd =
    moneda === "USD"
      ? parsedMonto
      : roundCurrency(parsedMonto / (appliedRate > 0 ? appliedRate : 1));

  // Manejadores del Teclado Numérico
  const handleDigit = (digit: string) => {
    setMontoStr((prev) => {
      if (!prev || prev === "0") return digit;
      if (digit === "," && prev.includes(",")) return prev;
      // Limitar a 2 decimales si ya hay coma
      if (prev.includes(",")) {
        const [, dec] = prev.split(",");
        if (dec && dec.length >= 2) return prev;
      }
      return prev + digit;
    });
  };

  const handleBackspace = () => {
    setMontoStr((prev) => {
      if (!prev || prev.length <= 1) return "";
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    setMontoStr("");
  };

  const handleSubmit = async () => {
    setError(null);
    if (parsedMonto <= 0) {
      setError("El monto debe ser mayor a 0.");
      return;
    }

    if (linkedPayable && onSubmitPayable) {
      if (!selectedAccount) {
        setError("Debes seleccionar una cuenta de origen.");
        return;
      }
      if (montoUsd > linkedPayable.saldo_pendiente_usd + 0.05) {
        setError(
          `El monto ingresado (${formatUsd(montoUsd)}) supera el saldo pendiente (${formatUsd(linkedPayable.saldo_pendiente_usd)}).`,
        );
        return;
      }
      try {
        setIsSubmitting(true);
        await onSubmitPayable({
          cuenta_por_pagar_id: linkedPayable.id,
          caja_cuenta_id: selectedAccount.id,
          monto: parsedMonto,
          moneda,
          tasa_aplicada: appliedRate,
          referencia: referencia.trim() || undefined,
          registrado_por: currentUserId,
          notas: concepto.trim() || undefined,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al procesar el abono de la factura.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (condicionPago === "credito" && onSubmitCredit) {
      if (!counterparty || !counterparty.nombre.trim()) {
        setError("Selecciona o escribe un acreedor o deudor.");
        return;
      }
      if (inicialUsd > montoUsd + 0.01) {
        setError("La inicial no puede superar el monto total.");
        return;
      }
      if (inicialUsd > 0.01 && !selectedAccount) {
        setError("Selecciona la cuenta donde se registró la inicial.");
        return;
      }
      try {
        setIsSubmitting(true);
        await onSubmitCredit({
          proveedor_id: counterparty.tipo === "proveedor" ? (counterparty.id ?? undefined) : undefined,
          contraparte_tipo: counterparty.tipo,
          contraparte_id: counterparty.id,
          contraparte_nombre: counterparty.nombre.trim(),
          tipo: tipoMovimiento,
          categoria: categoria as CashFlowCategory,
          numero_cuotas: Math.max(1, numeroCuotas),
          frecuencia_cuotas: numeroCuotas > 1 ? frecuenciaCuotas : "unica",
          numero_factura: referencia.trim() || undefined,
          concepto: concepto.trim() || activeCategoryLabel,
          monto_total: parsedMonto,
          moneda,
          tasa_aplicada: appliedRate,
          fecha_emision: getTodayIso(),
          fecha_vencimiento: fecha,
          registrado_por: currentUserId,
          notas: concepto.trim() || undefined,
          condicion_pago: "credito",
          inicial_usd: inicialUsd > 0.01 ? inicialUsd : undefined,
          caja_cuenta_id: inicialUsd > 0.01 ? selectedAccount?.id : undefined,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al registrar compromiso en cuotas.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!selectedAccount) {
      setError("Debes seleccionar una cuenta de origen.");
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        cuenta_id: selectedAccount.id,
        caja_cuenta_id: selectedAccount.id,
        tipo: tipoMovimiento,
        categoria: categoria as CashFlowCategory,
        monto: parsedMonto,
        moneda,
        monto_usd: montoUsd,
        tasa_aplicada: appliedRate,
        referencia: referencia.trim() || null,
        fecha,
        registrado_por: currentUserId,
        notas: concepto.trim() || null,
      } as CashMovementInput & { caja_cuenta_id?: string });
    } catch (err) {
      setError(err instanceof Error ? err.message : `Error al registrar ${tipoMovimiento}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currencySymbol = moneda === "VES" ? "Bs" : moneda === "EUR" ? "€" : "$";
  const todayIso = getTodayIso();
  const yesterdayIso = subtractDays(todayIso, 1);
  const tomorrowIso = addDays(todayIso, 1);

  const dateChipLabel =
    fecha === todayIso
      ? "Hoy"
      : fecha === yesterdayIso
        ? "Ayer"
        : fecha === tomorrowIso
          ? "Mañana"
          : formatDate(fecha);

  // Lista de categorías para selector con búsqueda
  const categoryOptions = useMemo<SearchableOption[]>(() => {
    const list: SearchableOption[] = [];
    if (categories && categories.length > 0) {
      categories
        .filter((c) => c.activo && (!c.tipo || c.tipo === tipoMovimiento))
        .forEach((c) => list.push({ id: c.id, label: c.nombre }));
    }
    const defaultList =
      tipoMovimiento === "ingreso"
        ? DEFAULT_INCOME_CATEGORIES
        : DEFAULT_EXPENSE_CATEGORIES;
    defaultList.forEach((def) => {
      if (!list.some((item) => item.id === def.value)) {
        list.push({ id: def.value, label: def.label });
      }
    });
    return list;
  }, [categories, tipoMovimiento]);

  const activeCategory = categoryOptions.find((c) => c.id === categoria);
  const activeCategoryLabel = activeCategory?.label ?? "Combustible";

  // Fila unificada de chips horizontales táctiles: orden invariable (Fecha -> Categoría -> Ref. -> Modalidad)
  const quickChips: AttributeChip[] = [
    {
      id: "fecha",
      label: `Fecha: ${dateChipLabel}`,
      icon: <Calendar className="h-3.5 w-3.5" />,
      active: activePopover === "date",
      onClick: () => togglePopover("date"),
    },
    {
      id: "categoria",
      label: activeCategoryLabel,
      ariaLabel: `Categoría: ${activeCategoryLabel}`,
      icon: <Tag className="h-3.5 w-3.5" />,
      active: activePopover === "category",
      onClick: () => togglePopover("category"),
    },
    {
      id: "referencia",
      label: referencia ? `Ref: ${referencia}` : "Ref.",
      ariaLabel: referencia ? `Referencia: ${referencia}` : "Referencia o número de factura",
      icon: <Hash className="h-3.5 w-3.5" />,
      active: activePopover === "ref" || Boolean(referencia),
      onClick: () => togglePopover("ref"),
    },
    ...(supportsCredit
      ? [
          {
            id: "condicion",
            label: condicionPago === "credito" ? "Crédito" : "Contado",
            ariaLabel: `Modalidad de pago: ${condicionPago === "credito" ? "Crédito" : "Contado"}`,
            icon: <Layers className="h-3.5 w-3.5" />,
            active: condicionPago === "credito",
            onClick: () => {
              const nextMode = condicionPago === "contado" ? "credito" : "contado";
              setCondicionPago(nextMode);
              setActivePopover(null);
              if (nextMode === "credito" && fecha === todayIso) {
                setFecha(addDays(todayIso, 15));
              } else if (nextMode === "contado") {
                setFecha(todayIso);
              }
            },
          } satisfies AttributeChip,
        ]
      : []),
  ];

  const filteredSuppliers = useMemo(() => {
    const q = counterpartySearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => s.nombre.toLowerCase().includes(q));
  }, [suppliers, counterpartySearch]);

  const filteredProfiles = useMemo(() => {
    const q = counterpartySearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((p) => p.name.toLowerCase().includes(q));
  }, [profiles, counterpartySearch]);

  const parsedInicial = parseVenezuelanNumber(inicialStr);
  const inicialUsd =
    moneda === "USD"
      ? parsedInicial
      : moneda === "EUR"
        ? roundCurrency(parsedInicial / 0.92)
        : roundCurrency(parsedInicial / appliedRate);
  const financedUsd = roundCurrency(Math.max(0, montoUsd - inicialUsd));
  const perInstallmentUsd = numeroCuotas > 0 ? roundCurrency(financedUsd / numeroCuotas) : financedUsd;

  // Teclado numérico flotante homogenizado con PaymentForm (botón "Listo")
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
              {currencySymbol} {montoStr || "0,00"}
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
          submitLabel="Listo"
        />
      </div>
    </div>
  ) : null;

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <div className="rounded-xl border border-danger-border bg-danger-soft p-2.5 text-xs font-semibold text-danger">
          {error}
        </div>
      )}

      {/* Banner de Factura / Compromiso vinculado */}
      {linkedPayable && (
        <div className="rounded-2xl border border-border/80 bg-surface-muted/40 p-3 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground truncate">
                {linkedPayableCounterparty || linkedPayable.contraparte_nombre || "Tercero"}
              </p>
              {linkedPayable.concepto && (
                <p className="text-xs text-muted truncate mt-0.5">{linkedPayable.concepto}</p>
              )}
            </div>
            {linkedPayable.numero_factura && (
              <IdChip tone={linkedPayable.tipo === "ingreso" ? "success" : "primary"}>
                {linkedPayable.numero_factura}
              </IdChip>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span className="text-muted">
                Pendiente:{" "}
                <strong className="text-foreground">
                  {formatUsd(linkedPayable.saldo_pendiente_usd)}
                </strong>
              </span>
              <span className="text-muted">
                Restante:{" "}
                <strong className="text-primary">
                  {formatUsd(Math.max(0, roundCurrency(linkedPayable.saldo_pendiente_usd - montoUsd)))}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                const fullAmount =
                  moneda === "VES"
                    ? roundCurrency(linkedPayable.saldo_pendiente_usd * appliedRate)
                    : linkedPayable.saldo_pendiente_usd;
                setMontoStr(fullAmount.toFixed(2).replace(".", ","));
              }}
              className="min-h-[32px] px-2.5 rounded-full bg-primary-soft/70 text-primary font-bold text-xs hover:bg-primary-soft transition-colors cursor-pointer shrink-0"
            >
              {linkedPayable.tipo === "ingreso" ? "Cobrar total" : "Pagar total"}
            </button>
          </div>
        </div>
      )}

      {/* Alternar Tipo de Movimiento: Egreso vs Ingreso (oculto cuando se abona una factura vinculada) */}
      {!isPayablePayment && (
        <div
          role="group"
          aria-label="Tipo de movimiento"
          className="grid grid-cols-2 gap-0.5 rounded-full bg-surface-muted/90 p-0.5 border border-border/60 min-h-9"
        >
          <button
            type="button"
            aria-pressed={tipoMovimiento === "egreso"}
            onClick={() => {
              setTipoMovimiento("egreso");
              setCategoria("combustible");
              onTipoMovimientoChange?.("egreso");
            }}
            className={cn(
              "flex min-h-[30px] items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer",
              tipoMovimiento === "egreso"
                ? "bg-danger-soft text-danger shadow-xs ring-1 ring-danger/35"
                : "text-muted hover:text-foreground",
            )}
          >
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>Egreso</span>
          </button>
          <button
            type="button"
            aria-pressed={tipoMovimiento === "ingreso"}
            onClick={() => {
              setTipoMovimiento("ingreso");
              setCategoria("cobro_pedido");
              onTipoMovimientoChange?.("ingreso");
            }}
            className={cn(
              "flex min-h-[30px] items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer",
              tipoMovimiento === "ingreso"
                ? "bg-success-soft text-success shadow-xs ring-1 ring-success/35"
                : "text-muted hover:text-foreground",
            )}
          >
            <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>Ingreso</span>
          </button>
        </div>
      )}

      {/* 1. Selector de Moneda (mismo tamaño y grosor que tipo de movimiento) */}
      <CapsuleToggle
        size="sm"
        fullWidth
        options={[
          { value: "USD", label: "Dólares" },
          { value: "VES", label: "Bolívares" },
          { value: "EUR", label: "Euros" },
        ]}
        value={moneda}
        onChange={(val) => handleCurrencyChange(val as Currency)}
      />

      {/* 2. Hero Amount Display interactivo (despliega teclado solo al dar clic) */}
      <button
        type="button"
        onClick={() => {
          setActivePopover(null);
          setShowKeypad((prev) => !prev);
        }}
        aria-expanded={showKeypad}
        aria-label="Editar monto con teclado numérico"
        className={cn(
          "w-full rounded-2xl transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer select-none border",
          showKeypad
            ? "border-primary/40 bg-primary-soft/20"
            : "border-transparent hover:bg-surface-muted/50"
        )}
      >
        <HeroAmountDisplay
          size="compact"
          currencySymbol={currencySymbol}
          amount={montoStr || "0,00"}
          subtitle={
            parsedMonto > 0 ? (
              <span className="font-mono tabular-nums">
                ≈ {moneda === "VES" ? formatUsd(montoUsd) : formatVes(roundCurrency(parsedMonto * appliedRate))}
              </span>
            ) : !showKeypad ? (
              <span className="text-primary font-semibold">Toca para editar monto</span>
            ) : undefined
          }
        />
      </button>

      {/* 3. Fila Horizontal de Chips (orden invariable: Fecha -> Categoría -> Ref. -> Contado/Crédito) */}
      <div ref={chipsContainerRef} data-popover-container className="relative w-full">
        <AttributeChipRow chips={quickChips} />

        {/* Popover de Categoría con Búsqueda */}
        {activePopover === "category" && (
          <SearchableListPopover
            title="Categoría"
            closeAriaLabel="Cerrar selector de categoría"
            listboxAriaLabel="Lista de categorías"
            searchPlaceholder="Buscar categoría..."
            searchAriaLabel="Buscar categoría"
            searchValue={categorySearch}
            onSearchChange={setCategorySearch}
            options={categoryOptions}
            selectedId={categoria}
            emptyLabel="Sin categorías coincidentes"
            onSelect={(id) => {
              setCategoria(id);
              setActivePopover(null);
            }}
            onClose={() => setActivePopover(null)}
            headerAction={
              onOpenCategoriesModal ? (
                <button
                  type="button"
                  onClick={() => {
                    setActivePopover(null);
                    onOpenCategoriesModal();
                  }}
                  className="text-primary hover:underline font-semibold text-xs flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-2 -my-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Registrar nueva categoría
                </button>
              ) : null
            }
          />
        )}

        {/* Popover de Fecha */}
        {activePopover === "date" && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 top-full mt-1.5 z-40 w-[296px] max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
          >
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <span className="font-bold text-xs text-foreground">
                {condicionPago === "credito" ? "Fecha de vencimiento" : "Fecha del movimiento"}
              </span>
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
              ].map((opt) => {
                const isActive = fecha === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setFecha(opt.value)}
                    className={cn(
                      "flex-1 min-h-[44px] rounded-full px-2.5 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer active:scale-95 border",
                      isActive
                        ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                        : "bg-surface-muted text-foreground border-border/60 hover:bg-border/50"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <InlineCalendar
              value={fecha}
              onSelectDate={(selectedIso) => {
                setFecha(selectedIso);
                setActivePopover(null);
              }}
            />
          </div>
        )}

        {/* Popover de Referencia (ID de transacción bancaria o N° de factura) */}
        {activePopover === "ref" && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 right-0 sm:right-auto sm:w-72 top-full mt-1.5 z-40 p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
          >
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <span className="font-bold text-xs text-foreground">N° Transacción / Factura</span>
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
                id="expense-ref"
                autoFocus
                placeholder="Ej. 123456, FAC-1029"
                aria-label="Número de transacción o factura"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setActivePopover(null);
                  }
                }}
                className="font-mono h-10 text-sm"
              />
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setActivePopover(null)}
                className="justify-center min-h-[44px] text-xs font-bold rounded-xl"
              >
                Listo
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Selector de Cuenta (Contado) o Contraparte + Plan de Pagos (Crédito) */}
      {condicionPago === "contado" ? (
        <div data-popover-container className="relative mx-auto w-full max-w-sm flex justify-center">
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
            active={activePopover === "account"}
            onClick={() => togglePopover("account")}
            aria-label="Seleccionar cuenta de origen"
            className="w-full justify-between"
          />

          {/* Dropdown de cuentas */}
          {activePopover === "account" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 right-0 top-full z-40 mt-1 max-h-52 overflow-y-auto rounded-2xl border border-border bg-surface p-1 shadow-popover animate-in fade-in-0 zoom-in-95 duration-100"
            >
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setAccountId(acc.id);
                    setActivePopover(null);
                  }}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between w-full px-3 py-2 text-xs rounded-xl font-medium transition-colors text-left cursor-pointer",
                    selectedAccount?.id === acc.id
                      ? "bg-primary/10 text-primary font-bold"
                      : "hover:bg-surface-muted text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Wallet className="h-3.5 w-3.5 text-muted" />
                    <span>{acc.nombre}</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-muted">
                    {acc.moneda === "USD" ? formatUsd(acc.saldo_actual_usd) : formatVes(acc.saldo_actual_ves)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Selector de Acreedor / Deudor */}
          <div data-popover-container className="relative mx-auto w-full max-w-sm flex justify-center">
            <Pill
              icon={<User className="h-3.5 w-3.5" />}
              label={
                counterparty
                  ? counterparty.nombre
                  : tipoMovimiento === "ingreso"
                    ? "Seleccionar deudor"
                    : "Seleccionar acreedor"
              }
              sublabel={
                counterparty
                  ? counterparty.tipo === "proveedor"
                    ? "Proveedor"
                    : counterparty.tipo === "empleado"
                      ? "Equipo"
                      : "Tercero"
                  : undefined
              }
              tone={counterparty ? "primary" : "default"}
              active={activePopover === "counterparty"}
              onClick={() => togglePopover("counterparty")}
              aria-label="Seleccionar acreedor o deudor"
              className="w-full justify-between"
            />

            {activePopover === "counterparty" && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 right-0 top-full z-40 mt-1 rounded-2xl border border-border bg-surface p-2 shadow-popover animate-in fade-in-0 zoom-in-95 duration-100"
              >
                <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-surface-muted/40 px-2.5 py-1.5 mb-2">
                  <Search className="h-3.5 w-3.5 text-subtle shrink-0" aria-hidden />
                  <input
                    type="text"
                    autoFocus
                    value={counterpartySearch}
                    onChange={(e) => setCounterpartySearch(e.target.value)}
                    placeholder="Buscar o escribir nombre..."
                    aria-label="Buscar acreedor o deudor"
                    className="w-full bg-transparent text-xs font-semibold text-foreground placeholder:text-subtle focus:outline-none"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
                  {counterpartySearch.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCounterparty({
                          tipo: "tercero",
                          id: null,
                          nombre: counterpartySearch.trim(),
                        });
                        setActivePopover(null);
                      }}
                      className="flex min-h-[44px] items-center gap-2 w-full px-3 py-2 text-xs rounded-xl font-bold text-primary bg-primary-soft/60 hover:bg-primary-soft text-left cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>Usar tercero: &ldquo;{counterpartySearch.trim()}&rdquo;</span>
                    </button>
                  )}

                  {filteredSuppliers.map((sup) => (
                    <button
                      key={sup.id}
                      type="button"
                      onClick={() => {
                        setCounterparty({ tipo: "proveedor", id: sup.id, nombre: sup.nombre });
                        setActivePopover(null);
                      }}
                      className={cn(
                        "flex min-h-[44px] items-center justify-between w-full px-3 py-2 text-xs rounded-xl font-medium transition-colors text-left cursor-pointer",
                        counterparty?.id === sup.id
                          ? "bg-primary-soft text-primary font-bold"
                          : "hover:bg-surface-muted text-foreground",
                      )}
                    >
                      <span className="break-words">{sup.nombre}</span>
                      <span className="text-xs text-subtle shrink-0 ml-2">Proveedor</span>
                    </button>
                  ))}

                  {filteredProfiles.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => {
                        setCounterparty({ tipo: "empleado", id: prof.id, nombre: prof.name });
                        setActivePopover(null);
                      }}
                      className={cn(
                        "flex min-h-[44px] items-center justify-between w-full px-3 py-2 text-xs rounded-xl font-medium transition-colors text-left cursor-pointer",
                        counterparty?.id === prof.id
                          ? "bg-primary-soft text-primary font-bold"
                          : "hover:bg-surface-muted text-foreground",
                      )}
                    >
                      <span className="break-words">{prof.name}</span>
                      <span className="text-xs text-subtle shrink-0 ml-2">Equipo</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Plan de Pagos Estructurado (Inicial + Cuotas + Frecuencia) */}
          <CreditPaymentPlanCard
            parsedMonto={parsedMonto}
            financedUsd={financedUsd}
            perInstallmentUsd={perInstallmentUsd}
            currencySymbol={currencySymbol}
            inicialStr={inicialStr}
            onInicialStrChange={setInicialStr}
            inicialUsd={inicialUsd}
            accounts={accounts}
            selectedAccount={selectedAccount}
            isAccountPopoverOpen={activePopover === "account"}
            onToggleAccountPopover={() => togglePopover("account")}
            onCloseAccountPopover={() => setActivePopover(null)}
            onSelectAccount={setAccountId}
            numeroCuotas={numeroCuotas}
            onNumeroCuotasChange={setNumeroCuotas}
            frecuenciaCuotas={frecuenciaCuotas}
            onFrecuenciaCuotasChange={setFrecuenciaCuotas}
          />
        </div>
      )}

      {/* 5. Tarjeta de Notas Multilínea para Descripción */}
      <div className="flex flex-col gap-1.5 rounded-2xl border border-border/70 bg-surface p-3 transition-colors shadow-2xs">
        <label htmlFor="expense-desc" className="text-xs font-semibold text-foreground flex items-center justify-between">
          <span>Descripción</span>
          <span className="text-xs font-normal text-muted">Opcional</span>
        </label>
        <textarea
          id="expense-desc"
          rows={2}
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          placeholder={
            tipoMovimiento === "ingreso"
              ? "Detalle del ingreso, reembolso o reintegro (ej. Reembolso de proveedor, pago de cliente...)"
              : "Detalle del egreso o concepto (ej. Combustible para camión en ruta, peajes...)"
          }
          style={{ outline: "none", boxShadow: "none" }}
          className="w-full bg-transparent text-left text-xs font-medium text-foreground placeholder:text-muted/50 border-0 outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 resize-none leading-relaxed"
        />
      </div>

      {/* 6. Cluster de Tasa de Cambio (siempre visible para evitar cambios de altura del modal) */}
      <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-surface px-3.5 py-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-success animate-pulse" />
            <span className="text-muted font-medium">Tasa oficial:</span>
            <strong className="font-mono tabular-nums font-bold text-foreground">
              {officialRate.toFixed(2)} Bs
            </strong>
          </div>

          {moneda !== "USD" || selectedAccount?.moneda === "VES" ? (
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
              {rateType === "oficial" ? "Personalizada" : "Oficial"}
            </button>
          ) : (
            <span className="min-h-[36px] px-2.5 inline-flex items-center justify-center rounded-full bg-surface-muted/70 text-xs font-medium text-muted shrink-0">
              Base USD
            </span>
          )}
        </div>

        {(moneda !== "USD" || selectedAccount?.moneda === "VES") && rateType === "personalizada" && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs">
            <label htmlFor="expense-custom-rate" className="text-muted font-medium">
              Tasa acordada (Bs por 1 {moneda === "EUR" ? "EUR" : "USD"}):
            </label>
            <Input
              id="expense-custom-rate"
              aria-label="Tasa personalizada"
              inputMode="decimal"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder={`Ej: ${officialRate.toFixed(2)}`}
              className="font-mono tabular-nums min-h-[44px] h-11 sm:h-9 sm:min-h-[36px] text-xs max-w-[130px] text-right"
            />
          </div>
        )}
      </div>

      {/* 7. Botones de Acción homogeneizados (35% / 65%) */}
      {onCancel ? (
        <FormActionBar
          submitType="button"
          cancelLabel="Cancelar"
          submitLabel="Guardar"
          loading={isSubmitting}
          disabled={parsedMonto <= 0}
          onCancel={onCancel}
          onSubmit={handleSubmit}
          submitIcon={<Check className="h-4 w-4 shrink-0" aria-hidden />}
          className="pt-2 border-t border-border/60"
        />
      ) : (
        <Button
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          disabled={isSubmitting || parsedMonto <= 0}
          onClick={handleSubmit}
        >
          {isSubmitting ? (
            <Spinner className="h-5 w-5 mr-1.5" />
          ) : (
            <Check className="h-4 w-4 mr-1.5" aria-hidden />
          )}
          Guardar
        </Button>
      )}

      {/* Portal del Teclado Flotante */}
      {typeof document !== "undefined" && floatingKeypadNode
        ? createPortal(floatingKeypadNode, document.body)
        : floatingKeypadNode}
    </div>
  );
}
