"use client";

import { useState } from "react";
import { Loader2, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { formatOrderNumber } from "@/lib/domain/orders";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { getPendingBalanceUsd, type Order, type Profile } from "@/types";

export interface AssignCollectorModalProps {
  open: boolean;
  order?: Order | null;
  customerName?: string;
  collectors: Profile[];
  currentCollectorId?: string | null;
  processing?: boolean;
  onConfirm: (nextCollectorId: string | null) => Promise<void> | void;
  onClose: () => void;
}

export function AssignCollectorModal({
  open,
  order,
  customerName,
  collectors,
  currentCollectorId,
  processing = false,
  onConfirm,
  onClose,
}: AssignCollectorModalProps) {
  const { formatRef } = useCurrencyRef();
  const [prevCollectorId, setPrevCollectorId] = useState(currentCollectorId ?? "");
  const [selectedCollectorId, setSelectedCollectorId] = useState<string>(
    currentCollectorId ?? "",
  );

  // Synchronize state during render when currentCollectorId changes without useEffect cascading renders
  if (prevCollectorId !== (currentCollectorId ?? "")) {
    setPrevCollectorId(currentCollectorId ?? "");
    setSelectedCollectorId(currentCollectorId ?? "");
  }

  if (!order) return null;

  const currentProfile = collectors.find((c) => c.id === currentCollectorId);
  const pendingBalance = getPendingBalanceUsd(order);
  const isChanging = selectedCollectorId !== (currentCollectorId ?? "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetId = selectedCollectorId.trim() ? selectedCollectorId : null;
    await onConfirm(targetId);
  }

  return (
    <Modal
      open={open}
      title={currentCollectorId ? "Cambiar cobrador" : "Asignar cobrador"}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {/* Order & Customer Summary card */}
        <div className="flex flex-col gap-2 rounded-2xl border border-primary/20 bg-primary-soft/30 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-xs font-bold text-primary">
                {formatOrderNumber(order)}
              </span>
              {customerName ? (
                <span className="text-xs font-semibold text-foreground truncate max-w-[180px]">
                  {customerName}
                </span>
              ) : null}
            </div>
            {pendingBalance > 0 ? (
              <Badge tone="warning" size="sm" className="font-bold font-mono tabular-nums text-xs">
                Por cobrar: {formatRef(pendingBalance)}
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted">
            <Users className="h-3.5 w-3.5 text-muted shrink-0" aria-hidden="true" />
            <span>
              Cobrador actual:{" "}
              <strong className="text-foreground">
                {currentProfile ? currentProfile.name : "Sin cobrador asignado"}
              </strong>
            </span>
          </div>
        </div>

        {/* Collector Selection Field */}
        <Field
          label="Cobrador asignado"
          htmlFor="select-cobrador-rapido"
          hint="El cobrador seleccionado verá este pedido en su ruta de cobranza móvil."
        >
          <Select
            id="select-cobrador-rapido"
            value={selectedCollectorId}
            onChange={(e) => setSelectedCollectorId(e.target.value)}
            disabled={processing}
            className="w-full"
          >
            <option value="">Sin cobrador asignado</option>
            {collectors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.role === "supervisor" ? "Supervisor" : "Cobrador"})
              </option>
            ))}
          </Select>
        </Field>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={onClose}
            disabled={processing}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            className="flex-1 gap-2"
            disabled={processing || (!isChanging && Boolean(currentCollectorId))}
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Guardando…</span>
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>Guardar</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
