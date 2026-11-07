"use client";

import { useState } from "react";
import { Calendar, Check, Receipt, Tag } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils/cn";

export interface OrderConditionChipsProps {
  ivaPct: string;
  onIvaChange: (value: string) => void;
  creditDays: string;
  onCreditDaysChange: (value: string) => void;
  discount: string;
  onDiscountChange: (value: string) => void;
  isCredit: boolean;
  disabled?: boolean;
  errors?: {
    ivaPct?: string;
    diasCredito?: string;
    descuento?: string;
  };
}

type ActiveModal = "iva" | "credit" | "discount" | null;

export function OrderConditionChips({
  ivaPct,
  onIvaChange,
  creditDays,
  onCreditDaysChange,
  discount,
  onDiscountChange,
  isCredit,
  disabled = false,
  errors = {},
}: OrderConditionChipsProps) {
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const discountNum = Number(discount) || 0;
  const ivaNum = Number(ivaPct) || 0;

  return (
    <div className="relative flex flex-col gap-1.5 pt-1">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 flex-nowrap -mx-0.5 px-0.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted/70 shrink-0 mr-0.5">
          Cond:
        </span>

        {/* 1. IVA Chip */}
        <button
          type="button"
          id="chip-iva"
          data-testid="chip-iva"
          disabled={disabled}
          onClick={() => setActiveModal("iva")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-150 border cursor-pointer select-none shrink-0 whitespace-nowrap",
            ivaNum > 0
              ? "bg-surface text-foreground border-border/80 hover:border-primary/60 hover:bg-surface-muted/60"
              : "bg-surface-muted/60 text-muted border-border/60 hover:border-primary/60",
            errors.ivaPct && "border-danger text-danger bg-danger-soft/20",
            disabled && "opacity-60 cursor-not-allowed",
          )}
        >
          <Receipt className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
          <span>IVA: {ivaPct || "0"}%</span>
        </button>

        {/* 2. Días de crédito Chip (solo visible en crédito) */}
        {isCredit && (
          <button
            type="button"
            id="chip-dias-credito"
            data-testid="chip-dias-credito"
            disabled={disabled}
            onClick={() => setActiveModal("credit")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-150 border cursor-pointer select-none shrink-0 whitespace-nowrap",
              "bg-surface text-foreground border-border/80 hover:border-primary/60 hover:bg-surface-muted/60",
              errors.diasCredito && "border-danger text-danger bg-danger-soft/20",
              disabled && "opacity-60 cursor-not-allowed",
            )}
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
            <span>Plazo: {creditDays || "0"} d</span>
          </button>
        )}

        {/* 3. Descuento Chip */}
        <button
          type="button"
          id="chip-descuento"
          data-testid="chip-descuento"
          disabled={disabled}
          onClick={() => setActiveModal("discount")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-150 border cursor-pointer select-none shrink-0 whitespace-nowrap",
            discountNum > 0
              ? "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 font-extrabold"
              : "bg-surface text-muted border-border/70 hover:border-primary/60 hover:text-foreground",
            errors.descuento && "border-danger text-danger bg-danger-soft/20",
            disabled && "opacity-60 cursor-not-allowed",
          )}
        >
          <Tag className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
          <span>
            {discountNum > 0 ? `Desc: -$${discountNum.toFixed(2)}` : "Sin descuento"}
          </span>
        </button>
      </div>

      {/* Inline Validation Errors if any */}
      {(errors.ivaPct || errors.diasCredito || errors.descuento) && (
        <div className="flex flex-col gap-0.5 text-xs text-danger font-medium px-1">
          {errors.ivaPct && <span>• IVA: {errors.ivaPct}</span>}
          {errors.diasCredito && <span>• Días de crédito: {errors.diasCredito}</span>}
          {errors.descuento && <span>• Descuento: {errors.descuento}</span>}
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
            <input
              type="text"
              inputMode="decimal"
              id="pedido-iva"
              value={ivaPct}
              onChange={(e) => onIvaChange(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="16"
              className="w-20 h-10 text-xs font-bold text-center rounded-xl border border-border/80 bg-surface px-2 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="text-xs font-bold text-muted">%</span>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="ml-auto px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer min-h-[40px]"
            >
              Listo
            </button>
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
              <input
                type="text"
                inputMode="numeric"
                id="pedido-dias-credito"
                value={creditDays}
                onChange={(e) => onCreditDaysChange(e.target.value.replace(/\D/g, ""))}
                placeholder="15"
                className="w-20 h-10 text-xs font-bold text-center rounded-xl border border-border/80 bg-surface px-2 focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <span className="text-xs font-bold text-muted">días</span>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="ml-auto px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer min-h-[40px]"
              >
                Listo
              </button>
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
            <input
              type="text"
              inputMode="decimal"
              id="pedido-descuento"
              value={discount}
              onChange={(e) => onDiscountChange(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="0.00"
              className="w-24 h-10 text-xs font-bold text-center rounded-xl border border-border/80 bg-surface px-2 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="ml-auto px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer min-h-[40px]"
            >
              Listo
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
