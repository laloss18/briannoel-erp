import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { Profile } from "@/types";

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
}: DeliverOrderModalProps) {
  const supervisores = supervisorsProp ?? supervisoresProp ?? [];
  const procesando = processingProp || procesandoProp;
  return (
    <Modal open={open} titulo="Registrar entrega" onClose={onClose}>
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
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="success"
            className="flex-1"
            disabled={procesando}
            onClick={onConfirm}
          >
            Registrar entrega
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export type ModalEntregarPedidoProps = DeliverOrderModalProps;
export const ModalEntregarPedido = DeliverOrderModal;
