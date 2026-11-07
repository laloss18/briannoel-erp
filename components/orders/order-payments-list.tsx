import { Pencil, Trash2 } from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PaymentCard } from "@/components/payments/payment-card";
import type { Order, Payment } from "@/types";

export interface OrderPaymentsListProps {
  pedido?: Order;
  order?: Order;
  cobros?: Payment[];
  payments?: Payment[];
  nombrePerfil?: (id: string | null) => string;
  getProfileName?: (id: string | null) => string;
  editaCobros?: boolean;
  canEditPayments?: boolean;
  verificaCobros?: boolean;
  canVerifyPayments?: boolean;
  onEditarCobro?: (payment: Payment) => void;
  onEditPayment?: (payment: Payment) => void;
  onEliminarCobro?: (payment: Payment) => void;
  onDeletePayment?: (payment: Payment) => void;
  onAlternarVerificado?: (payment: Payment) => void;
  onToggleVerified?: (payment: Payment) => void;
  onVerComprobante?: (payment: Payment) => void;
  onViewReceipt?: (payment: Payment) => void;
  mostrarTodos?: boolean;
  showAll?: boolean;
  onToggleMostrarTodos?: () => void;
  onToggleShowAll?: () => void;
  pagosVisibles?: number;
  visiblePaymentsCount?: number;
}

export function OrderPaymentsList(props: OrderPaymentsListProps) {
  const pedido = props.order ?? props.pedido!;
  const cobros = props.payments ?? props.cobros ?? [];
  const nombrePerfil = props.getProfileName ?? props.nombrePerfil ?? (() => "—");
  const editaCobros = props.canEditPayments ?? props.editaCobros ?? false;
  const verificaCobros = props.canVerifyPayments ?? props.verificaCobros ?? false;
  const onEditarCobro = props.onEditPayment ?? props.onEditarCobro ?? (() => {});
  const onDeletePayment = props.onDeletePayment ?? props.onEliminarCobro;
  const onAlternarVerificado = props.onToggleVerified ?? props.onAlternarVerificado ?? (() => {});
  const onViewReceipt = props.onViewReceipt ?? props.onVerComprobante;
  const mostrarTodos = props.showAll ?? props.mostrarTodos ?? false;
  const onToggleMostrarTodos = props.onToggleShowAll ?? props.onToggleMostrarTodos ?? (() => {});
  const pagosVisibles = props.visiblePaymentsCount ?? props.pagosVisibles ?? 10;
  const visiblePayments = mostrarTodos ? cobros : cobros.slice(0, pagosVisibles);

  if (cobros.length === 0) {
    return (
      <Card className="p-4">
        <p className="text-sm text-muted">
          Aún no se ha registrado ningún pago para este pedido.
        </p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {visiblePayments.map((payment) => {
          const menuItems: CardAction[] = editaCobros
            ? [
                {
                  key: "editar",
                  label: "Editar",
                  icon: Pencil,
                  ariaLabel: `Editar cobro ${payment.numero_recibo || ""}`,
                  onSelect: () => onEditarCobro(payment),
                },
                ...(onDeletePayment
                  ? [
                      {
                        key: "eliminar",
                        label: "Eliminar",
                        icon: Trash2,
                        tone: "danger" as const,
                        ariaLabel: `Eliminar cobro ${payment.numero_recibo || ""}`,
                        onSelect: () => onDeletePayment(payment),
                      },
                    ]
                  : []),
              ]
            : [];

          return (
            <li key={payment.id}>
              <PaymentCard
                payment={payment}
                context="order_detail"
                orderTasaBcv={pedido?.tasa_bcv}
                getProfileName={nombrePerfil}
                canVerify={verificaCobros}
                onToggleVerified={onAlternarVerificado}
                onViewReceipt={onViewReceipt}
                menuItems={menuItems}
              />
            </li>
          );
        })}
      </ul>

      {cobros.length > pagosVisibles ? (
        <Button
          variant="secondary"
          fullWidth
          aria-expanded={mostrarTodos}
          onClick={onToggleMostrarTodos}
        >
          {mostrarTodos
            ? "Ver menos"
            : `Ver más (${cobros.length - pagosVisibles} ${cobros.length - pagosVisibles === 1 ? "restante" : "restantes"})`}
        </Button>
      ) : null}
    </div>
  );
}

export type PedidoCobrosListProps = OrderPaymentsListProps;
export const PedidoCobrosList = OrderPaymentsList;
