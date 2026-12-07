import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatUsd } from "@/lib/utils/format";

export interface EditDiscountModalProps {
  open: boolean;
  descuento?: string;
  discount?: string;
  descuentoActual?: number;
  currentDiscount?: number;
  onDescuentoChange?: (value: string) => void;
  onDiscountChange?: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  procesando?: boolean;
  processing?: boolean;
}

export function EditDiscountModal({
  open,
  descuento: descuentoProp = "",
  discount: discountProp = "",
  descuentoActual: descuentoActualProp = 0,
  currentDiscount: currentDiscountProp = 0,
  onDescuentoChange,
  onDiscountChange,
  onConfirm,
  onClose,
  procesando: procesandoProp = false,
  processing: processingProp = false,
}: EditDiscountModalProps) {
  const descuento = discountProp || descuentoProp;
  const descuentoActual = currentDiscountProp || descuentoActualProp;
  const handleDescuentoChange = onDiscountChange ?? onDescuentoChange ?? (() => {});
  const procesando = processingProp || procesandoProp;

  return (
    <Modal open={open} title="Descuento por pago en USD" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field
          label="Monto del descuento (USD)"
          htmlFor="descuento-monto"
          hint="Se aplica manualmente al pedido."
        >
          <Input
            id="descuento-monto"
            inputMode="decimal"
            value={descuento}
            onChange={(e) => handleDescuentoChange(e.target.value)}
            placeholder="0"
          />
        </Field>
        <p className="text-sm font-mono tabular-nums text-muted">
          Actual: {formatUsd(descuentoActual)}
        </p>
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

export type ModalEditarDescuentoProps = EditDiscountModalProps;
export const ModalEditarDescuento = EditDiscountModal;
