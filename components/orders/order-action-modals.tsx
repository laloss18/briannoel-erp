"use client";

import dynamic from "next/dynamic";
import { SheetDrawer } from "@/components/ui/sheet-drawer";
import { Spinner } from "@/components/ui/spinner";
import type { OrderActionsController } from "@/lib/hooks/use-order-actions";
import type { Profile } from "@/types";

const PaymentForm = dynamic(
  () => import("@/components/payments/payment-form").then((m) => m.PaymentForm),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-40 items-center justify-center">
        <Spinner />
      </div>
    ),
  },
);

const AssignCollectorModal = dynamic(
  () => import("@/components/orders/modals/assign-collector-modal").then((m) => m.AssignCollectorModal),
  { ssr: false },
);

const RejectOrderModal = dynamic(
  () => import("@/components/orders/modals/reject-order-modal").then((m) => m.RejectOrderModal),
  { ssr: false },
);

const CancelOrderModal = dynamic(
  () => import("@/components/orders/modals/cancel-order-modal").then((m) => m.CancelOrderModal),
  { ssr: false },
);

const EditDiscountModal = dynamic(
  () => import("@/components/orders/modals/edit-discount-modal").then((m) => m.EditDiscountModal),
  { ssr: false },
);

const ManualCloseOrderModal = dynamic(
  () => import("@/components/orders/modals/manual-close-order-modal").then((m) => m.ManualCloseOrderModal),
  { ssr: false },
);

const DeleteOrderModal = dynamic(
  () => import("@/components/orders/modals/delete-order-modal").then((m) => m.DeleteOrderModal),
  { ssr: false },
);

const OrderReturnModal = dynamic(
  () => import("@/components/orders/modals/order-return-modal").then((m) => m.OrderReturnModal),
  { ssr: false },
);

export interface OrderActionModalsProps {
  actions: OrderActionsController;
  getCustomerName: (id: string) => string;
  collectors: Profile[];
  onPaymentSaved?: () => void;
  onDeleted?: () => void;
}

export function OrderActionModals({
  actions,
  getCustomerName,
  collectors,
  onPaymentSaved,
  onDeleted,
}: OrderActionModalsProps) {
  const {
    orderForPayment,
    orderToDelete,
    orderForCollectorAssign,
    orderForReject,
    orderForCancel,
    orderForDiscount,
    orderForManualClose,
    rejectReason,
    cancelReason,
    discountValue,
    manualCloseReason,
    processing,
    deleteError,
    setOrderForPayment,
    setOrderToDelete,
    setOrderForCollectorAssign,
    setOrderForReject,
    setOrderForCancel,
    setOrderForDiscount,
    setOrderForManualClose,
    setRejectReason,
    setCancelReason,
    setDiscountValue,
    setManualCloseReason,
    confirmReject,
    confirmCancel,
    confirmDiscount,
    confirmManualClose,
    confirmAssignCollector,
    confirmDelete,
  } = actions;

  return (
    <>
      <SheetDrawer
        open={Boolean(orderForPayment)}
        title="Registrar Cobro"
        onClose={() => setOrderForPayment(null)}
      >
        {orderForPayment ? (
          <PaymentForm
            orders={[orderForPayment]}
            initialOrderId={orderForPayment.id}
            getCustomerName={getCustomerName}
            onSaved={() => {
              setOrderForPayment(null);
              onPaymentSaved?.();
            }}
          />
        ) : null}
      </SheetDrawer>

      {orderToDelete ? (
        <DeleteOrderModal
          open={Boolean(orderToDelete)}
          orderId={orderToDelete.id}
          orderNumber={orderToDelete.numero_pedido}
          customerName={getCustomerName(orderToDelete.cliente_id)}
          error={deleteError}
          onConfirm={() => void confirmDelete(onDeleted)}
          onClose={() => setOrderToDelete(null)}
          deleting={processing}
        />
      ) : null}

      {orderForCollectorAssign ? (
        <AssignCollectorModal
          open={Boolean(orderForCollectorAssign)}
          order={orderForCollectorAssign}
          customerName={getCustomerName(orderForCollectorAssign.cliente_id)}
          collectors={collectors}
          currentCollectorId={orderForCollectorAssign.cobrador_asignado_id}
          processing={processing}
          onConfirm={async (collectorId) => {
            await confirmAssignCollector(collectorId);
          }}
          onClose={() => setOrderForCollectorAssign(null)}
        />
      ) : null}

      {orderForReject ? (
        <RejectOrderModal
          open={Boolean(orderForReject)}
          reason={rejectReason}
          onReasonChange={setRejectReason}
          onConfirm={() => void confirmReject()}
          onClose={() => {
            setOrderForReject(null);
            setRejectReason("");
          }}
          processing={processing}
        />
      ) : null}

      {orderForCancel ? (
        <CancelOrderModal
          open={Boolean(orderForCancel)}
          reason={cancelReason}
          onReasonChange={setCancelReason}
          onConfirm={() => void confirmCancel()}
          onClose={() => {
            setOrderForCancel(null);
            setCancelReason("");
          }}
          processing={processing}
        />
      ) : null}

      {orderForDiscount ? (
        <EditDiscountModal
          open={Boolean(orderForDiscount)}
          discount={discountValue}
          currentDiscount={orderForDiscount.descuento_usd}
          onDiscountChange={setDiscountValue}
          onConfirm={() => void confirmDiscount()}
          onClose={() => {
            setOrderForDiscount(null);
            setDiscountValue("");
          }}
          processing={processing}
        />
      ) : null}

      {orderForManualClose ? (
        <ManualCloseOrderModal
          open={Boolean(orderForManualClose)}
          order={orderForManualClose}
          reason={manualCloseReason}
          onReasonChange={setManualCloseReason}
          onConfirm={() => void confirmManualClose()}
          onClose={() => {
            setOrderForManualClose(null);
            setManualCloseReason("");
          }}
          processing={processing}
        />
      ) : null}
      {actions.orderForReturn ? (
        <OrderReturnModal
          open={Boolean(actions.orderForReturn)}
          order={actions.orderForReturn}
          customer={null}
          currentUserId={collectors[0]?.id ?? ""}
          onSuccess={async () => {
            actions.closeReturnModal();
            await onPaymentSaved?.();
          }}
          onClose={actions.closeReturnModal}
        />
      ) : null}
    </>
  );
}
