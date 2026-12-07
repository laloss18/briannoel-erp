"use client";

import { useState } from "react";
import { AlertCircle, Loader2, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatOrderNumber } from "@/lib/domain/orders";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { getPendingBalanceUsd, type Order, type Profile } from "@/types";

export interface AssignPortfolioModalProps {
  open: boolean;
  pedidos?: Order[];
  orders?: Order[];
  clientesMap?: Map<string, string>;
  customersMap?: Map<string, string>;
  cobradores?: Profile[];
  collectors?: Profile[];
  procesando?: boolean;
  processing?: boolean;
  onConfirmar?: (nextCollectorId: string | null) => void;
  onConfirm?: (nextCollectorId: string | null) => void;
  onClose: () => void;
}

export function AssignPortfolioModal({
  open,
  pedidos: pedidosProp,
  orders: ordersProp,
  clientesMap: clientesMapProp,
  customersMap: customersMapProp,
  cobradores: cobradoresProp,
  collectors: collectorsProp,
  procesando: procesandoProp,
  processing: processingProp,
  onConfirmar,
  onConfirm,
  onClose,
}: AssignPortfolioModalProps) {
  const pedidos = ordersProp ?? pedidosProp ?? [];
  const clientesMap = customersMapProp ?? clientesMapProp ?? new Map<string, string>();
  const cobradores = collectorsProp ?? cobradoresProp ?? [];
  const procesando = Boolean(processingProp || procesandoProp);
  const handleConfirm = onConfirm ?? onConfirmar ?? (() => {});

  const { formatearRef } = useCurrencyRef();
  const [selectedCollectorId, setSelectedCollectorId] = useState<string>("");

  const totalUsd = pedidos.reduce((acc, o) => acc + getPendingBalanceUsd(o), 0);
  const count = pedidos.length;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (selectedCollectorId === "") return;
    const targetId = selectedCollectorId === "desasignar" ? null : selectedCollectorId;
    handleConfirm(targetId);
  }

  const collectorProfile = cobradores.find((c) => c.id === selectedCollectorId);
  const isUnassigning = selectedCollectorId === "desasignar";

  return (
    <Modal open={open} title="Asignar cartera de cobro" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-2xl bg-primary-soft/30 p-3.5 border border-primary/20">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Users className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              Gestionar {count} pedido{count !== 1 ? "s" : ""} vencido{count !== 1 ? "s" : ""}
            </p>
            <p className="text-xs text-muted mt-0.5">
              Esta acción reasigna la cartera activa de cobranza. Los cobradores anteriores dejarán
              de visualizar estos pedidos en su ruta móvil (ADR-25).
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-surface-muted/60 p-3 flex items-center justify-between">
          <span className="text-xs font-medium text-muted">Total de deuda a transferir:</span>
          <span className="text-base font-extrabold font-mono tabular-nums text-foreground">
            {formatearRef(totalUsd)}
          </span>
        </div>

        <Field
          label="Cobrador destino"
          htmlFor="select-cobrador-lote"
          hint="Elige el cobrador que asumirá esta cartera o selecciona 'Sin cobrador' para devolver los pedidos a la bolsa general."
        >
          <Select
            id="select-cobrador-lote"
            value={selectedCollectorId}
            onChange={(e) => setSelectedCollectorId(e.target.value)}
            disabled={procesando}
            className="w-full"
            required
          >
            <option value="" disabled>
              Seleccionar acción de cartera...
            </option>
            <optgroup label="Cobradores disponibles">
              {cobradores.map((collector) => (
                <option key={collector.id} value={collector.id}>
                  {collector.name} ({collector.email || "Cobrador"})
                </option>
              ))}
            </optgroup>
            <optgroup label="Bolsa general">
              <option value="desasignar">
                Sin cobrador (Desasignar / Dejar disponible)
              </option>
            </optgroup>
          </Select>
        </Field>

        {isUnassigning && (
          <div className="flex items-start gap-2 rounded-xl bg-warning-soft/40 p-3 border border-warning/30 text-warning text-xs">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Los pedidos seleccionados quedarán sin cobrador asignado hasta que un administrador
              vuelva a asignarlos.
            </span>
          </div>
        )}

        <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto rounded-xl border border-border/60 bg-surface p-2 text-xs">
          <span className="text-xs font-semibold text-muted px-1">
            Pedidos incluidos en el lote:
          </span>
          {pedidos.slice(0, 5).map((order) => (
            <div
              key={order.id}
              className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-surface-muted"
            >
              <span className="truncate max-w-[200px] text-foreground font-medium">
                {clientesMap.get(order.cliente_id) ?? "Cliente"} · {formatOrderNumber(order)}
              </span>
              <span className="font-semibold font-mono tabular-nums text-foreground shrink-0">
                {formatearRef(getPendingBalanceUsd(order))}
              </span>
            </div>
          ))}
          {pedidos.length > 5 && (
            <span className="text-center text-xs text-muted py-1 italic">
              ... y {pedidos.length - 5} pedidos más
            </span>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            disabled={procesando}
            onClick={onClose}
            className="min-h-[44px] text-xs font-semibold"
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={procesando || !selectedCollectorId}
            className="min-h-[44px] text-xs font-bold gap-2 text-primary-foreground shadow-none"
          >
            {procesando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                <span>Guardando cambios...</span>
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" aria-hidden />
                <span>
                  {isUnassigning
                    ? "Desasignar deudores"
                    : `Asignar a ${collectorProfile?.name ?? "cobrador"}`}
                </span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export type ModalAsignarCarteraProps = AssignPortfolioModalProps;
export const ModalAsignarCartera = AssignPortfolioModal;
