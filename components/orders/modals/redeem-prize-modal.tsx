"use client";

import { useState } from "react";
import { Gift, PackageCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { FormActionBar } from "@/components/ui/form-action-bar";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toVenezuelaDateOnly } from "@/lib/domain/prizes";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import type { Prize } from "@/types";

interface RedeemPrizeModalProps {
  open: boolean;
  onClose: () => void;
  prizes: Prize[];
  maxQuantity: number;
  isConcession: boolean;
  requestedPrizeId?: string | null;
  requestedPrizeName?: string | null;
  trackStock?: boolean;
  processing: boolean;
  onConfirm: (premioId: string, cantidad: number, fechaCanje?: string) => Promise<void>;
}

export function RedeemPrizeModal({
  open,
  onClose,
  prizes,
  maxQuantity,
  isConcession,
  requestedPrizeId = null,
  requestedPrizeName = null,
  trackStock = false,
  processing,
  onConfirm,
}: RedeemPrizeModalProps) {
  const availablePrizes = prizes.filter(
    (p) => p.activo && p.deleted_at === null && (!trackStock || p.stock_actual > 0),
  );
  const initialSelectionId =
    (requestedPrizeId && availablePrizes.some((p) => p.id === requestedPrizeId)
      ? requestedPrizeId
      : availablePrizes[0]?.id) ?? "";
  const [selectedPrizeId, setSelectedPrizeId] = useState<string>(initialSelectionId);
  const [quantity, setQuantity] = useState("1");
  const [deliveryDate, setDeliveryDate] = useState<string>(
    () => toVenezuelaDateOnly(new Date().toISOString()) ?? new Date().toISOString().slice(0, 10),
  );
  const [error, setError] = useState<string | null>(null);

  const activeSelection =
    availablePrizes.find((p) => p.id === selectedPrizeId) ?? availablePrizes[0] ?? null;

  const parsedQty = Math.max(1, Math.floor(Number(quantity) || 1));
  const maxAllowedForPrize = activeSelection
    ? trackStock
      ? Math.min(maxQuantity, activeSelection.stock_actual)
      : maxQuantity
    : 1;

  async function handleSubmit() {
    if (!activeSelection) return;
    if (parsedQty < 1 || parsedQty > maxAllowedForPrize) {
      setError(`Cantidad inválida (máximo ${maxAllowedForPrize}).`);
      return;
    }
    if (!deliveryDate) {
      setError("Indica la fecha de entrega del premio.");
      return;
    }
    setError(null);
    try {
      await onConfirm(activeSelection.id, parsedQty, deliveryDate);
      setQuantity("1");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la entrega del premio.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Entregar premio">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span>
            Cupo disponible en este pedido:{" "}
            <strong className="font-mono text-foreground">{formatNumber(maxQuantity)}</strong>
          </span>
          {isConcession ? (
            <Badge tone="primary" size="sm">
              Por concesión
            </Badge>
          ) : null}
        </div>

        {requestedPrizeName ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary-border bg-primary-soft/50 px-3 py-2 text-xs">
            <span className="text-muted font-medium">Premio solicitado en el pedido</span>
            <strong className="text-primary font-bold truncate">{requestedPrizeName}</strong>
          </div>
        ) : null}

        {availablePrizes.length === 0 ? (
          <div className="rounded-2xl border border-warning-border bg-warning-soft/50 p-4 text-center text-xs font-semibold text-warning">
            {trackStock
              ? "No hay premios activos con stock disponible. Carga existencias en Más → Premios."
              : "No hay premios activos registrados. Crea uno en Más → Premios."}
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-0.5">
              {availablePrizes.map((prize) => {
                const selected = activeSelection?.id === prize.id;
                return (
                  <button
                    key={prize.id}
                    type="button"
                    onClick={() => {
                      setSelectedPrizeId(prize.id);
                      setError(null);
                    }}
                    className={cn(
                      "flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer active:scale-[0.99]",
                      selected
                        ? "border-primary bg-primary-soft/60"
                        : "border-border bg-surface hover:bg-surface-hover",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Gift
                        className={cn(
                          "h-4.5 w-4.5 shrink-0",
                          selected ? "text-primary" : "text-muted",
                        )}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-sm font-bold text-foreground truncate">{prize.nombre}</p>
                          {requestedPrizeId === prize.id ? (
                            <Badge tone="primary" size="sm" className="shrink-0">
                              Solicitado
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted truncate">{prize.categoria}</p>
                      </div>
                    </div>
                    {trackStock ? (
                      <Badge tone={prize.stock_actual > 3 ? "success" : "warning"} size="sm" className="font-mono shrink-0">
                        Stock: {formatNumber(prize.stock_actual)}
                      </Badge>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {maxAllowedForPrize > 1 ? (
              <Field label={`Cantidad a entregar (máx. ${maxAllowedForPrize})`} htmlFor="redeem-prize-qty">
                <Input
                  id="redeem-prize-qty"
                  type="number"
                  min={1}
                  max={maxAllowedForPrize}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </Field>
            ) : null}

            <Field
              label="Fecha de entrega del premio"
              htmlFor="redeem-prize-date"
              required
            >
              <Input
                id="redeem-prize-date"
                type="date"
                value={deliveryDate}
                onChange={(e) => {
                  setDeliveryDate(e.target.value);
                  setError(null);
                }}
                className="min-h-[44px]"
              />
            </Field>
          </>
        )}

        {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}

        <FormActionBar
          submitType="button"
          submitVariant="success"
          cancelLabel="Cancelar"
          submitLabel="Entregar"
          loading={processing}
          disabled={!activeSelection || !deliveryDate}
          onCancel={onClose}
          onSubmit={() => void handleSubmit()}
          submitIcon={<PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
          className="pt-1"
        />
      </div>
    </Modal>
  );
}
