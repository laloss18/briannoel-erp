"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import {
  Ban,
  FileWarning,
  Pencil,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { PhotoThumbnail } from "@/components/customers/photo-thumbnail";
import { CustomerInfoHeader } from "@/components/customers/customer-info-header";
import { OrderCard } from "@/components/orders/order-card";
import { buildOrderMenuItems } from "@/components/orders/build-order-menu";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useOrderActions } from "@/lib/hooks/use-order-actions";
import {
  canDeliverOrder,
  canEditCustomer,
  canDeleteCustomer,
  canEvaluateOrder,
  canRegisterCustomerPayment,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { useCustomerDetail } from "@/lib/hooks/use-customer-detail";
import type { Order } from "@/types";

const HIDDEN_ORDER_STATUSES: readonly string[] = ["cancelado", "rechazado"];

const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false },
);
const OrderActionModals = dynamic(
  () => import("@/components/orders/order-action-modals").then((m) => m.OrderActionModals),
  { ssr: false },
);

export default function ClienteDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [expandOrders, setExpandOrders] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const { formatRef } = useCurrencyRef();

  const {
    customer,
    customerOrders,
    fullLocationPath,
    summary,
    score,
    showAmounts,
    eligibleCollectors,
    accessAllowed,
    deleting,
    deleteError,
    reload,
    deleteCustomer,
  } = useCustomerDetail(id, user);

  const orderActions = useOrderActions({ user, onSuccess: reload });

  async function changeOrderStatus(order: Order, nextStatus: Order["estado"]) {
    if (!user) return;
    setStatusUpdating(true);
    try {
      await getDataProvider().cambiarEstadoPedido({
        pedido_id: order.id,
        estado: nextStatus,
        cambiado_por: user.id,
        supervisor_id: user.role === "supervisor" ? user.id : order.supervisor_id,
      });
      await reload();
    } finally {
      setStatusUpdating(false);
    }
  }

  if (!user) return <LoadingScreen />;
  if (customer === undefined) return <LoadingScreen label="Cargando cliente…" />;

  if (customer === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Cliente" />
        <EmptyState
          icon={FileWarning}
          title="Cliente no encontrado"
          description="Es posible que se haya eliminado o que el enlace sea incorrecto."
          action={<Button onClick={() => router.push("/clientes")}>Volver</Button>}
        />
      </div>
    );
  }

  if (!accessAllowed) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Cliente" />
        <EmptyState
          icon={Ban}
          title="No puedes ver este cliente"
          description="Este cliente no forma parte de tu cartera."
          action={<Button onClick={() => router.push("/clientes")}>Volver</Button>}
        />
      </div>
    );
  }

  const canEdit = canEditCustomer(user.role, user.id, customer);
  const canDelete = canDeleteCustomer(user.role);
  const canApprove = canEvaluateOrder(user.role);
  const canDeliver = canDeliverOrder(user.role);
  const canCollect = canRegisterCustomerPayment(user.role);

  const customerActions: CardAction[] = [
    ...(canEdit
      ? [
          {
            key: "editar",
            label: "Editar",
            description: "Modificar datos del cliente",
            icon: Pencil,
            ariaLabel: `Editar cliente ${customer.nombre}`,
            onSelect: () => router.push(`/clientes/${id}/editar`),
          },
        ]
      : []),
    ...(canDelete
      ? [
          {
            key: "eliminar",
            label: "Eliminar",
            description: "Remover cliente de la cartera",
            icon: Trash2,
            tone: "danger" as const,
            ariaLabel: `Eliminar cliente ${customer.nombre}`,
            onSelect: () => setDeleteModalOpen(true),
          },
        ]
      : []),
  ];

  const filteredOrders = expandOrders
    ? customerOrders
    : customerOrders.filter((p) => !HIDDEN_ORDER_STATUSES.includes(p.estado));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={customer.nombre}
        subtitle={fullLocationPath}
        action={
          customerActions.length > 0 ? (
            <CardMenu items={customerActions} className="min-h-[44px] min-w-[44px]" />
          ) : null
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <CustomerInfoHeader
            customer={customer}
            score={score}
            summary={
              summary ?? { pedidos: 0, deudaUsd: 0, deudaEstado: null, diasUltimoPedido: null }
            }
            showAmounts={showAmounts}
          />

          <Button
            variant="primary"
            fullWidth
            className="h-11 rounded-xl font-semibold whitespace-nowrap"
            onClick={() => router.push(`/pedidos/nuevo?clienteId=${customer.id}`)}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden />
            Nuevo pedido
          </Button>

          {customer.foto_identidad || customer.foto_cliente ? (
            <section className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-surface p-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Fotos</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {customer.foto_identidad ? (
                  <div className="flex flex-col items-center gap-1">
                    <PhotoThumbnail path={customer.foto_identidad} className="h-24 w-full rounded-xl" />
                    <span className="text-xs font-medium text-muted">Cédula / RIF</span>
                  </div>
                ) : null}
                {customer.foto_cliente ? (
                  <div className="flex flex-col items-center gap-1">
                    <PhotoThumbnail path={customer.foto_cliente} className="h-24 w-full rounded-xl" />
                    <span className="text-xs font-medium text-muted">Fachada / Local</span>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                Historial de pedidos
              </h2>
              <span className="text-xs font-mono tabular-nums text-muted">
                {customerOrders.length} {customerOrders.length === 1 ? "pedido" : "pedidos"}
              </span>
            </div>

            {customerOrders.length === 0 ? (
              <EmptyState
                title="Sin pedidos"
                description="Este cliente aún no tiene pedidos registrados."
              />
            ) : (
              <div className="flex flex-col gap-3">
                <ul className="flex flex-col gap-3">
                  {filteredOrders.map((p) => (
                    <li key={p.id}>
                      <OrderCard
                        order={p}
                        customerName={customer.nombre}
                        showAmounts={showAmounts}
                        hideContactSlot={true}
                        processing={statusUpdating || orderActions.processing}
                        menuItems={buildOrderMenuItems({
                          order: p,
                          user,
                          orderActions,
                          router,
                          formatRef,
                        })}
                        onApprove={
                          canApprove && !statusUpdating
                            ? (ord) => void changeOrderStatus(ord, "evaluado")
                            : undefined
                        }
                        onDeliver={
                          canDeliver && !statusUpdating
                            ? (ord) => void changeOrderStatus(ord, "entregado")
                            : undefined
                        }
                        onCollect={
                          canCollect ? (ord) => orderActions.openPaymentModal(ord) : undefined
                        }
                      />
                    </li>
                  ))}
                </ul>

                {customerOrders.some((p) => HIDDEN_ORDER_STATUSES.includes(p.estado)) ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => setExpandOrders((v) => !v)}
                  >
                    {expandOrders ? "Ocultar cancelados/rechazados" : "Ver todos (incluye cancelados)"}
                  </Button>
                ) : null}
              </div>
            )}
          </section>
        </div>
      </div>

      <Modal open={deleteModalOpen} title="Eliminar cliente" onClose={() => setDeleteModalOpen(false)}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar a <span className="font-semibold">{customer.nombre}</span>. Esta acción no
            se puede deshacer.
          </p>
          {deleteError ? (
            <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{deleteError}</p>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setDeleteModalOpen(false)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={deleting}
              onClick={() => void deleteCustomer(() => router.push("/clientes"))}
            >
              Eliminar
            </Button>
          </div>
        </div>
      </Modal>

      <OrderActionModals
        actions={orderActions}
        getCustomerName={() => customer.nombre}
        collectors={eligibleCollectors}
        onPaymentSaved={() => void reload()}
        onDeleted={() => void reload()}
      />
    </div>
  );
}
