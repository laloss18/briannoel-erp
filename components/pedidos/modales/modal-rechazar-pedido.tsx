import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/input";

export interface ModalRechazarPedidoProps {
  open: boolean;
  motivo: string;
  onMotivoChange: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando: boolean;
}

export function ModalRechazarPedido({
  open,
  motivo,
  onMotivoChange,
  onConfirm,
  onClose,
  procesando,
}: ModalRechazarPedidoProps) {
  return (
    <Modal open={open} titulo="Rechazar pedido" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Motivo del rechazo" htmlFor="motivo-rechazo" hint="Opcional. No se exige foto.">
          <Textarea
            id="motivo-rechazo"
            rows={3}
            value={motivo}
            onChange={(e) => onMotivoChange(e.target.value)}
            placeholder="Ej: El cliente no estaba interesado"
          />
        </Field>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={procesando}
            onClick={onConfirm}
          >
            Rechazar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
