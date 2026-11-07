"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Ban,
  ChevronRight,
  CreditCard,
  FileWarning,
  Pencil,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { PhotoThumbnail } from "@/components/customers/photo-thumbnail";
import { CustomerInfoHeader } from "@/components/customers/customer-info-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingScreen } from "@/components/ui/spinner";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { getShortOrderId } from "@/lib/domain/orders";
import {
  DEUDA_ESTADO_LABELS,
  DEUDA_ESTADO_TONE,
  TIPO_VENTA_LABELS,
} from "@/lib/utils/labels";
import {
  canEditCustomer,
  canDeleteCustomer,
  canRegisterCustomerPayment,
} from "@/lib/domain/permissions";
import { useSession } from "@/lib/session/session-provider";
import { useCustomerDetail } from "@/lib/hooks/use-customer-detail";
import { getPendingBalanceUsd } from "@/types";

const HIDDEN_ORDER_STATUSES: readonly string[] = ["cancelado", "rechazado"];

export default function ClienteDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const router = useRouter();

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [expandOrders, setExpandOrders] = useState(false);
  const { formatWithEquivalent } = useCurrencyRef();

  const {
    customer,
    customerOrders,
    fullLocationPath,
    summary,
    score,
    showAmounts,
    accessAllowed,
    deleting,
    deleteError,
    deleteCustomer,
  } = useCustomerDetail(id, user);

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
          action={<Button onClick={() => router.push("/clientes")}>Volver a clientes</Button>}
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
          action={<Button onClick={() => router.push("/clientes")}>Volver a clientes</Button>}
        />
      </div>
    );
  }

  const canEdit = canEditCustomer(user.role, user.id, customer);
  const canDelete = canDeleteCustomer(user.role);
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
            label: "Eliminar cliente",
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
            <CardMenu items={customerActions} />
          ) : null
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
          <CustomerInfoHeader
            customer={customer}
            score={score}
            summary={summary ?? { pedidos: 0, deudaUsd: 0, deudaEstado: null }}
            showAmounts={showAmounts}
          />

          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1 whitespace-nowrap"
              onClick={() => router.push("/pedidos/nuevo")}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden />
              Nuevo pedido
            </Button>
            {canCollect && (summary?.deudaUsd ?? 0) > 0 ? (
              <Button className="flex-1 whitespace-nowrap" onClick={() => router.push("/cobros")}>
                <CreditCard className="h-4 w-4" aria-hidden />
                Cobrar
              </Button>
            ) : null}
          </div>

          {customer.foto_identidad || customer.foto_cliente ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold text-foreground">Fotos</h2>
              <div className="flex gap-3">
                {customer.foto_identidad ? (
                  <div className="flex flex-1 flex-col items-center gap-1">
                    <PhotoThumbnail path={customer.foto_identidad} className="h-28 w-full" />
                    <span className="text-xs text-muted">Cédula / RIF</span>
                  </div>
                ) : null}
                {customer.foto_cliente ? (
                  <div className="flex flex-1 flex-col items-center gap-1">
                    <PhotoThumbnail path={customer.foto_cliente} className="h-28 w-full" />
                    <span className="text-xs text-muted">Fachada / Local</span>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 lg:col-span-7">
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Historial de pedidos</h2>
              <span className="text-xs text-muted">
                {customerOrders.length} {customerOrders.length === 1 ? "pedido" : "pedidos"}
              </span>
            </div>

            {customerOrders.length === 0 ? (
              <EmptyState
                title="Sin pedidos"
                description="Este cliente aún no tiene pedidos registrados."
              />
            ) : (
              <div className="flex flex-col gap-2">
                <ul className="flex flex-col gap-2">
                  {filteredOrders.map((p) => {
                    const pendingBalance = getPendingBalanceUsd(p);
                    const isDelivered = Boolean(p.fecha_entrega);
                    const isPaid = p.deuda_estado === "pagado" || (p.estado === "cerrado" && pendingBalance <= 0);

                    return (
                      <li key={p.id}>
                        <Link
                          href={`/pedidos/${p.id}`}
                          className="block transition-[transform,box-shadow,border-color] duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985]"
                        >
                          <Card className="flex flex-col gap-2.5 p-3.5 bg-surface">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col min-w-0">
                                <span className="font-mono text-xs font-bold text-foreground">
                                  {getShortOrderId(p.id)}
                                </span>
                                <span className="text-xs text-muted">
                                  {formatDate(p.created_at || p.fecha_pedido)}
                                </span>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span className="text-sm font-bold text-foreground">
                                  {formatNumber(p.cantidad)} cajas
                                </span>
                                {showAmounts ? (
                                  <span className="text-xs font-semibold text-muted flex items-baseline gap-1">
                                    <span>{formatWithEquivalent(p.monto_total_usd).principal}</span>
                                    <span className="text-xs text-muted">
                                      {formatWithEquivalent(p.monto_total_usd).ves}
                                    </span>
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/40">
                              <Badge tone={p.tipo_venta === "credito" ? "info" : "neutral"} size="sm">
                                {TIPO_VENTA_LABELS[p.tipo_venta]}
                              </Badge>
                              <Badge tone={isDelivered ? "success" : "info"} size="sm">
                                {isDelivered ? "Entregado" : "Por entregar"}
                              </Badge>
                              <Badge
                                tone={isPaid ? "success" : DEUDA_ESTADO_TONE[p.deuda_estado]}
                                size="sm"
                              >
                                {isPaid ? "Pagado" : DEUDA_ESTADO_LABELS[p.deuda_estado]}
                              </Badge>
                              <ChevronRight className="ml-auto h-4 w-4 text-muted shrink-0" />
                            </div>
                          </Card>
                        </Link>
                      </li>
                    );
                  })}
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

      <Modal open={deleteModalOpen} titulo="Eliminar cliente" onClose={() => setDeleteModalOpen(false)}>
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
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
