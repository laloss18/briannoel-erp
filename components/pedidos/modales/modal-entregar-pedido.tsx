import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/input";
import type { Profile } from "@/types";

export interface ModalEntregarPedidoProps {
  open: boolean;
  supervisorId: string;
  supervisores: Profile[];
  error?: string | null;
  onSupervisorChange: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando: boolean;
}

export function ModalEntregarPedido({
  open,
  supervisorId,
  supervisores,
  error,
  onSupervisorChange,
  onConfirm,
  onClose,
  procesando,
}: ModalEntregarPedidoProps) {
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
            {supervisores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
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
