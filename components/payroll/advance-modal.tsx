"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Calendar, Check, HandCoins, Landmark, User, X } from "lucide-react";
import { AttributeChipRow, type AttributeChip } from "@/components/ui/attribute-chip-row";
import { Badge } from "@/components/ui/badge";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { InlineCalendar } from "@/components/ui/inline-calendar";
import { NumericKeypad } from "@/components/ui/numeric-keypad";
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { parseVenezuelanNumber } from "@/lib/domain/cashflow";
import { addDays, getTodayIso, subtractDays } from "@/lib/utils/date";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { CreatePayrollAdvanceInput } from "@/lib/data/provider";
import type { CashAccount, PayrollAdvance, Profile } from "@/types";

interface AdvanceModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreatePayrollAdvanceInput) => Promise<void>;
  onUpdate?: (id: string, patch: Partial<PayrollAdvance>) => Promise<void>;
  editingAdvance?: PayrollAdvance | null;
  profiles: Profile[];
  accounts?: CashAccount[];
  exchangeRate?: number;
  currentUserId: string;
  isApprover: boolean;
}

const QUICK_REASONS = [
  "Adelanto quincenal",
  "Combustible / ruta",
  "Viáticos",
  "Emergencia",
];
type PopoverKey = "staff" | "account" | "date";

export function AdvanceModal({
  open,
  onClose,
  onSubmit,
  onUpdate,
  editingAdvance = null,
  profiles,
  accounts = [],
  exchangeRate = 40,
  currentUserId,
  isApprover,
}: AdvanceModalProps) {
  const isEditing = Boolean(editingAdvance);
  const isEditingPending = editingAdvance?.estado === "pendiente";
  const alreadyDiscounted =
    editingAdvance && editingAdvance.estado === "aprobado"
      ? Math.max(
          0,
          Math.round(
            (editingAdvance.monto_usd -
              (editingAdvance.saldo_restante_usd ?? editingAdvance.monto_usd)) *
              100,
          ) / 100,
        )
      : 0;

  const activeAccounts = useMemo(() => accounts.filter((a) => a.activo), [accounts]);
  const defaultAccount = useMemo(
    () => activeAccounts.find((a) => a.es_predeterminada) ?? activeAccounts[0] ?? null,
    [activeAccounts],
  );

  const [colaboradorId, setColaboradorId] = useState(
    editingAdvance?.colaborador_id ?? (isApprover ? profiles[0]?.id || currentUserId : currentUserId),
  );
  const [cajaOrigenId, setCajaOrigenId] = useState(
    editingAdvance?.caja_origen_id ?? defaultAccount?.id ?? "",
  );
  const [montoStr, setMontoStr] = useState(() =>
    editingAdvance ? editingAdvance.monto_usd.toFixed(2).replace(".", ",") : "",
  );
  const [motivo, setMotivo] = useState(() => editingAdvance?.motivo ?? "");
  const [fecha, setFecha] = useState<string>(() => editingAdvance?.fecha_solicitud || getTodayIso());
  const [staffSearch, setStaffSearch] = useState("");
  const [accountSearch, setAccountSearch] = useState("");

  const [activePopover, setActivePopover] = useState<PopoverKey | null>(null);
  const [showKeypad, setShowKeypad] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayIso = getTodayIso();
  const safeRate = exchangeRate > 0 ? exchangeRate : 40;
  const parsedMonto = parseVenezuelanNumber(montoStr);
  const selectedProfile = profiles.find((p) => p.id === colaboradorId) ?? profiles[0];
  const selectedAccount =
    activeAccounts.find((a) => a.id === cajaOrigenId) ?? defaultAccount;

  const effectiveReason = motivo.trim();
  const showAccountControls = isApprover && activeAccounts.length > 0 && !isEditingPending;
  const isVesAccount = showAccountControls && selectedAccount?.moneda === "VES";
  const amountInAccountCurrency = isVesAccount ? parsedMonto * safeRate : parsedMonto;
  const isInsufficientBalance = Boolean(
    showAccountControls &&
      selectedAccount &&
      parsedMonto > 0 &&
      (isVesAccount
        ? selectedAccount.saldo_actual_ves < amountInAccountCurrency
        : selectedAccount.saldo_actual_usd < parsedMonto),
  );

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

  const filteredProfiles = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q),
    );
  }, [profiles, staffSearch]);

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return activeAccounts;
    return activeAccounts.filter((a) => a.nombre.toLowerCase().includes(q));
  }, [accountSearch, activeAccounts]);

  const handleDigit = (digit: string) => {
    setError(null);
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
    setMontoStr((prev) => (prev.length <= 1 ? "" : prev.slice(0, -1)));
  };

  const handleClear = () => {
    setError(null);
    setMontoStr("");
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedMonto <= 0) {
      setError("Ingresa un monto válido mayor a 0.");
      return;
    }
    if (isEditing && parsedMonto < alreadyDiscounted - 0.009) {
      setError(`El monto no puede ser menor a lo ya descontado (${formatUsd(alreadyDiscounted)}).`);
      return;
    }
    if (!effectiveReason) {
      setError("Escribe o selecciona el motivo del anticipo.");
      return;
    }
    if (!colaboradorId) {
      setError("Selecciona el colaborador.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      if (isEditing && editingAdvance && onUpdate) {
        await onUpdate(editingAdvance.id, {
          monto_usd: parsedMonto,
          motivo: effectiveReason,
          fecha_solicitud: fecha,
          ...(showAccountControls ? { caja_origen_id: selectedAccount?.id } : {}),
        });
      } else {
        await onSubmit({
          colaborador_id: colaboradorId,
          monto_usd: parsedMonto,
          motivo: effectiveReason,
          fecha_solicitud: fecha,
          aprobado_por: isApprover ? currentUserId : undefined,
          caja_origen_id: showAccountControls ? selectedAccount?.id : undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar el anticipo.");
    } finally {
      setSubmitting(false);
    }
  }

  const dateLabel =
    fecha === todayIso
      ? "Hoy"
      : fecha === subtractDays(todayIso, 1)
        ? "Ayer"
        : formatDate(fecha);

  // Homogeneous chip order matching ExpenseForm & PaymentForm: Fecha -> Colaborador -> Caja
  const chips: AttributeChip[] = [
    {
      id: "date",
      label: `Fecha: ${dateLabel}`,
      icon: <Calendar className="h-3.5 w-3.5" />,
      active: activePopover === "date",
      onClick: () => {
        setShowKeypad(false);
        setActivePopover((prev) => (prev === "date" ? null : "date"));
      },
    },
  ];

  if (isApprover && profiles.length > 1 && !isEditing) {
    chips.push({
      id: "staff",
      label: selectedProfile ? selectedProfile.name : "Colaborador",
      ariaLabel: `Colaborador: ${selectedProfile?.name ?? "Seleccionar"}`,
      icon: <User className="h-3.5 w-3.5" />,
      active: activePopover === "staff",
      onClick: () => {
        setShowKeypad(false);
        setStaffSearch("");
        setActivePopover((prev) => (prev === "staff" ? null : "staff"));
      },
    });
  }

  if (showAccountControls) {
    chips.push({
      id: "account",
      label: selectedAccount ? selectedAccount.nombre : "Caja pagadora",
      ariaLabel: `Caja pagadora: ${selectedAccount?.nombre ?? "Seleccionar"}`,
      icon: <Landmark className="h-3.5 w-3.5" />,
      active: activePopover === "account",
      onClick: () => {
        setShowKeypad(false);
        setAccountSearch("");
        setActivePopover((prev) => (prev === "account" ? null : "account"));
      },
    });
  }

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
              $ {montoStr || "0,00"}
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
    <SheetDrawer
      open={open}
      onClose={onClose}
      title={isEditing ? "Editar Anticipo" : isApprover ? "Nuevo Anticipo" : "Solicitar Anticipo"}
      className="max-w-md"
      headerExtra={
        <Badge tone="warning" size="sm" className="gap-1.5">
          <HandCoins className="w-3.5 h-3.5" aria-hidden />
          <span>
            {isEditing
              ? selectedProfile?.name ?? "Edición"
              : isApprover
                ? "Aprobación directa"
                : "Solicitud"}
          </span>
        </Badge>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4 sm:p-5">
        {error && (
          <div className="p-2.5 bg-danger-soft border border-danger-border text-danger text-xs rounded-xl font-semibold">
            {error}
          </div>
        )}

        {/* 1. Hero Amount Display */}
        <button
          type="button"
          onClick={() => {
            setActivePopover(null);
            setShowKeypad((prev) => !prev);
          }}
          aria-expanded={showKeypad}
          aria-label="Editar monto del anticipo"
          className={cn(
            "w-full rounded-2xl transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer select-none border",
            showKeypad
              ? "border-primary/40 bg-primary-soft/20"
              : "border-transparent hover:bg-surface-muted/50",
          )}
        >
          <HeroAmountDisplay
            size="compact"
            currencySymbol="$"
            amount={montoStr || "0,00"}
            subtitle={
              parsedMonto > 0 ? (
                isVesAccount ? (
                  <span className="font-mono tabular-nums text-muted">
                    Debita ≈ {formatVes(amountInAccountCurrency)} de {selectedAccount?.nombre}
                  </span>
                ) : (
                  <span className="text-muted">Monto en USD del anticipo</span>
                )
              ) : !showKeypad ? (
                <span className="text-primary font-semibold">Toca para editar monto</span>
              ) : null
            }
          />
        </button>

        {/* 2. Chips homogéneos: Fecha -> Colaborador -> Caja */}
        <div data-popover-container className="relative w-full">
          <AttributeChipRow chips={chips} />

          {activePopover === "date" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-1.5 z-40 w-[296px] max-w-[calc(100vw-2.5rem)] p-3 rounded-2xl bg-surface border border-border shadow-popover text-xs text-foreground animate-in fade-in slide-in-from-top-1 duration-150"
            >
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="font-bold text-xs text-foreground">Fecha de anticipo</span>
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
                    className={`flex-1 min-h-[36px] px-2 rounded-lg text-center text-xs font-semibold border transition-colors cursor-pointer ${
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

          {activePopover === "staff" && (
            <SearchableListPopover
              title="Seleccionar colaborador"
              closeAriaLabel="Cerrar selector de colaborador"
              searchAriaLabel="Buscar colaborador"
              listboxAriaLabel="Lista de colaboradores"
              emptyLabel="No se encontraron colaboradores"
              searchPlaceholder="Buscar por nombre o rol..."
              searchValue={staffSearch}
              onSearchChange={setStaffSearch}
              options={filteredProfiles.map((p) => ({
                id: p.id,
                label: `${p.name} · ${p.role}`,
              }))}
              selectedId={colaboradorId}
              onSelect={(id) => {
                setColaboradorId(id);
                setActivePopover(null);
              }}
              onClose={() => setActivePopover(null)}
            />
          )}

          {activePopover === "account" && (
            <SearchableListPopover
              title="Caja o cuenta pagadora"
              closeAriaLabel="Cerrar selector de caja"
              searchAriaLabel="Buscar caja"
              listboxAriaLabel="Lista de cajas activas"
              emptyLabel="No se encontraron cajas activas"
              searchPlaceholder="Buscar caja o banco..."
              searchValue={accountSearch}
              onSearchChange={setAccountSearch}
              options={filteredAccounts.map((a) => ({
                id: a.id,
                label: `${a.nombre} · ${
                  a.moneda === "VES"
                    ? formatVes(a.saldo_actual_ves)
                    : formatUsd(a.saldo_actual_usd)
                }`,
              }))}
              selectedId={selectedAccount?.id ?? ""}
              onSelect={(id) => {
                setCajaOrigenId(id);
                setActivePopover(null);
              }}
              onClose={() => setActivePopover(null)}
            />
          )}
        </div>

        {/* Non-blocking balance warning */}
        {isInsufficientBalance && selectedAccount && (
          <div className="p-2.5 bg-warning-soft border border-warning-border rounded-xl flex items-start gap-2 text-xs text-warning">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            <span>
              El saldo en <strong>{selectedAccount.nombre}</strong> es menor al anticipo. Puedes
              continuar si entregaste efectivo físico.
            </span>
          </div>
        )}

        {/* 3. Motivo unificado (editable + sugerencias rápidas) */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1.5 rounded-2xl border border-border/70 bg-surface p-3 shadow-2xs">
            <label
              htmlFor="advance-motivo"
              className="text-xs font-semibold text-foreground flex items-center justify-between"
            >
              <span>Motivo del anticipo</span>
              <span className="text-xs font-normal text-muted">Requerido</span>
            </label>
            <textarea
              id="advance-motivo"
              rows={2}
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                setError(null);
              }}
              placeholder="Escribe el motivo o toca una sugerencia rápida..."
              style={{ outline: "none", boxShadow: "none" }}
              className="w-full bg-transparent text-left text-xs font-medium text-foreground placeholder:text-muted/50 border-0 outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 resize-none leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sugerencias de motivo">
            {QUICK_REASONS.map((preset) => {
              const active = motivo.trim() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setMotivo(preset);
                    setError(null);
                  }}
                  className={cn(
                    "min-h-[38px] px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer active:scale-95",
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-surface-muted/60 text-foreground border-border/70 hover:bg-surface-muted",
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Nota de descuento flexible o resumen de lo ya descontado */}
        {isEditing && alreadyDiscounted > 0 ? (
          <div className="rounded-xl bg-surface-muted/60 border border-border/60 px-3 py-2 text-xs text-muted flex items-center justify-between gap-2 font-mono tabular-nums">
            <span>
              Descontado: <strong className="text-foreground">{formatUsd(alreadyDiscounted)}</strong>
            </span>
            <span>
              Restante:{" "}
              <strong className="text-primary">
                {formatUsd(Math.max(0, parsedMonto - alreadyDiscounted))}
              </strong>
            </span>
          </div>
        ) : (
          <p className="text-xs text-muted px-0.5">
            El monto a descontar se ajusta libremente en cada borrador de nómina.
          </p>
        )}

        {/* Botones de Acción (35% / 65%) */}
        <FormActionBar
          cancelLabel="Cancelar"
          submitLabel="Guardar"
          loading={submitting}
          disabled={parsedMonto <= 0}
          onCancel={onClose}
          submitIcon={<Check className="h-4 w-4 shrink-0" aria-hidden />}
          className="pt-2 border-t border-border/60"
        />

        {typeof document !== "undefined" && floatingKeypadNode
          ? createPortal(floatingKeypadNode, document.body)
          : floatingKeypadNode}
      </form>
    </SheetDrawer>
  );
}
