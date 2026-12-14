"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import {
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
import { SearchableListPopover } from "@/components/ui/searchable-list-popover";
import { LoadingScreen, Spinner } from "@/components/ui/spinner";
import { OrderInfoHeader } from "@/components/orders/order-info-header";
import { OrderFinancialSummaryCard } from "@/components/orders/order-financial-summary-card";
import { OrderPrizeCard } from "@/components/orders/order-prize-card";
import { OrderPaymentsList } from "@/components/orders/order-payments-list";
import { OrderHistoryTimeline } from "@/components/orders/order-history-timeline";
import { formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import {
  ESTADO_PEDIDO_LABELS,
  ESTADO_PEDIDO_TONE,
  TIPO_VENTA_TONE,
} from "@/lib/utils/labels";
import { isCollectibleOrder, formatOrderNumber } from "@/lib/domain/orders";
import {
  canAssignCollector,
  canCancelOrder,
  canCloseOrderManually,
  canEditPayment,
  canEditDiscount,
  canEditOrder,
  canDeleteOrder,
  canDeliverOrder,
  canEvaluateOrder,
  canGrantPrizeConcession,
  canRedeemPrize,
  canRegisterCustomerPayment,
  canRevokePrizeRedemption,
  canToggleOrderPrizeMode,
  canVerifyPayment,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { useOrderDetail } from "@/lib/hooks/use-order-detail";
import type { Payment } from "@/types";

const PaymentForm = dynamic(
  () => import("@/components/payments/payment-form").then((m) => m.PaymentForm),
  { ssr: false },
);
const CancelOrderModal = dynamic(
  () => import("@/components/orders/modals/cancel-order-modal").then((m) => m.CancelOrderModal),
  { ssr: false },
);
const RejectOrderModal = dynamic(
  () => import("@/components/orders/modals/reject-order-modal").then((m) => m.RejectOrderModal),
  { ssr: false },
);
const DeliverOrderModal = dynamic(
  () => import("@/components/orders/modals/deliver-order-modal").then((m) => m.DeliverOrderModal),
  { ssr: false },
);
const EditDiscountModal = dynamic(
  () => import("@/components/orders/modals/edit-discount-modal").then((m) => m.EditDiscountModal),
  { ssr: false },
);
const DeleteOrderModal = dynamic(
  () => import("@/components/orders/modals/delete-order-modal").then((m) => m.DeleteOrderModal),
  { ssr: false },
);
const AssignCollectorModal = dynamic(
  () => import("@/components/orders/modals/assign-collector-modal").then((m) => m.AssignCollectorModal),
  { ssr: false },
);
const ManualCloseOrderModal = dynamic(
  () => import("@/components/orders/modals/manual-close-order-modal").then((m) => m.ManualCloseOrderModal),
  { ssr: false },
);
const ReceiptModal = dynamic(
  () => import("@/components/payments/receipt-modal").then((m) => m.ReceiptModal),
  { ssr: false },
);
const RedeemPrizeModal = dynamic(
  () => import("@/components/orders/modals/redeem-prize-modal").then((m) => m.RedeemPrizeModal),
  { ssr: false },
);
const PrizeConcessionModal = dynamic(
  () =>
    import("@/components/orders/modals/prize-concession-modal").then(
      (m) => m.PrizeConcessionModal,
    ),
  { ssr: false },
);

export default function PedidoDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();
  const { formatRef, formatWithEquivalent } = useCurrencyRef();
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [collectorPopoverOpen, setCollectorPopoverOpen] = useState(false);
  const [collectorSearch, setCollectorSearch] = useState("");

  useEffect(() => {
    if (!collectorPopoverOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-collector-popover]")) return;
      setCollectorPopoverOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCollectorPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [collectorPopoverOpen]);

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
    prizes,
    prizeRedemptions,
    prizeEvaluation,
    redeemPrize,
    revokePrizeRedemption,
    grantPrizeConcession,
    revokePrizeConcession,
    toggleOrderPrizeMode,
  } = useOrderDetail(id, user);

  const [paymentForReceipt, setPaymentForReceipt] = useState<Payment | null>(null);
  const [deliverPrizeNow, setDeliverPrizeNow] = useState(false);
  const [deliverPrizeId, setDeliverPrizeId] = useState("");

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
    canCloseOrderManually(user.role) &&
    order.estado === "entregado" &&
    pendingBalance > 0 &&
    pendingBalance <= closeThreshold;
  const showCollectorAssignment =
    order.deuda_estado === "vencido" && canAssignCollector(user.role);

  const canDeliverPrizeWithOrder = Boolean(
    order.con_premio &&
      canRedeemPrize(user.role) &&
      Boolean(prizeEvaluation?.isFullPrice) &&
      Boolean(prizeEvaluation?.isFullyPaid) &&
      (prizeEvaluation?.maxPrizes ?? 0) > 0 &&
      (prizeEvaluation?.redeemedCount ?? 0) === 0,
  );

  async function handleDeliver() {
    if (isManagement && !deliverySupervisorId) {
      setDeliveryError("Elige quién entregó el pedido.");
      return;
    }
    const supId = isManagement ? deliverySupervisorId : user!.id;
    const chosenPrizeId =
      deliverPrizeId ||
      order?.premio_solicitado_id ||
      prizes.find((p) => p.activo && p.deleted_at === null)?.id ||
      "";
    const shouldDeliverPrize = canDeliverPrizeWithOrder && deliverPrizeNow && Boolean(chosenPrizeId);
    await changeStatus("entregado", { supervisor_id: supId });
    if (shouldDeliverPrize) {
      try {
        await redeemPrize(chosenPrizeId, 1);
      } catch (err) {
        console.warn("[OrderDetail] Order delivered but immediate prize redemption failed:", err);
      }
    }
    setDeliverPrizeNow(false);
  }

  const secondaryActions: CardAction[] = (() => {
    const items: CardAction[] = [];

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

    const hasConstructiveItems = items.length > 0;
    let resolutionDividerAdded = false;

    if (canCloseManually) {
      items.push({
        key: "cerrar_manual",
        label: `Cerrar cuenta (${formatRef(pendingBalance)})`,
        icon: CheckCircle2,
        ariaLabel: `Cerrar cuenta condonando ${formatRef(pendingBalance)}`,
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
        title={`Pedido ${formatOrderNumber(order)}`}
        action={
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge tone={ESTADO_PEDIDO_TONE[order.estado]}>
              {ESTADO_PEDIDO_LABELS[order.estado]}
            </Badge>
            <Badge tone={TIPO_VENTA_TONE[order.tipo_venta]}>
              {order.tipo_venta === "credito" ? "Crédito" : "Contado"}
            </Badge>
            <CardMenu items={secondaryActions} className="min-h-[44px] min-w-[44px]" />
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
            <Card className="flex flex-col gap-3 p-4 sm:p-5 bg-surface">
              <div className="pb-2 border-b border-border/60">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Renglones del pedido
                </span>
              </div>

              <div className="flex flex-col gap-3">
                {order.items.map((it) => {
                  const lineEq = formatWithEquivalent(it.subtotal_usd);
                  return (
                    <div
                      key={it.id}
                      className="flex flex-col gap-2.5 rounded-2xl border border-border/65 bg-surface-muted/30 p-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft/75 text-primary mt-0.5">
                          <Package className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-bold text-foreground leading-snug break-words pt-1">
                          {it.producto_nombre}
                        </span>
                      </div>

                      <div className="flex flex-col divide-y divide-border/50 rounded-xl border border-border/50 bg-surface overflow-hidden">
                        <div className="flex items-center justify-between gap-3 px-3 py-2">
                          <span className="text-xs font-semibold text-muted">Unidades</span>
                          <span className="text-sm font-bold font-mono tabular-nums text-foreground">
                            {formatNumber(it.cantidad)}{" "}
                            {it.cantidad === 1 ? "unidad" : "unidades"}
                          </span>
                        </div>

                        {showAmounts ? (
                          <>
                            <div className="flex items-center justify-between gap-3 px-3 py-2">
                              <span className="text-xs font-semibold text-muted">
                                Precio unitario
                              </span>
                              <span className="text-sm font-bold font-mono tabular-nums text-foreground">
                                {formatRef(it.precio_unitario_usd, 4)}
                              </span>
                            </div>

                            <div className="flex items-start justify-between gap-3 px-3 py-2.5">
                              <span className="text-xs font-semibold text-muted pt-0.5">
                                Subtotal
                              </span>
                              <div className="flex flex-col items-end text-right gap-0.5">
                                <span className="text-base font-extrabold font-mono tabular-nums text-foreground leading-tight">
                                  {lineEq.principal}
                                </span>
                                {lineEq.ves ? (
                                  <span className="text-xs font-medium font-mono tabular-nums text-muted">
                                    {lineEq.ves}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {showAmounts && order.items.length > 1 ? (
                <div className="flex items-start justify-between gap-2 pt-2.5 border-t border-border/60 text-xs">
                  <span className="font-semibold text-muted pt-0.5">
                    Subtotal ({formatNumber(order.cantidad)}{" "}
                    {order.cantidad === 1 ? "unidad" : "unidades"})
                  </span>
                  <div className="flex flex-col items-end text-right gap-0.5">
                    <span className="text-base font-extrabold font-mono tabular-nums text-foreground leading-tight">
                      {formatWithEquivalent(order.subtotal_usd).principal}
                    </span>
                    {formatWithEquivalent(order.subtotal_usd).ves ? (
                      <span className="text-xs font-medium font-mono tabular-nums text-muted">
                        {formatWithEquivalent(order.subtotal_usd).ves}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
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
                <div data-collector-popover className="relative w-full">
                  <button
                    id="cobrador-pedido"
                    type="button"
                    disabled={processing}
                    aria-expanded={collectorPopoverOpen}
                    aria-haspopup="listbox"
                    onClick={() => {
                      setCollectorSearch("");
                      setCollectorPopoverOpen((prev) => !prev);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left disabled:opacity-60 disabled:cursor-not-allowed ${
                      collectorPopoverOpen
                        ? "border-primary bg-primary/5 text-primary shadow-2xs"
                        : "border-border/80 bg-surface text-foreground hover:bg-surface-muted/50"
                    }`}
                  >
                    <span className="truncate">
                      {order.cobrador_asignado_id
                        ? getProfileName(order.cobrador_asignado_id)
                        : "Sin cobrador"}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                        collectorPopoverOpen ? "rotate-180 text-primary" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {collectorPopoverOpen && (
                    <SearchableListPopover
                      title="Asignar a un cobrador"
                      closeAriaLabel="Cerrar selector de cobrador"
                      listboxAriaLabel="Lista de cobradores"
                      searchPlaceholder="Buscar cobrador..."
                      searchAriaLabel="Buscar cobrador"
                      searchValue={collectorSearch}
                      onSearchChange={setCollectorSearch}
                      options={[
                        { id: "", label: "Sin cobrador" },
                        ...[...collectors]
                          .sort((a, b) =>
                            a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
                          )
                          .map((c) => ({ id: c.id, label: c.name })),
                      ]}
                      selectedId={order.cobrador_asignado_id ?? ""}
                      emptyLabel="No se encontraron cobradores"
                      onSelect={(collectorId) => {
                        setCollectorPopoverOpen(false);
                        void saveCollector(collectorId);
                      }}
                      onClose={() => setCollectorPopoverOpen(false)}
                      className="sm:w-full"
                    />
                  )}
                </div>
              </Field>
            </Card>
          ) : null}

          {showAmounts ? (
            <OrderFinancialSummaryCard
              order={order}
              pendingBalance={pendingBalance}
              paidPercentage={paidPercentage}
              canCloseManually={canCloseManually}
              closeThreshold={closeThreshold}
              onManualClose={() => setModal("cerrar_manual")}
            />
          ) : null}

          {prizeEvaluation ? (
            <OrderPrizeCard
              order={order}
              customer={customer}
              evaluation={prizeEvaluation}
              redemptions={prizeRedemptions}
              prizes={prizes}
              showAmounts={showAmounts}
              canRedeem={canRedeemPrize(user.role)}
              canGrantConcession={canGrantPrizeConcession(user.role)}
              canToggleMode={canToggleOrderPrizeMode(user.role)}
              canRevokeRedemption={canRevokePrizeRedemption(user.role)}
              processing={processing}
              getProfileName={getProfileName}
              onOpenRedeemModal={() => setModal("canjear_premio")}
              onOpenConcessionModal={() => setModal("concesion_premio")}
              onRevokeConcession={revokePrizeConcession}
              onTogglePrizeMode={toggleOrderPrizeMode}
              onRevokeRedemption={revokePrizeRedemption}
            />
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
                  className="min-h-12 shadow-none border border-success"
                  onClick={() =>
                    changeStatus("evaluado", {
                      supervisor_id:
                        user.role === "supervisor" ? user.id : order.supervisor_id,
                    })
                  }
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  Aprobar
                </Button>
              ) : canDeliver ? (
                <Button
                  size="lg"
                  fullWidth
                  disabled={processing}
                  className="min-h-12 shadow-none border border-primary"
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
                  Entregar
                </Button>
              ) : canCollect ? (
                <>
                  <Button size="lg" fullWidth onClick={() => setModal("cobrar")}>
                    <CreditCard className="h-5 w-5" aria-hidden />
                    Cobrar ({formatRef(pendingBalance)})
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
                      Cerrar ({formatRef(pendingBalance)})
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
                  Cerrar ({formatRef(pendingBalance)})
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

      {modal === "rechazar" && (
        <RejectOrderModal
          open={true}
          reason={reason}
          onReasonChange={setReason}
          onConfirm={() => changeStatus("cancelado", { motivo: reason || null })}
          onClose={() => setModal(null)}
          processing={processing}
        />
      )}

      {modal === "entregar" && (
        <DeliverOrderModal
          open={true}
          supervisorId={deliverySupervisorId}
          supervisors={supervisors}
          error={deliveryError}
          onSupervisorChange={(val) => {
            setDeliverySupervisorId(val);
            setDeliveryError(null);
          }}
          hasPrize={canDeliverPrizeWithOrder}
          prizes={prizes}
          requestedPrizeName={order.premio_solicitado_nombre}
          deliverPrizeNow={deliverPrizeNow}
          selectedPrizeId={
            deliverPrizeId ||
            order.premio_solicitado_id ||
            prizes.find((p) => p.activo && p.deleted_at === null)?.id ||
            ""
          }
          onDeliverPrizeNowChange={(checked) => {
            setDeliverPrizeNow(checked);
            if (checked && !deliverPrizeId) {
              setDeliverPrizeId(
                order.premio_solicitado_id ||
                  prizes.find((p) => p.activo && p.deleted_at === null)?.id ||
                  "",
              );
            }
          }}
          onSelectedPrizeIdChange={setDeliverPrizeId}
          onConfirm={() => void handleDeliver()}
          onClose={() => {
            setDeliverPrizeNow(false);
            setModal(null);
          }}
          processing={processing}
        />
      )}

      {modal === "cancelar" && (
        <CancelOrderModal
          open={true}
          reason={reason}
          onReasonChange={setReason}
          onConfirm={() => changeStatus("cancelado", { motivo: reason || null })}
          onClose={() => setModal(null)}
          processing={processing}
        />
      )}

      {modal === "descuento" && (
        <EditDiscountModal
          open={true}
          discount={newDiscount}
          currentDiscount={order.descuento_usd}
          onDiscountChange={setNewDiscount}
          onConfirm={() => void saveDiscount()}
          onClose={() => setModal(null)}
          processing={processing}
        />
      )}

      <Modal open={modal === "cobrar"} title="Registrar cobro" onClose={() => setModal(null)}>
        {modal === "cobrar" ? (
          <PaymentForm
            orders={[order]}
            initialOrderId={order.id}
            getCustomerName={() => customer?.nombre ?? "Cliente"}
            onSaved={() => {
              setModal(null);
              void reload();
            }}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(paymentToEdit)}
        title="Editar cobro"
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
        title="Eliminar cobro"
        onClose={() => setPaymentToDelete(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el cobro de{" "}
            <span className="font-semibold">{customer?.nombre ?? "Cliente"}</span> por{" "}
            <span className="font-semibold font-mono tabular-nums">
              {formatRef(paymentToDelete?.monto_usd ?? 0)}
            </span>
            . El saldo del pedido se recalculará.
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

      {modal === "cerrar_manual" && (
        <ManualCloseOrderModal
          open={true}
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
      )}

      {modal === "asignar_cobrador" && (
        <AssignCollectorModal
          open={true}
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
      )}

      {modal === "eliminar_pedido_confirm" && (
        <DeleteOrderModal
          open={true}
          orderId={order.id}
          customerName={customer?.nombre ?? "Cliente"}
          error={deleteError}
          onConfirm={() => void confirmDeleteOrder(() => router.push("/pedidos"))}
          onClose={() => setModal(null)}
          deleting={deleting}
        />
      )}

      {paymentForReceipt ? (
        <ReceiptModal
          isOpen={Boolean(paymentForReceipt)}
          onClose={() => setPaymentForReceipt(null)}
          payment={paymentForReceipt}
          customer={customer}
          order={order}
        />
      ) : null}

      {modal === "canjear_premio" && prizeEvaluation ? (
        <RedeemPrizeModal
          open={true}
          onClose={() => setModal(null)}
          prizes={prizes}
          maxQuantity={prizeEvaluation.remainingPrizes}
          isConcession={prizeEvaluation.isConcession}
          requestedPrizeId={order.premio_solicitado_id}
          requestedPrizeName={order.premio_solicitado_nombre}
          processing={processing}
          onConfirm={redeemPrize}
        />
      ) : null}

      {modal === "concesion_premio" && prizeEvaluation ? (
        <PrizeConcessionModal
          open={true}
          onClose={() => setModal(null)}
          customerName={customer?.nombre ?? "Cliente"}
          isHabitualConcession={Boolean(customer?.concesion_premio_habitual)}
          isFullyPaid={prizeEvaluation.isFullyPaid}
          processing={processing}
          onConfirm={grantPrizeConcession}
        />
      ) : null}
    </div>
  );
}
