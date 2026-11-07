"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Edit,
  FileWarning,
  Package,
  PackageCheck,
  Percent,
  Trash2,
  Undo2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/input";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { PaymentForm } from "@/components/payments/payment-form";
import { OrderInfoHeader } from "@/components/orders/order-info-header";
import { OrderPaymentsList } from "@/components/orders/order-payments-list";
import { OrderHistoryTimeline } from "@/components/orders/order-history-timeline";
import { CancelOrderModal } from "@/components/orders/modals/cancel-order-modal";
import { RejectOrderModal } from "@/components/orders/modals/reject-order-modal";
import { DeliverOrderModal } from "@/components/orders/modals/deliver-order-modal";
import { EditDiscountModal } from "@/components/orders/modals/edit-discount-modal";
import { DeleteOrderModal } from "@/components/orders/modals/delete-order-modal";
import { AssignCollectorModal } from "@/components/orders/modals/assign-collector-modal";
import { ManualCloseOrderModal } from "@/components/orders/modals/manual-close-order-modal";

const ReceiptModal = dynamic(
  () => import("@/components/payments/receipt-modal").then((m) => m.ReceiptModal),
  { ssr: false },
);
import { cn } from "@/lib/utils/cn";
import { formatNumber, formatUsd } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import {
  ESTADO_PEDIDO_LABELS,
  ESTADO_PEDIDO_TONE,
  TIPO_VENTA_LABELS,
  TIPO_VENTA_TONE,
} from "@/lib/utils/labels";
import { isCollectibleOrder, getShortOrderId } from "@/lib/domain/orders";
import {
  canAssignCollector,
  canCancelOrder,
  canManualCloseOrder,
  canEditPayment,
  canEditDiscount,
  canEditOrder,
  canDeleteOrder,
  canDeliverOrder,
  canEvaluateOrder,
  canRegisterCustomerPayment,
  canVerifyPayment,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { useOrderDetail } from "@/lib/hooks/use-order-detail";
import type { Payment } from "@/types";

export default function PedidoDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();
  const { formatWithEquivalent, formatRef } = useCurrencyRef();
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  const {
    order,
    customer,
    history,
    payments,
    collectors,
    supervisors,
    isManagement,
    showAmounts,
    pendingBalance,
    isTerminal,
    accessAllowed,
    vehicleStock,
    processing,
    modal,
    setModal,
    reason,
    setReason,
    newDiscount,
    setNewDiscount,
    deliverySupervisorId,
    setDeliverySupervisorId,
    paymentToEdit,
    setPaymentToEdit,
    paymentToDelete,
    setPaymentToDelete,
    expandedPaymentsForOrderId,
    setExpandedPaymentsForOrderId,
    deleting,
    deleteError,
    reload,
    getProfileName,
    changeStatus,
    manualClose,
    saveDiscount,
    saveCollector,
    togglePaymentVerification,
    confirmDeletePayment,
    confirmDeleteOrder,
  } = useOrderDetail(id, user);

  const [paymentForReceipt, setPaymentForReceipt] = useState<Payment | null>(null);

  if (!user) return <LoadingScreen />;
  if (order === undefined) return <LoadingScreen label="Cargando pedido…" />;

  if (order === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Pedido" />
        <EmptyState
          icon={FileWarning}
          title="Pedido no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  if (!accessAllowed) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Pedido" />
        <EmptyState
          icon={Ban}
          title="No puedes ver este pedido"
          description="Este pedido no forma parte de tu cartera."
          action={<Button onClick={() => router.push("/pedidos")}>Volver a pedidos</Button>}
        />
      </div>
    );
  }

  const canApprove = canEvaluateOrder(user.role) && order.estado === "captado";
  const canReject = canEvaluateOrder(user.role) && order.estado === "captado";
  const canDeliver = canDeliverOrder(user.role) && order.estado === "evaluado";
  const canCancel = canCancelOrder(user.role) && !isTerminal;
  const canDiscount = canEditDiscount(user.role) && !isTerminal;
  const canCollect =
    canRegisterCustomerPayment(user.role) && pendingBalance > 0 && isCollectibleOrder(order.estado);
  const canEdit = canEditOrder(user.role, user.id, order) && !isTerminal;
  const canEditPayments = canEditPayment(user.role);
  const canVerifyPayments = canVerifyPayment(user.role);
  const canDelete = canDeleteOrder(user.role);
  const closeThreshold = 1.0;
  const canCloseManually =
    canManualCloseOrder(user.role) &&
    order.estado === "entregado" &&
    pendingBalance > 0 &&
    pendingBalance <= closeThreshold;
  const showCollectorAssignment =
    order.deuda_estado === "vencido" && canAssignCollector(user.role);

  async function handleDeliver() {
    if (isManagement && !deliverySupervisorId) {
      setDeliveryError("Elige quién entregó el pedido.");
      return;
    }
    const supId = isManagement ? deliverySupervisorId : user!.id;
    await changeStatus("entregado", { supervisor_id: supId });
  }

  const secondaryActions: CardAction[] = (() => {
    const items: CardAction[] = [];

    // 1. Operaciones y edición comercial (constructivas)
    if (canEdit) {
      items.push({
        key: "editar",
        label: "Editar",
        icon: Edit,
        ariaLabel: "Editar pedido",
        onSelect: () => router.push(`/pedidos/${id}/editar`),
      });
    }

    if (canAssignCollector(user.role)) {
      items.push({
        key: "asignar_cobrador",
        label: order.cobrador_asignado_id ? "Cambiar cobrador" : "Asignar cobrador",
        icon: UserCheck,
        ariaLabel: "Modificar cobrador asignado",
        disabled: processing,
        onSelect: () => setModal("asignar_cobrador"),
      });
    }

    if (canDiscount) {
      items.push({
        key: "descuento",
        label: "Descuento",
        icon: Percent,
        ariaLabel: "Aplicar descuento",
        disabled: processing,
        onSelect: () => {
          setNewDiscount(String(order.descuento_usd));
          setModal("descuento");
        },
      });
    }

    // 2. Resolución y ciclo de vida (administrativas)
    const hasConstructiveItems = items.length > 0;
    let resolutionDividerAdded = false;

    if (canCloseManually) {
      items.push({
        key: "cerrar_manual",
        label: `Cerrar cuenta (${formatUsd(pendingBalance)})`,
        icon: CheckCircle2,
        ariaLabel: `Cerrar cuenta condonando ${formatUsd(pendingBalance)}`,
        disabled: processing,
        separator: hasConstructiveItems && !resolutionDividerAdded,
        onSelect: () => setModal("cerrar_manual"),
      });
      resolutionDividerAdded = true;
    }

    if (canCancel) {
      items.push({
        key: "cancelar",
        label: "Cancelar",
        icon: Undo2,
        ariaLabel: "Cancelar pedido",
        disabled: processing,
        separator: hasConstructiveItems && !resolutionDividerAdded,
        onSelect: () => setModal("cancelar"),
      });
      resolutionDividerAdded = true;
    }

    if (canReject) {
      items.push({
        key: "rechazar",
        label: "Rechazar",
        icon: XCircle,
        tone: "danger" as const,
        ariaLabel: "Rechazar pedido",
        disabled: processing,
        separator: hasConstructiveItems && !resolutionDividerAdded,
        onSelect: () => setModal("rechazar"),
      });
      resolutionDividerAdded = true;
    }

    // 3. Acción destructiva crítica
    if (canDelete) {
      items.push({
        key: "eliminar",
        label: "Eliminar",
        icon: Trash2,
        tone: "danger" as const,
        ariaLabel: "Eliminar pedido",
        disabled: processing,
        separator: items.length > 0,
        onSelect: () => setModal("eliminar_pedido_confirm"),
      });
    }

    return items;
  })();

  const paidPercentage =
    order && order.monto_total_usd > 0
      ? (order.monto_pagado_usd / order.monto_total_usd) * 100
      : 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={getShortOrderId(order.id)}
        action={
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge tone={ESTADO_PEDIDO_TONE[order.estado]}>
              {ESTADO_PEDIDO_LABELS[order.estado]}
            </Badge>
            <Badge tone={TIPO_VENTA_TONE[order.tipo_venta]}>
              {order.tipo_venta === "credito" ? "Crédito" : "Contado"}
            </Badge>
            <CardMenu items={secondaryActions} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <OrderInfoHeader
            order={order}
            customer={customer}
            getProfileName={getProfileName}
            vehicleStock={vehicleStock}
          />

          {order.items && order.items.length > 0 ? (
            <Card className="flex flex-col gap-3 p-4 sm:p-5 bg-surface shadow-card">
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Renglones del Pedido ({order.items.length})
                </span>
                <span className="text-xs font-semibold text-foreground">
                  {formatNumber(order.cantidad)} cajas
                </span>
              </div>
              <div className="flex flex-col divide-y divide-border/40">
                {order.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between py-2 text-xs">
                    <div className="flex flex-col min-w-0 flex-1 pr-2">
                      <span className="font-bold text-foreground truncate">{it.producto_nombre}</span>
                      <span className="text-muted text-xs">
                        {formatNumber(it.cantidad)} {it.cantidad === 1 ? "caja" : "cajas"}
                        {showAmounts ? ` · ${formatUsd(it.precio_unitario_usd)} c/u` : ""}
                      </span>
                    </div>
                    {showAmounts ? (
                      <span className="font-bold text-foreground shrink-0">{formatUsd(it.subtotal_usd)}</span>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {showCollectorAssignment ? (
            <Card className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">Cobrador de esta deuda</span>
                <Badge tone={order.cobrador_asignado_id ? "info" : "neutral"}>
                  {order.cobrador_asignado_id
                    ? getProfileName(order.cobrador_asignado_id)
                    : "Sin asignar"}
                </Badge>
              </div>
              <Field
                label="Asignar a un cobrador"
                htmlFor="cobrador-pedido"
                hint="Esta deuda está vencida. Asígnale un cobrador; cada deuda se gestiona por separado."
              >
                <Select
                  id="cobrador-pedido"
                  value={order.cobrador_asignado_id ?? ""}
                  disabled={processing}
                  onChange={(e) => void saveCollector(e.target.value)}
                >
                  <option value="">Sin cobrador</option>
                  {collectors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </Card>
          ) : null}

          {showAmounts ? (
            <Card className="flex flex-col gap-4 p-4 sm:p-5 bg-surface shadow-card">
              {(() => {
                const totalEq = formatWithEquivalent(order.monto_total_usd);
                const paidEq = formatWithEquivalent(order.monto_pagado_usd);
                const balanceEq = formatWithEquivalent(pendingBalance);

                return (
                  <>
                    <div className="flex items-baseline justify-between gap-3 pb-1 border-b border-border/50">
                      <span className="text-xs uppercase font-bold tracking-wider text-muted">
                        Total facturado
                      </span>
                      <div className="flex flex-col items-end">
                        <span className="text-2xl sm:text-3xl font-black text-foreground">
                          {totalEq.principal}
                        </span>
                        <span className="text-xs sm:text-sm font-semibold text-muted">
                          {totalEq.ves}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col justify-between rounded-2xl bg-surface-muted/50 p-3 border border-border/60">
                        <span className="text-xs font-semibold text-muted">Pagado</span>
                        <div className="flex flex-col pt-1">
                          <span className="text-lg sm:text-xl font-black text-success">
                            {paidEq.principal}
                          </span>
                          {order.monto_pagado_usd > 0 ? (
                            <span className="text-[11px] sm:text-xs font-semibold text-muted">
                              {paidEq.ves}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-2xl bg-surface-muted/50 p-3 border border-border/60">
                        <span className="text-xs font-semibold text-muted">Saldo pendiente</span>
                        <div className="flex flex-col pt-1">
                          <span
                            className={cn(
                              "text-lg sm:text-xl font-black",
                              pendingBalance > 0
                                ? order.deuda_estado === "vencido"
                                  ? "text-danger"
                                  : "text-amber-600 dark:text-amber-400"
                                : "text-success",
                            )}
                          >
                            {pendingBalance > 0 ? balanceEq.principal : "Al día"}
                          </span>
                          {pendingBalance > 0 ? (
                            <span className="text-[11px] sm:text-xs font-semibold text-muted">
                              {balanceEq.ves}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div className="flex flex-col gap-1.5 pt-0.5">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-medium">Progreso de cobro</span>
                  <span className="font-bold text-foreground">{paidPercentage.toFixed(0)}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-border/80 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      paidPercentage >= 100
                        ? "bg-success"
                        : paidPercentage > 0
                          ? "bg-primary"
                          : "bg-transparent",
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, paidPercentage))}%` }}
                  />
                </div>
              </div>

              <details className="group rounded-2xl bg-surface-muted/60 border border-border/70 p-3 text-sm transition-all">
                <summary className="cursor-pointer font-bold text-xs uppercase tracking-wider text-muted flex items-center justify-between list-none">
                  <span>Desglose de cálculo e impuestos</span>
                  <ChevronDown
                    className="h-4 w-4 text-muted transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="flex flex-col gap-2 pt-3 mt-2 border-t border-border/50 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Tipo de venta</span>
                    <span className="font-medium text-foreground">
                      {TIPO_VENTA_LABELS[order.tipo_venta]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Precio unitario</span>
                    <span className="font-medium text-foreground">
                      {formatRef(order.precio_unitario_usd)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Subtotal</span>
                    <span className="font-medium text-foreground">{formatRef(order.subtotal_usd)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Descuento aplicado</span>
                    <span className="font-medium text-foreground">− {formatRef(order.descuento_usd)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">IVA incluido ({order.iva_pct}%)</span>
                    <span className="font-medium text-foreground">{formatRef(order.iva_usd)}</span>
                  </div>
                  {order.recargo_mora_usd > 0 ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Recargo por mora</span>
                      <span className="font-medium text-danger">{formatRef(order.recargo_mora_usd)}</span>
                    </div>
                  ) : null}
                </div>
              </details>

              {canCloseManually ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-warning/10 border border-warning/30 mt-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                    <div className="flex flex-col text-xs">
                      <span className="font-bold text-foreground">Saldo residual condonable</span>
                      <span className="text-muted">El saldo de {formatRef(pendingBalance)} está debajo del umbral de cierre manual ({formatRef(closeThreshold)}).</span>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="min-h-[44px] px-3.5 text-xs font-bold shrink-0 border-warning/40 hover:bg-warning/20 self-start sm:self-auto"
                    onClick={() => setModal("cerrar_manual")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
                    Cerrar cuenta ({formatRef(pendingBalance)})
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}

          {user?.role === "promotor" ? (
            <div className="rounded-2xl border border-primary/20 bg-primary-soft/30 p-3.5 text-xs text-muted flex items-center gap-2.5">
              <Package className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold text-foreground">Seguimiento de entrega</p>
                <p className="text-muted mt-0.5">
                  {order.estado === "captado"
                    ? "Tu pedido está a la espera de evaluación por el supervisor."
                    : order.estado === "evaluado"
                      ? `El supervisor (${getProfileName(order.supervisor_id)}) procesará la entrega en ruta.`
                      : order.estado === "entregado"
                        ? "Mercadería entregada al cliente con éxito."
                        : "Pedido finalizado."}
                </p>
              </div>
            </div>
          ) : null}

          {canApprove || canDeliver || canCollect ? (
            <div className="flex flex-col gap-2">
              {canApprove ? (
                <Button
                  size="lg"
                  variant="success"
                  fullWidth
                  disabled={processing}
                  className="min-h-12 shadow-sm"
                  onClick={() =>
                    changeStatus("evaluado", {
                      supervisor_id:
                        user.role === "supervisor" ? user.id : order.supervisor_id,
                    })
                  }
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  Aprobar pedido
                </Button>
              ) : canDeliver ? (
                <Button
                  size="lg"
                  fullWidth
                  disabled={processing}
                  className="min-h-12 shadow-sm"
                  onClick={() => {
                    if (isManagement) {
                      setDeliveryError(null);
                      setModal("entregar");
                      return;
                    }
                    void handleDeliver();
                  }}
                >
                  <PackageCheck className="h-5 w-5" aria-hidden="true" />
                  Registrar entrega
                </Button>
              ) : canCollect ? (
                <>
                  <Button size="lg" fullWidth onClick={() => setModal("cobrar")}>
                    <CreditCard className="h-5 w-5" aria-hidden />
                    Cobrar saldo ({formatUsd(pendingBalance)})
                  </Button>
                  {canCloseManually ? (
                    <Button
                      size="md"
                      variant="secondary"
                      fullWidth
                      disabled={processing}
                      className="font-bold gap-2 text-warning border-warning/30"
                      onClick={() => setModal("cerrar_manual")}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden />
                      Cerrar cuenta y condonar {formatUsd(pendingBalance)}
                    </Button>
                  ) : null}
                </>
              ) : canCloseManually ? (
                <Button
                  size="md"
                  variant="secondary"
                  fullWidth
                  disabled={processing}
                  className="font-bold gap-2 text-warning border-warning/30"
                  onClick={() => setModal("cerrar_manual")}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                  Cerrar cuenta y condonar {formatUsd(pendingBalance)}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 lg:col-span-7">
          {showAmounts ? (
            <section className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">Pagos</h2>
                <span className="text-xs text-muted">
                  {payments.length === 0
                    ? "Sin pagos todavía"
                    : `${payments.length} ${payments.length === 1 ? "pago" : "pagos"}`}
                </span>
              </div>

              <OrderPaymentsList
                order={order}
                payments={payments}
                getProfileName={getProfileName}
                canEditPayments={canEditPayments}
                canVerifyPayments={canVerifyPayments}
                onEditPayment={(c) => setPaymentToEdit(c)}
                onDeletePayment={(c) => setPaymentToDelete(c)}
                onToggleVerified={(c) => void togglePaymentVerification(c.id, c.verificado)}
                onViewReceipt={(c) => setPaymentForReceipt(c)}
                showAll={expandedPaymentsForOrderId === id}
                onToggleShowAll={() =>
                  setExpandedPaymentsForOrderId((prev: string | null) => (prev === id ? null : id))
                }
              />
            </section>
          ) : null}

          <OrderHistoryTimeline
            history={history}
            getProfileName={getProfileName}
          />
        </div>
      </div>

      <RejectOrderModal
        open={modal === "rechazar"}
        reason={reason}
        onReasonChange={setReason}
        onConfirm={() => changeStatus("cancelado", { motivo: reason || null })}
        onClose={() => setModal(null)}
        processing={processing}
      />

      <DeliverOrderModal
        open={modal === "entregar"}
        supervisorId={deliverySupervisorId}
        supervisors={supervisors}
        error={deliveryError}
        onSupervisorChange={(val) => {
          setDeliverySupervisorId(val);
          setDeliveryError(null);
        }}
        onConfirm={() => void handleDeliver()}
        onClose={() => setModal(null)}
        processing={processing}
      />

      <CancelOrderModal
        open={modal === "cancelar"}
        reason={reason}
        onReasonChange={setReason}
        onConfirm={() => changeStatus("cancelado", { motivo: reason || null })}
        onClose={() => setModal(null)}
        processing={processing}
      />

      <EditDiscountModal
        open={modal === "descuento"}
        discount={newDiscount}
        currentDiscount={order.descuento_usd}
        onDiscountChange={setNewDiscount}
        onConfirm={() => void saveDiscount()}
        onClose={() => setModal(null)}
        processing={processing}
      />

      <Modal open={modal === "cobrar"} titulo="Registrar cobro" onClose={() => setModal(null)}>
        <PaymentForm
          orders={[order]}
          initialOrderId={order.id}
          getCustomerName={() => customer?.nombre ?? "Cliente"}
          onSaved={() => {
            setModal(null);
            void reload();
          }}
        />
      </Modal>

      <Modal
        open={Boolean(paymentToEdit)}
        titulo="Editar cobro"
        onClose={() => setPaymentToEdit(null)}
      >
        {paymentToEdit ? (
          <PaymentForm
            orders={[order]}
            initialPayment={paymentToEdit}
            getCustomerName={() => customer?.nombre ?? "Cliente"}
            onSaved={() => {
              setPaymentToEdit(null);
              void reload();
            }}
            onCancel={() => setPaymentToEdit(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(paymentToDelete)}
        titulo="Eliminar cobro"
        onClose={() => setPaymentToDelete(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el cobro de{" "}
            <span className="font-semibold">{customer?.nombre ?? "Cliente"}</span> por{" "}
            <span className="font-semibold">{formatRef(paymentToDelete?.monto_usd ?? 0)}</span>. El saldo del
            pedido se recalculará.
          </p>
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setPaymentToDelete(null)}
              disabled={processing}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => void confirmDeletePayment()}
              disabled={processing}
            >
              {processing ? <Spinner className="h-5 w-5" /> : null}
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>

      <ManualCloseOrderModal
        open={modal === "cerrar_manual"}
        order={order}
        reason={reason}
        onReasonChange={setReason}
        onConfirm={() => void manualClose(reason)}
        onClose={() => {
          setModal(null);
          setReason("");
        }}
        processing={processing}
      />

      <AssignCollectorModal
        open={modal === "asignar_cobrador"}
        order={order}
        customerName={customer?.nombre}
        collectors={collectors}
        currentCollectorId={order.cobrador_asignado_id}
        processing={processing}
        onConfirm={async (collectorId) => {
          await saveCollector(collectorId ?? "");
        }}
        onClose={() => setModal(null)}
      />

      <DeleteOrderModal
        open={modal === "eliminar_pedido_confirm"}
        orderId={order.id}
        customerName={customer?.nombre ?? "Cliente"}
        error={deleteError}
        onConfirm={() => void confirmDeleteOrder(() => router.push("/pedidos"))}
        onClose={() => setModal(null)}
        deleting={deleting}
      />

      {paymentForReceipt ? (
        <ReceiptModal
          isOpen={Boolean(paymentForReceipt)}
          onClose={() => setPaymentForReceipt(null)}
          payment={paymentForReceipt}
          customer={customer}
          order={order}
        />
      ) : null}
    </div>
  );
}
