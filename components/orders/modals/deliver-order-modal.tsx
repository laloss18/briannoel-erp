import { Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils/cn";
import type { Prize, Profile } from "@/types";

export interface DeliverOrderModalProps {
  open: boolean;
  supervisorId: string;
  supervisores?: Profile[];
  supervisors?: Profile[];
  error?: string | null;
  onSupervisorChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando?: boolean;
  processing?: boolean;
  /** Optional prize delivery in the same step when order has `con_premio = true`. */
  hasPrize?: boolean;
  prizes?: Prize[];
  requestedPrizeName?: string | null;
  deliverPrizeNow?: boolean;
  selectedPrizeId?: string;
  onDeliverPrizeNowChange?: (value: boolean) => void;
  onSelectedPrizeIdChange?: (value: string) => void;
}

export function DeliverOrderModal({
  open,
  supervisorId,
  supervisores: supervisoresProp,
  supervisors: supervisorsProp,
  error,
  onSupervisorChange,
  onConfirm,
  onClose,
  procesando: procesandoProp = false,
  processing: processingProp = false,
  hasPrize = false,
  prizes = [],
  requestedPrizeName = null,
  deliverPrizeNow = false,
  selectedPrizeId = "",
  onDeliverPrizeNowChange,
  onSelectedPrizeIdChange,
}: DeliverOrderModalProps) {
  const supervisores = supervisorsProp ?? supervisoresProp ?? [];
  const procesando = processingProp || procesandoProp;
  const activePrizes = prizes.filter((p) => p.activo && p.deleted_at === null);

  return (
    <Modal open={open} title="Registrar entrega" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Confirma quién entregó el pedido. Desde ese momento empieza a correr el plazo de crédito.
        </p>
        <Field
          label="Supervisor que entregó"
          htmlFor="supervisor-entrega"
          required
          error={error ?? undefined}
        >
          <Select
            id="supervisor-entrega"
            value={supervisorId}
            onChange={(e) => onSupervisorChange(e.target.value)}
          >
            <option value="">Selecciona quién entregó</option>
            {supervisores.map((supervisor) => (
              <option key={supervisor.id} value={supervisor.id}>
                {supervisor.name}
              </option>
            ))}
          </Select>
        </Field>

        {hasPrize && onDeliverPrizeNowChange ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-primary-border/80 bg-primary-soft/35 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Gift className="h-4.5 w-4.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">
                    ¿Se entregó el premio junto con este pedido?
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {requestedPrizeName
                      ? `Solicitado: ${requestedPrizeName}. Puedes entregarlo hoy o en una fecha posterior.`
                      : "Si se entregará después, déjalo desactivado y regístralo luego desde el pedido."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={deliverPrizeNow}
                aria-label="Marcar premio como entregado junto con el pedido"
                disabled={procesando || activePrizes.length === 0}
                onClick={() => onDeliverPrizeNowChange(!deliverPrizeNow)}
                className={cn(
                  "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50",
                  deliverPrizeNow
                    ? "bg-primary border-primary"
                    : "bg-surface border-border-strong",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 rounded-full bg-surface shadow-xs transition-transform",
                    deliverPrizeNow ? "translate-x-6" : "translate-x-1",
                  )}
                />
              </button>
            </div>

            {deliverPrizeNow && onSelectedPrizeIdChange ? (
              <Field label="Premio entregado" htmlFor="premio-entrega-inmediata" required>
                <Select
                  id="premio-entrega-inmediata"
                  value={selectedPrizeId}
                  onChange={(e) => onSelectedPrizeIdChange(e.target.value)}
                >
                  <option value="">Selecciona el premio entregado</option>
                  {activePrizes.map((prize) => (
                    <option key={prize.id} value={prize.id}>
                      {prize.nombre}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </div>
        ) : null}

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1 min-h-[44px]" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="success"
            className="flex-1 min-h-[44px]"
            disabled={procesando || (deliverPrizeNow && !selectedPrizeId)}
            onClick={onConfirm}
          >
            Confirmar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export type ModalEntregarPedidoProps = DeliverOrderModalProps;
export const ModalEntregarPedido = DeliverOrderModal;
