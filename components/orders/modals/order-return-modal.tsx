"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { CompactFieldRow } from "@/components/ui/compact-field-row";
import { HeroAmountDisplay } from "@/components/ui/hero-amount-display";
import { Stepper } from "@/components/ui/stepper";
import { AttributeChipRow, type AttributeChip } from "@/components/ui/attribute-chip-row";
import { Input } from "@/components/ui/input";
import { formatUsd } from "@/lib/utils/format";
import { getShortOrderId } from "@/lib/domain/orders";
import { getDataProvider } from "@/lib/data";
import { cn } from "@/lib/utils/cn";
import { roundCurrency } from "@/types";
import type {
  CashAccount,
  Customer,
  Devolucion,
  Order,
  ReturnReason,
} from "@/types";
import type { DevolucionInput } from "@/lib/data/provider";

export interface OrderReturnModalProps {
  open: boolean;
  onClose: () => void;
  order: Order;
  customer: Customer | null;
  existingReturns?: Devolucion[];
  cashAccounts?: CashAccount[];
  currentUserId: string;
  onSuccess?: () => Promise<void> | void;
}

export function OrderReturnModal({
  open,
  onClose,
  order,
  customer,
  existingReturns = [],
  currentUserId,
  onSuccess,
}: OrderReturnModalProps) {
  // Cantidad total ya devuelta en este pedido
  const yaDevueltas = useMemo(
    () =>
      existingReturns
        .filter((d) => d.pedido_id === order.id && !d.deleted_at)
        .reduce((sum, d) => sum + d.cantidad, 0),
    [existingReturns, order.id],
  );

  const unidadesMaximas = Math.max(0, order.cantidad - yaDevueltas);

  const [cantidad, setCantidad] = useState<number>(unidadesMaximas > 0 ? 1 : 0);
  const [precioUnitarioStr, setPrecioUnitarioStr] = useState<string>(
    order.precio_unitario_usd > 0 ? order.precio_unitario_usd.toFixed(2) : "0.00",
  );
  const [motivo, setMotivo] = useState<ReturnReason>("dano");
  const [ajustaStock, setAjustaStock] = useState<boolean>(true);
  const [notas, setNotas] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Precio unitario fijado por la empresa (editable)
  const precioUnitarioNum = useMemo(() => {
    const parsed = parseFloat(precioUnitarioStr.replace(",", "."));
    return isNaN(parsed) || parsed < 0 ? 0 : parsed;
  }, [precioUnitarioStr]);

  // Monto del descuento a la deuda: cantidad devuelta * precio fijado por la empresa
  const montoDescuentoUsd = useMemo(
    () => roundCurrency(cantidad * precioUnitarioNum),
    [cantidad, precioUnitarioNum],
  );

  // Saldo actual adeudado
  const saldoActualUsd = useMemo(
    () =>
      roundCurrency(
        Math.max(0, order.monto_total_usd - order.descuento_usd - order.monto_pagado_usd),
      ),
    [order],
  );

  // Nuevo saldo adeudado tras descontar la devolución
  const nuevoSaldoUsd = useMemo(
    () => roundCurrency(Math.max(0, saldoActualUsd - montoDescuentoUsd)),
    [saldoActualUsd, montoDescuentoUsd],
  );

  // Chips para selector de motivo
  const reasonChips: AttributeChip[] = useMemo(
    () => [
      {
        id: "dano",
        label: "Daño / Vencido",
        active: motivo === "dano",
        onClick: () => setMotivo("dano"),
      },
      {
        id: "rechazo",
        label: "Rechazo de cliente",
        active: motivo === "rechazo",
        onClick: () => setMotivo("rechazo"),
      },
      {
        id: "cambio",
        label: "Cambio de producto",
        active: motivo === "cambio",
        onClick: () => setMotivo("cambio"),
      },
      {
        id: "otro",
        label: "Otro motivo",
        active: motivo === "otro",
        onClick: () => setMotivo("otro"),
      },
    ],
    [motivo],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (unidadesMaximas <= 0) {
      setError("Este pedido ya tiene todas sus unidades devueltas.");
      return;
    }

    if (cantidad <= 0 || cantidad > unidadesMaximas) {
      setError(`La cantidad debe ser entre 1 y ${unidadesMaximas} unidades.`);
      return;
    }

    if (precioUnitarioNum <= 0) {
      setError("El precio por unidad devuelta debe ser mayor a 0.");
      return;
    }

    setIsSubmitting(true);
    try {
      const input: DevolucionInput = {
        pedido_id: order.id,
        cliente_id: order.cliente_id,
        registrado_por: currentUserId,
        cantidad,
        motivo,
        tipo_resolucion: "dinero",
        destino_dinero: "ajuste_deuda",
        caja_cuenta_id: null,
        ajusta_stock: ajustaStock,
        ajusta_deuda: true,
        monto_ajuste_usd: montoDescuentoUsd,
        notas: notas.trim() || null,
      };

      await getDataProvider().createDevolucion(input);
      await onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al registrar la devolución.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Registrar Devolución">
      <div className="text-xs text-muted mb-2 -mt-2">
        Pedido {getShortOrderId(order.id)} · {customer?.nombre ?? "Cliente"}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-left">
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-danger/10 border border-danger/20 text-danger text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Hero Amount Display: Monto a descontar de la deuda */}
        <div className="rounded-2xl border border-primary/20 bg-primary-soft/15 p-2.5 text-center">
          <HeroAmountDisplay
            size="compact"
            amount={montoDescuentoUsd.toFixed(2)}
            currencySymbol="-$"
            subtitle="Ajuste al saldo"
          />
        </div>

        {/* 2. Barra Minimalista Clave-Valor de Saldo */}
        <div className="flex flex-col gap-1">
          <div className="scroll-fade-x flex items-center gap-3 whitespace-nowrap px-3 py-2.5 rounded-2xl bg-surface border border-border/80 shadow-2xs text-xs">
            <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
              <span className="text-muted font-sans font-medium">Saldo:</span>
              <span className="font-bold text-foreground">{formatUsd(saldoActualUsd)}</span>
              <span className="text-muted font-sans" aria-hidden="true">→</span>
              <span className="text-muted font-sans font-medium">Resta:</span>
              <span
                className={cn(
                  "font-bold",
                  nuevoSaldoUsd <= 0 ? "text-success font-extrabold" : "text-foreground",
                )}
              >
                {nuevoSaldoUsd <= 0 ? "$0.00 (saldada)" : formatUsd(nuevoSaldoUsd)}
              </span>
            </div>

            <div className="ml-auto text-xs font-sans font-medium text-muted shrink-0 pl-3 border-l border-border/50 tabular-nums">
              {unidadesMaximas} disp. (de {order.cantidad})
            </div>
          </div>

          {yaDevueltas > 0 && (
            <div className="flex items-center justify-between px-1 text-xs text-muted">
              <span>Devueltas previamente:</span>
              <span className="font-semibold font-mono tabular-nums text-foreground">
                {yaDevueltas} unid.
              </span>
            </div>
          )}
        </div>

        {/* 3. Selector de Unidades a Devolver (Stepper) */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-bold uppercase tracking-wider text-subtle">
            Unidades a Devolver
          </label>
          <div className="flex items-center justify-between p-2.5 rounded-2xl bg-surface border border-border/80 shadow-2xs">
            <div className="flex flex-col">
              <span className="text-sm font-extrabold font-mono tabular-nums text-foreground">
                {cantidad} {cantidad === 1 ? "unidad" : "unidades"}
              </span>
              <span className="text-xs font-mono tabular-nums text-muted">
                {unidadesMaximas - cantidad} unidades retenidas
              </span>
            </div>

            <Stepper
              value={cantidad}
              onChange={(val) => setCantidad(Math.min(unidadesMaximas, Math.max(1, val)))}
              min={1}
              max={unidadesMaximas}
              ariaLabel="Cantidad de unidades a devolver"
            />
          </div>
        </div>

        {/* 4. Precio por Unidad Devuelta (CompactFieldRow homogéneo) */}
        <CompactFieldRow label="Precio por unidad">
          <div className="flex min-h-[44px] items-center gap-1.5 px-3 rounded-xl bg-surface-muted border border-border/70 shadow-2xs">
            <span className="font-mono text-xs font-bold text-muted">$</span>
            <Input
              id="return-unit-price"
              type="text"
              inputMode="decimal"
              value={precioUnitarioStr}
              onChange={(e) => setPrecioUnitarioStr(e.target.value)}
              placeholder="0.00"
              aria-label="Precio unitario para la devolución fijado por la empresa"
              className="w-20 min-h-[44px] h-11 font-mono tabular-nums text-sm font-bold text-foreground bg-transparent border-0 p-0 text-right focus:bg-transparent focus:ring-0 hover:bg-transparent"
            />
            <span className="text-xs font-semibold text-muted">USD</span>
          </div>
        </CompactFieldRow>

        {/* 5. Motivo de Devolución (Scroll horizontal sin recortes) */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-bold uppercase tracking-wider text-subtle">
            Motivo de Devolución
          </label>
          <div className="scroll-fade-x pb-1 -mx-1 px-1">
            <AttributeChipRow chips={reasonChips} />
          </div>
        </div>

        {/* 6. Reintegrar unidades al stock del vehículo */}
        <label className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-surface border border-border/80 shadow-2xs cursor-pointer select-none transition-colors hover:bg-surface-muted/50">
          <input
            type="checkbox"
            checked={ajustaStock}
            onChange={(e) => setAjustaStock(e.target.checked)}
            className="h-4 w-4 rounded-md border-border-strong text-primary focus:ring-primary cursor-pointer"
          />
          <div className="flex flex-col">
            <span className="text-xs font-bold text-foreground">
              Reintegrar unidades al stock del vehículo
            </span>
            <span className="text-xs text-muted">
              Suma las {cantidad} unidades al inventario móvil
            </span>
          </div>
        </label>

        {/* 7. Observaciones opcionales */}
        <div className="flex flex-col gap-1">
          <label htmlFor="return-notes" className="text-xs font-semibold text-foreground flex justify-between">
            <span>Observaciones</span>
            <span className="text-xs font-normal text-muted">Opcional</span>
          </label>
          <Input
            id="return-notes"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej: Empaques averiados en transporte, lote..."
            className="min-h-[44px] h-11 text-xs"
          />
        </div>

        {/* 8. Botones de acción */}
        <div className="flex items-center gap-2 pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 min-h-[44px] h-11 text-xs font-semibold justify-center rounded-xl cursor-pointer"
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || cantidad <= 0 || precioUnitarioNum <= 0}
            className="flex-1 min-h-[44px] h-11 text-xs font-bold justify-center rounded-xl shadow-none cursor-pointer gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Confirmar Devolución (-{formatUsd(montoDescuentoUsd)})</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
