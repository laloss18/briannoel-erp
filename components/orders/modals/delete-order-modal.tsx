import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatOrderNumber } from "@/lib/domain/orders";

export interface DeleteOrderModalProps {
  open: boolean;
  pedidoId?: string;
  orderId?: string;
  orderNumber?: number | null;
  clienteNombre?: string;
  customerName?: string;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
  eliminando?: boolean;
  deleting?: boolean;
}

export function DeleteOrderModal({
  open,
  pedidoId: pedidoIdProp,
  orderId: orderIdProp,
  orderNumber,
  clienteNombre: clienteNombreProp,
  customerName: customerNameProp,
  error,
  onConfirm,
  onClose,
  eliminando: eliminandoProp = false,
  deleting: deletingProp = false,
}: DeleteOrderModalProps) {
  const pedidoId = orderIdProp ?? pedidoIdProp ?? "";
  const clienteNombre = customerNameProp ?? clienteNombreProp ?? "";
  const eliminando = deletingProp || eliminandoProp;

  return (
    <Modal open={open} title="Eliminar pedido" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-foreground">
          Vas a eliminar el pedido{" "}
          <span className="font-semibold font-mono tabular-nums">
            {formatOrderNumber({ id: pedidoId, numero_pedido: orderNumber })}
          </span> de{" "}
          <span className="font-semibold">{clienteNombre}</span>. Esta acción no se puede deshacer.
        </p>
        {error ? (
          <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{error}</p>
        ) : null}
        <div className="flex gap-3">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={onClose}
            disabled={eliminando}
          >
            Cancelar
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={eliminando}
            onClick={onConfirm}
          >
            Sí, eliminar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export type ModalEliminarPedidoProps = DeleteOrderModalProps;
export const ModalEliminarPedido = DeleteOrderModal;
