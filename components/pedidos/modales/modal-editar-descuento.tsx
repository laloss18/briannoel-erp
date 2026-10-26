import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { usd } from "@/lib/format";

export interface ModalEditarDescuentoProps {
  open: boolean;
  descuento: string;
  descuentoActual: number;
  onDescuentoChange: (val: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando: boolean;
}

export function ModalEditarDescuento({
  open,
  descuento,
  descuentoActual,
  onDescuentoChange,
  onConfirm,
  onClose,
  procesando,
}: ModalEditarDescuentoProps) {
  return (
    <Modal open={open} titulo="Descuento por pago en USD" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Monto del descuento (USD)" htmlFor="descuento-monto" hint="Se aplica manualmente al pedido.">
          <Input
            id="descuento-monto"
            inputMode="decimal"
            value={descuento}
            onChange={(e) => onDescuentoChange(e.target.value)}
            placeholder="0"
          />
        </Field>
        <p className="text-sm text-muted">Actual: {usd(descuentoActual)}</p>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="flex-1" disabled={procesando} onClick={onConfirm}>
            Aplicar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
