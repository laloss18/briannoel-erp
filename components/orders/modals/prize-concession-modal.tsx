"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

interface PrizeConcessionModalProps {
  open: boolean;
  onClose: () => void;
  customerName: string;
  isHabitualConcession?: boolean;
  isFullyPaid: boolean;
  processing: boolean;
  onConfirm: (motivo: string) => Promise<void>;
}

export function PrizeConcessionModal({
  open,
  onClose,
  customerName,
  isHabitualConcession = false,
  isFullyPaid,
  processing,
  onConfirm,
}: PrizeConcessionModalProps) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!motivo.trim()) {
      setError("Debes indicar el motivo de la concesión.");
      return;
    }
    setError(null);
    try {
      await onConfirm(motivo.trim());
      setMotivo("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo otorgar la concesión.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Otorgar concesión de premio">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Autorizas a <strong className="text-foreground">{customerName}</strong> a optar al premio
          de este pedido a discreción de gerencia, eximiendo el límite de 15 días u otras condiciones automáticas.
        </p>

        {!isFullyPaid ? (
          <div className="rounded-xl border border-warning-border bg-warning-soft/60 px-3 py-2 text-xs font-semibold text-warning">
            Nota: el canje solo se habilitará cuando el cliente complete el 100% del pago de la factura.
          </div>
        ) : null}

        {isHabitualConcession ? (
          <div className="rounded-xl border border-info-border bg-info-soft px-3 py-2 text-xs font-semibold text-info">
            Este cliente tiene marcado el indicador de concesión habitual en su ficha.
          </div>
        ) : null}

        <Field label="Motivo de la concesión *" htmlFor="prize-concession-reason">
          <Textarea
            id="prize-concession-reason"
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej. Cliente VIP que pagó el día 18, autorizado por gerencia..."
          />
        </Field>

        {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}

        <div className="flex gap-2 justify-end pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="min-h-[44px]">
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={processing || !motivo.trim()}
            onClick={() => void handleSubmit()}
            className="min-h-[44px]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Autorizar concesión
          </Button>
        </div>
      </div>
    </Modal>
  );
}
