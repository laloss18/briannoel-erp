import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { idCorto } from "@/lib/pedidos";

export interface ModalEliminarPedidoProps {
  open: boolean;
  pedidoId: string;
  clienteNombre: string;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
  eliminando: boolean;
}

export function ModalEliminarPedido({
  open,
  pedidoId,
  clienteNombre,
  error,
  onConfirm,
  onClose,
  eliminando,
}: ModalEliminarPedidoProps) {
  return (
    <Modal open={open} titulo="Eliminar pedido" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-foreground">
          Vas a eliminar el pedido{" "}
          <span className="font-semibold">{idCorto(pedidoId)}</span> de{" "}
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
