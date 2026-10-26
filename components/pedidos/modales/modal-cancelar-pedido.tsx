import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/input";

export interface ModalCancelarPedidoProps {
  open: boolean;
  motivo: string;
  onMotivoChange: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando: boolean;
}

export function ModalCancelarPedido({
  open,
  motivo,
  onMotivoChange,
  onConfirm,
  onClose,
  procesando,
}: ModalCancelarPedidoProps) {
  return (
    <Modal open={open} titulo="Cancelar pedido" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Motivo de la cancelación" htmlFor="motivo-cancelar" hint="Decisión administrativa o empresarial.">
          <Textarea
            id="motivo-cancelar"
            rows={3}
            value={motivo}
            onChange={(e) => onMotivoChange(e.target.value)}
            placeholder="Ej: Pedido duplicado"
          />
        </Field>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Volver
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={procesando}
            onClick={onConfirm}
          >
            Cancelar pedido
          </Button>
        </div>
      </div>
    </Modal>
  );
}
