"use client";

import { useMemo, useState } from "react";
import { Calendar, Check, Gift, Receipt, Search, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils/cn";
import type { Prize } from "@/types";

export interface SelectedPrizeOption {
  id: string;
  nombre: string;
}

export interface PrizePickerModalProps {
  open: boolean;
  onClose: () => void;
  prizes: Prize[];
  selectedPrizeId?: string | null;
  conPremio: boolean;
  onSelect: (prize: SelectedPrizeOption | null) => void;
}

export function PrizePickerModal({
  open,
  onClose,
  prizes,
  selectedPrizeId,
  conPremio,
  onSelect,
}: PrizePickerModalProps) {
  const [search, setSearch] = useState("");

  const activePrizes = useMemo(
    () =>
      prizes
        .filter((p) => p.activo && p.deleted_at === null)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })),
    [prizes],
  );

  const filteredPrizes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activePrizes;
    return activePrizes.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        (p.categoria ?? "").toLowerCase().includes(q),
    );
  }, [activePrizes, search]);

  return (
    <Modal open={open} onClose={onClose} title="Premio del pedido">
      <div className="flex flex-col gap-3.5">
        <p className="text-xs text-muted">
          Elige qué premio solicita el cliente para este pedido elegible, o selecciona{" "}
          <strong className="text-foreground">Sin premio</strong> para crédito normal.
        </p>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar premio (ej: Juego de ollas, plancha)…"
            aria-label="Buscar premio"
            className="pl-9 min-h-[44px] text-xs"
          />
        </div>

        <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5">
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setSearch("");
              onClose();
            }}
            className={cn(
              "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition-all cursor-pointer",
              !conPremio
                ? "bg-primary/10 border-primary text-primary ring-2 ring-primary/20"
                : "bg-surface-muted/40 border-border/70 hover:bg-surface-muted text-foreground",
            )}
          >
            <span>Sin premio (crédito normal)</span>
            {!conPremio ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
          </button>

          {filteredPrizes.length === 0 ? (
            <p className="rounded-2xl border border-border/60 bg-surface-muted/40 p-4 text-center text-xs text-muted">
              {activePrizes.length === 0
                ? "No hay premios activos en el catálogo. Regístralos en Catálogo → Premios."
                : "Ningún premio coincide con tu búsqueda."}
            </p>
          ) : (
            filteredPrizes.map((prize) => {
              const isSelected = conPremio && selectedPrizeId === prize.id;
              return (
                <button
                  key={prize.id}
                  type="button"
                  onClick={() => {
                    onSelect({ id: prize.id, nombre: prize.nombre });
                    setSearch("");
                    onClose();
                  }}
                  className={cn(
                    "flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer active:scale-[0.99]",
                    isSelected
                      ? "bg-primary-soft/60 border-primary text-primary ring-2 ring-primary/20"
                      : "bg-surface border-border/70 hover:bg-surface-hover text-foreground",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Gift
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isSelected ? "text-primary" : "text-muted",
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold truncate">{prize.nombre}</p>
                      {prize.categoria ? (
                        <p className="text-xs text-muted truncate">{prize.categoria}</p>
                      ) : null}
                    </div>
                  </div>
                  {isSelected ? (
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}

export interface OrderConditionChipsProps {
  ivaPct: string;
  onIvaChange: (value: string) => void;
  creditDays: string;
  onCreditDaysChange: (value: string) => void;
  discount: string;
  onDiscountChange: (value: string) => void;
  isCredit: boolean;
  conPremio?: boolean;
  onConPremioChange?: (value: boolean) => void;
  prizes?: Prize[];
  selectedPrizeId?: string | null;
  selectedPrizeName?: string | null;
  onSelectPrize?: (prize: SelectedPrizeOption | null) => void;
  disabled?: boolean;
  errors?: {
    ivaPct?: string;
    diasCredito?: string;
    descuento?: string;
    premio?: string;
  };
}

type ActiveModal = "iva" | "credit" | "discount" | "prize" | null;

export function OrderConditionChips({
  ivaPct,
  onIvaChange,
  creditDays,
  onCreditDaysChange,
  discount,
  onDiscountChange,
  isCredit,
  conPremio = false,
  onConPremioChange,
  prizes = [],
  selectedPrizeId = null,
  selectedPrizeName = null,
  onSelectPrize,
  disabled = false,
  errors = {},
}: OrderConditionChipsProps) {
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const discountNum = Number(discount) || 0;
  const ivaNum = Number(ivaPct) || 0;
  const hasPrizeSelector = Boolean(onSelectPrize);
  const resolvedPrizeLabel =
    selectedPrizeName ??
    (selectedPrizeId ? prizes.find((p) => p.id === selectedPrizeId)?.nombre : null) ??
    null;

  const hasPrizeTile = isCredit && Boolean(onSelectPrize || onConPremioChange);
  const gridClass = isCredit
    ? hasPrizeTile
      ? "grid grid-cols-2 sm:grid-cols-4 gap-2"
      : "grid grid-cols-3 gap-2"
    : "grid grid-cols-2 gap-2";

  return (
    <div className="relative flex flex-col gap-2">
      <div className={gridClass}>
        {/* 1. IVA Tile */}
        <button
          type="button"
          id="chip-iva"
          data-testid="chip-iva"
          disabled={disabled}
          onClick={() => setActiveModal("iva")}
          className={cn(
            "flex min-h-[58px] w-full flex-col justify-between gap-1 rounded-2xl bg-surface px-3 py-2 border border-border/65 shadow-2xs transition-all cursor-pointer select-none text-left hover:border-primary/50 hover:bg-surface-muted/40 active:scale-[0.98]",
            errors.ivaPct && "border-danger bg-danger-soft/20",
            disabled && "opacity-60 cursor-not-allowed",
          )}
        >
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
            <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>IVA</span>
          </span>
          <span
            className={cn(
              "text-sm font-extrabold font-mono tabular-nums truncate",
              ivaNum > 0 ? "text-foreground" : "text-muted",
              errors.ivaPct && "text-danger",
            )}
          >
            {ivaPct || "0"}%
          </span>
        </button>

        {/* 2. Plazo Tile (solo visible en crédito) */}
        {isCredit && (
          <button
            type="button"
            id="chip-dias-credito"
            data-testid="chip-dias-credito"
            disabled={disabled}
            onClick={() => setActiveModal("credit")}
            className={cn(
              "flex min-h-[58px] w-full flex-col justify-between gap-1 rounded-2xl bg-surface px-3 py-2 border border-border/65 shadow-2xs transition-all cursor-pointer select-none text-left hover:border-primary/50 hover:bg-surface-muted/40 active:scale-[0.98]",
              errors.diasCredito && "border-danger bg-danger-soft/20",
              disabled && "opacity-60 cursor-not-allowed",
            )}
          >
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Plazo</span>
            </span>
            <span
              className={cn(
                "text-sm font-extrabold font-mono tabular-nums text-foreground truncate",
                errors.diasCredito && "text-danger",
              )}
            >
              {creditDays || "0"} d
            </span>
          </button>
        )}

        {/* 3. Premio Tile (solo visible en crédito) */}
        {hasPrizeTile && (
          <button
            type="button"
            id="chip-con-premio"
            data-testid="chip-con-premio"
            disabled={disabled}
            aria-pressed={conPremio}
            onClick={() => {
              if (hasPrizeSelector) {
                setActiveModal("prize");
              } else {
                onConPremioChange?.(!conPremio);
              }
            }}
            className={cn(
              "flex min-h-[58px] w-full flex-col justify-between gap-1 rounded-2xl px-3 py-2 border shadow-2xs transition-all cursor-pointer select-none text-left active:scale-[0.98]",
              conPremio
                ? "bg-primary-soft/55 border-primary-border hover:bg-primary-soft/80"
                : "bg-surface border-border/65 hover:border-primary/50 hover:bg-surface-muted/40",
              errors.premio && "border-danger bg-danger-soft/20",
              disabled && "opacity-60 cursor-not-allowed",
            )}
          >
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs font-semibold",
                conPremio ? "text-primary" : "text-muted",
              )}
            >
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Premio</span>
            </span>
            <span
              className={cn(
                "text-sm font-extrabold truncate",
                conPremio ? "text-primary" : "text-muted",
                errors.premio && "text-danger",
              )}
            >
              {conPremio ? resolvedPrizeLabel || "Elegir…" : "No"}
            </span>
          </button>
        )}

        {/* 4. Descuento Tile */}
        <button
          type="button"
          id="chip-descuento"
          data-testid="chip-descuento"
          disabled={disabled || conPremio}
          onClick={() => setActiveModal("discount")}
          className={cn(
            "flex min-h-[58px] w-full flex-col justify-between gap-1 rounded-2xl px-3 py-2 border shadow-2xs transition-all cursor-pointer select-none text-left active:scale-[0.98]",
            discountNum > 0
              ? "bg-warning-soft/55 border-warning-border hover:bg-warning-soft/75"
              : "bg-surface border-border/65 hover:border-primary/50 hover:bg-surface-muted/40",
            errors.descuento && "border-danger bg-danger-soft/20",
            (disabled || conPremio) && "opacity-60 cursor-not-allowed",
          )}
        >
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-semibold",
              discountNum > 0 ? "text-warning" : "text-muted",
            )}
          >
            <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Descuento</span>
          </span>
          <span
            className={cn(
              "text-sm font-extrabold font-mono tabular-nums truncate",
              discountNum > 0 ? "text-warning" : "text-muted",
              errors.descuento && "text-danger",
            )}
          >
            {conPremio
              ? "—"
              : discountNum > 0
                ? `-$${discountNum.toFixed(2)}`
                : "$0"}
          </span>
        </button>
      </div>

      {/* Inline Validation Errors if any */}
      {(errors.ivaPct || errors.diasCredito || errors.descuento || errors.premio) && (
        <div className="flex flex-col gap-0.5 text-xs text-danger font-medium px-1">
          {errors.ivaPct && <span>• IVA: {errors.ivaPct}</span>}
          {errors.diasCredito && <span>• Días de crédito: {errors.diasCredito}</span>}
          {errors.descuento && <span>• Descuento: {errors.descuento}</span>}
          {errors.premio && <span>• Premio: {errors.premio}</span>}
        </div>
      )}

      {/* Modal 1: Configurar IVA */}
      <Modal
        open={activeModal === "iva" && !disabled}
        onClose={() => setActiveModal(null)}
        title="Configurar IVA"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Porcentaje de IVA
            </span>
            <p className="text-xs text-muted">
              El IVA está incluido en el precio unitario del producto (ADR-26).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onIvaChange("16");
                setActiveModal(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer min-h-[44px]",
                ivaPct === "16"
                  ? "bg-primary/10 border-primary text-primary ring-2 ring-primary/20"
                  : "bg-surface-muted/40 border-border/70 hover:bg-surface-muted text-foreground",
              )}
            >
              {ivaPct === "16" && <Check className="h-4 w-4" />}
              16% General
            </button>

            <button
              type="button"
              onClick={() => {
                onIvaChange("0");
                setActiveModal(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer min-h-[44px]",
                ivaPct === "0"
                  ? "bg-primary/10 border-primary text-primary ring-2 ring-primary/20"
                  : "bg-surface-muted/40 border-border/70 hover:bg-surface-muted text-foreground",
              )}
            >
              {ivaPct === "0" && <Check className="h-4 w-4" />}
              0% Exento
            </button>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border/50">
            <span className="text-xs text-muted font-medium whitespace-nowrap">
              Personalizado:
            </span>
            <Input
              type="text"
              inputMode="decimal"
              id="pedido-iva"
              value={ivaPct}
              onChange={(e) => onIvaChange(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="16"
              className="w-20 min-h-[44px] h-11 text-sm font-mono font-bold tabular-nums text-center bg-surface border border-border/80 px-2"
            />
            <span className="text-xs font-bold text-muted">%</span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setActiveModal(null)}
              className="ml-auto min-h-[44px]"
            >
              Listo
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal 2: Plazo de Crédito */}
      {isCredit && (
        <Modal
          open={activeModal === "credit" && !disabled}
          onClose={() => setActiveModal(null)}
          title="Plazo de Crédito"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                Días de crédito
              </span>
              <p className="text-xs text-muted">
                Tiempo límite para cobro a partir de la fecha de entrega.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {["7", "15", "21", "30"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    onCreditDaysChange(d);
                    setActiveModal(null);
                  }}
                  className={cn(
                    "py-3 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer text-center min-h-[44px]",
                    creditDays === d
                      ? "bg-primary/10 border-primary text-primary ring-2 ring-primary/20"
                      : "bg-surface-muted/40 border-border/70 hover:bg-surface-muted text-foreground",
                  )}
                >
                  {d}d
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-border/50">
              <span className="text-xs text-muted font-medium whitespace-nowrap">
                Personalizado:
              </span>
              <Input
                type="text"
                inputMode="numeric"
                id="pedido-dias-credito"
                value={creditDays}
                onChange={(e) => onCreditDaysChange(e.target.value.replace(/\D/g, ""))}
                placeholder="15"
                className="w-20 min-h-[44px] h-11 text-sm font-mono font-bold tabular-nums text-center bg-surface border border-border/80 px-2"
              />
              <span className="text-xs font-bold text-muted">días</span>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setActiveModal(null)}
                className="ml-auto min-h-[44px]"
              >
                Listo
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal 3: Descuento Comercial */}
      <Modal
        open={activeModal === "discount" && !disabled}
        onClose={() => setActiveModal(null)}
        title="Descuento Comercial"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Descuento en USD
            </span>
            <p className="text-xs text-muted">
              Aplica directamente sobre el monto total del pedido (ADR-26).
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {["0", "1", "2", "5"].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  onDiscountChange(amt);
                  setActiveModal(null);
                }}
                className={cn(
                  "py-3 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer text-center min-h-[44px]",
                  discount === amt
                    ? "bg-primary/10 border-primary text-primary ring-2 ring-primary/20"
                    : "bg-surface-muted/40 border-border/70 hover:bg-surface-muted text-foreground",
                )}
              >
                {amt === "0" ? "$0" : `$${amt}`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border/50">
            <span className="text-xs text-muted font-medium whitespace-nowrap">
              Monto ($):
            </span>
            <Input
              type="text"
              inputMode="decimal"
              id="pedido-descuento"
              value={discount}
              onChange={(e) => onDiscountChange(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="0.00"
              className="w-24 min-h-[44px] h-11 text-sm font-mono font-bold tabular-nums text-center bg-surface border border-border/80 px-2"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setActiveModal(null)}
              className="ml-auto min-h-[44px]"
            >
              Listo
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal 4: Selección de Premio */}
      {isCredit && onSelectPrize ? (
        <PrizePickerModal
          open={activeModal === "prize" && !disabled}
          onClose={() => setActiveModal(null)}
          prizes={prizes}
          selectedPrizeId={selectedPrizeId}
          conPremio={conPremio}
          onSelect={(prize) => onSelectPrize(prize)}
        />
      ) : null}
    </div>
  );
}
