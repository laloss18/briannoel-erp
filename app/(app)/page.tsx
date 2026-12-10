"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { CapsuleToggle } from "@/components/ui/capsule-toggle";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StatusBanner } from "@/components/ui/status-banner";
import { OrderCard } from "@/components/orders/order-card";
import { buildOrderMenuItems } from "@/components/orders/build-order-menu";
import { PaymentCard } from "@/components/payments/payment-card";
import { ROLE_LABELS } from "@/lib/utils/labels";
import {
  canCreateOrder,
  canEditExchangeRate,
  canEditPayment,
  canVerifyPayment,
} from "@/lib/domain/permissions";
import { getCollectedById } from "@/lib/domain/payments";
import { useSession } from "@/lib/session/session-provider";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useOrderActions } from "@/lib/hooks/use-order-actions";
import { getDataProvider } from "@/lib/data";
import { fetchLiveExchangeRate } from "@/lib/domain/exchange-rate";
import { cn } from "@/lib/utils/cn";
import type { Order, Payment } from "@/types";

const PaymentForm = dynamic(
  () => import("@/components/payments/payment-form").then((m) => m.PaymentForm),
  { ssr: false }
);
const Modal = dynamic(
  () => import("@/components/ui/modal").then((m) => m.Modal),
  { ssr: false }
);
const SheetDrawer = dynamic(
  () => import("@/components/ui/sheet-drawer").then((m) => m.SheetDrawer),
  { ssr: false }
);
const ReceiptModal = dynamic(
  () => import("@/components/payments/receipt-modal").then((m) => m.ReceiptModal),
  { ssr: false }
);
const OrderActionModals = dynamic(
  () => import("@/components/orders/order-action-modals").then((m) => m.OrderActionModals),
  { ssr: false }
);

function getFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export default function HomePage() {
  const { user } = useSession();
  const router = useRouter();
  const [fetchingBcvUsd, setFetchingBcvUsd] = useState(false);
  const [fetchingBcvEur, setFetchingBcvEur] = useState(false);
  const [paymentForReceipt, setPaymentForReceipt] = useState<Payment | null>(null);
  const [paymentToEdit, setPaymentToEdit] = useState<Payment | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const { currencyRef, formatRef } = useCurrencyRef();
  const {
    stats,
    shiftItems,
    totalItems,
    ordersCount,
    paymentsCount,
    inboxTab,
    setInboxTab,
    attentionItems,
    profiles,
    refresh,
    currentRateUsd,
    currentRateEur,
    loading,
  } = useDashboard(user);

  const getProfileName = useMemo(() => {
    const map = new Map(profiles.map((p) => [p.id, p.name]));
    return (id: string | null) => {
      if (!id) return "Sin asignar";
      return map.get(id) ?? id;
    };
  }, [profiles]);

  const canVerifyPayments = user ? canVerifyPayment(user.role) : false;
  const canEditPayments = user ? canEditPayment(user.role) : false;

  const handleOpenEditPayment = (payment: Payment) => {
    getDataProvider().listPedidos().then(setAllOrders);
    setPaymentToEdit(payment);
  };

  const handleConfirmDeletePayment = async () => {
    if (!user || !paymentToDelete) return;
    setDeletingPayment(true);
    try {
      await getDataProvider().deleteCobro(paymentToDelete.id);
      setPaymentToDelete(null);
      refresh();
    } finally {
      setDeletingPayment(false);
    }
  };

  const buildPaymentActions = (payment: Payment, customerName: string): CardAction[] => {
    if (!canEditPayments) return [];
    return [
      {
        key: "editar",
        label: "Editar",
        icon: Pencil,
        ariaLabel: `Editar cobro de ${customerName}`,
        onSelect: () => handleOpenEditPayment(payment),
      },
      {
        key: "eliminar",
        label: "Eliminar",
        icon: Trash2,
        tone: "danger",
        ariaLabel: `Eliminar cobro de ${customerName}`,
        onSelect: () => setPaymentToDelete(payment),
      },
    ];
  };

  const orderActions = useOrderActions({
    user,
    onSuccess: refresh,
  });

  const handleToggleVerified = async (payment: Payment) => {
    if (!user) return;
    await getDataProvider().verificarCobro(payment.id, !payment.verificado, user.id);
    refresh();
  };

  const handleAprobar = async (order: Order) => {
    if (!user) return;
    await getDataProvider().cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "evaluado",
      cambiado_por: user.id,
      supervisor_id: user.role === "supervisor" ? user.id : order.supervisor_id,
    });
    refresh();
  };

  const handleEntregar = async (order: Order) => {
    if (!user) return;
    await getDataProvider().cambiarEstadoPedido({
      pedido_id: order.id,
      estado: "entregado",
      cambiado_por: user.id,
    });
    refresh();
  };

  if (!user) return null;

  async function refreshBcvDirect(currency: "USD" | "EUR") {
    if (currency === "USD") setFetchingBcvUsd(true);
    else setFetchingBcvEur(true);
    try {
      const officialRate = await fetchLiveExchangeRate(currency);
      if (officialRate && officialRate > 0) {
        await getDataProvider().createTasa({
          tasa: officialRate,
          moneda_origen: currency,
          fuente: "BCV",
        });
        refresh();
      }
    } catch (error) {
      console.warn("Error fetching BCV exchange rate:", error);
    } finally {
      if (currency === "USD") setFetchingBcvUsd(false);
      else setFetchingBcvEur(false);
    }
  }

  const pendingRegistrationCount =
    user.role === "owner" || user.role === "admin"
      ? profiles.filter((profile) => profile.estado_registro === "pendiente").length
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hola, ${getFirstName(user.name)}`}
        subtitle={`${ROLE_LABELS[user.role]} — Briannoel ERP`}
        action={
          canCreateOrder(user.role) ? (
            <Link
              href="/pedidos/nuevo"
              className="hidden md:inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-2xs transition-all hover:opacity-95 active:scale-95"
            >
              <Plus className="h-4 w-4" aria-hidden />
              <span>Nuevo pedido</span>
            </Link>
          ) : null
        }
      />

      {pendingRegistrationCount > 0 ? (
        <StatusBanner tone="warning" icon={Clock} role="status">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {pendingRegistrationCount === 1
                ? "Hay 1 solicitud de registro pendiente de aprobación."
                : `Hay ${pendingRegistrationCount} solicitudes de registro pendientes de aprobación.`}
            </span>
            <Link
              href="/usuarios?estado=pendiente"
              className="inline-flex items-center gap-1 font-bold underline underline-offset-2 hover:opacity-80"
            >
              <span>Revisar en Usuarios</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </StatusBanner>
      ) : null}

      {/* Executive Bento Grid: Exchange Rate + Daily KPI Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <section
          aria-label="Cotización del día"
          className="lg:col-span-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/90 bg-surface px-3.5 py-2.5 sm:p-4 shadow-card text-xs"
        >
          <div className="flex flex-col justify-between gap-1 lg:gap-2 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-subtle">
              Tasa del día:
            </span>
            <strong className="font-extrabold text-foreground font-mono tabular-nums text-lg sm:text-xl lg:text-2xl tracking-tight whitespace-nowrap">
              {currencyRef === "USD"
                ? currentRateUsd
                  ? `1$ = ${currentRateUsd.tasa.toFixed(2)} Bs`
                  : "No disponible"
                : fetchingBcvEur
                  ? "Consultando..."
                  : currentRateEur
                    ? `1€ = ${currentRateEur.tasa.toFixed(2)} Bs`
                    : "Consultando..."}
            </strong>
          </div>
          {canEditExchangeRate(user.role) ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => refreshBcvDirect(currencyRef)}
              disabled={currencyRef === "USD" ? fetchingBcvUsd : fetchingBcvEur}
              className="h-11 w-11 min-h-[44px] min-w-[44px] p-0 rounded-full text-primary shrink-0"
              aria-label={`Actualizar tasa del día (${currencyRef})`}
              title={`Consultar tasa oficial ahora (${currencyRef})`}
            >
              {(currencyRef === "USD" ? fetchingBcvUsd : fetchingBcvEur) ? (
                <Spinner className="h-4 w-4 text-primary" />
              ) : (
                <RefreshCw className="h-4 w-4 text-primary" aria-hidden="true" />
              )}
            </Button>
          ) : null}
        </section>

        {stats && stats.length > 0 ? (
          <section
            aria-label="Resumen del día"
            className="lg:col-span-8 flex flex-col justify-between gap-2.5 rounded-2xl border border-border/90 bg-surface p-4 shadow-card"
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-subtle">
              Resumen del día
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {stats.map((s, idx) => {
                const isHighlighted = idx === 0;
                return (
                  <div
                    key={s.label}
                    className={cn(
                      "flex flex-col justify-between gap-1.5 rounded-xl border p-3 transition-all duration-160",
                      isHighlighted
                        ? "bg-primary-soft/60 border-primary-border/80"
                        : "bg-surface-muted/40 border-border/70",
                    )}
                  >
                    <span className="text-xs font-medium text-muted truncate">
                      {s.label}
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <strong
                        className={cn(
                          "font-mono tabular-nums text-lg sm:text-xl font-bold tracking-tight",
                          isHighlighted ? "text-primary" : "text-foreground",
                        )}
                      >
                        {s.amountUsd !== undefined ? formatRef(s.amountUsd) : s.value}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>

      {attentionItems && attentionItems.length > 0 ? (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-subtle flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden />
              Requiere tu atención
            </h2>
            <span className="text-xs font-bold text-warning font-mono tabular-nums bg-warning-soft border border-warning-border px-2.5 py-0.5 rounded-full">
              {attentionItems.length}
            </span>
          </div>
          <div className="grid grid-cols-1 divide-y divide-border/70 rounded-2xl border border-border/90 bg-surface shadow-card overflow-hidden sm:divide-y-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:shadow-none sm:overflow-visible sm:grid-cols-2 sm:gap-2.5">
            {attentionItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-center justify-between gap-3 px-3.5 py-2.5 sm:rounded-2xl sm:border sm:border-border/90 sm:bg-surface sm:p-3.5 sm:shadow-card transition-all duration-160 ease-out hover:bg-surface-muted/40 sm:hover:bg-surface sm:hover:shadow-card sm:hover:border-border-strong active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={cn(
                      "flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold font-mono tabular-nums",
                      item.tone === "danger"
                        ? "bg-danger-soft text-danger"
                        : item.tone === "warning"
                          ? "bg-warning-soft text-warning"
                          : "bg-info-soft text-info",
                    )}
                  >
                    {item.count}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-foreground truncate">
                      {item.titulo}
                    </span>
                    <span className="text-xs text-muted truncate">
                      {item.descripcion}
                    </span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform duration-160 group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Daily Shift Feed (Bandeja de la jornada) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground tracking-tight">
              Bandeja de la jornada
            </h2>
            <p className="text-xs text-muted">
              {totalItems === 0
                ? "Sin actividad registrada hoy todavía"
                : `${totalItems} ${totalItems === 1 ? "movimiento registrado" : "movimientos registrados"} hoy`}
            </p>
          </div>

          <div className="w-full sm:w-auto">
            <CapsuleToggle
              size="sm"
              fullWidth
              ariaLabel="Filtrar bandeja de la jornada"
              value={inboxTab}
              onChange={(val) => setInboxTab(val as "todos" | "pedidos" | "cobros")}
              className="sm:w-auto"
              options={[
                { value: "todos", label: `Todos (${totalItems})` },
                { value: "pedidos", label: `Pedidos (${ordersCount})` },
                { value: "cobros", label: `Cobros (${paymentsCount})` },
              ]}
            />
          </div>
        </div>

        <div>
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : shiftItems.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Sin movimientos registrados hoy todavía"
              description="A medida que se carguen pedidos o cobros durante la jornada, aparecerán aquí para fácil consulta y auditoría."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {shiftItems.map((item) => {
              if (item.tipo === "pedido" && item.order) {
                const order = item.order;
                return (
                  <OrderCard
                    key={item.id}
                    order={order}
                    customerName={item.customer?.nombre || item.titulo}
                    customerPhone={item.customer?.telefono}
                    customerLatitude={item.customer?.latitud}
                    customerLongitude={item.customer?.longitud}
                    collectorName={getProfileName(order.cobrador_asignado_id)}
                    showAmounts={user.role !== "promotor"}
                    menuItems={buildOrderMenuItems({
                      order,
                      user,
                      orderActions,
                      router,
                      formatRef,
                    })}
                    onAprobar={handleAprobar}
                    onEntregar={handleEntregar}
                    onCobrar={orderActions.openPaymentModal}
                  />
                );
              }
              if (item.tipo === "cobro" && item.payment) {
                const payment = item.payment;
                const customerTitle = item.customer?.nombre || item.titulo;
                return (
                  <PaymentCard
                    key={item.id}
                    payment={payment}
                    customerName={customerTitle}
                    getProfileName={getProfileName}
                    canVerify={canVerifyPayments}
                    menuItems={buildPaymentActions(payment, customerTitle)}
                    onToggleVerified={handleToggleVerified}
                    onViewReceipt={(p) => setPaymentForReceipt(p)}
                    context="module"
                  />
                );
              }
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 transition-colors duration-150 hover:border-border-strong hover:bg-surface-hover active:scale-[0.99]"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-sm font-bold text-foreground truncate">
                        {item.titulo}
                      </span>
                      <span className="text-xs text-muted mt-0.5 truncate">
                        {item.subtitulo}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 border-t border-border/40 sm:border-0 pt-2 sm:pt-0">
                    {item.montoPrincipal && (
                      <span className="text-sm font-bold font-mono tabular-nums tracking-tight text-foreground">
                        {item.montoPrincipalUsd !== undefined
                          ? formatRef(item.montoPrincipalUsd)
                          : item.montoPrincipal}
                      </span>
                    )}
                    <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform duration-160 group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
                  </div>
                </Link>
              );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Modals */}
      <ReceiptModal
        isOpen={Boolean(paymentForReceipt)}
        onClose={() => setPaymentForReceipt(null)}
        payment={paymentForReceipt}
        customer={
          paymentForReceipt
            ? shiftItems.find((i) => i.payment?.id === paymentForReceipt.id)?.customer || null
            : null
        }
        collectorName={
          paymentForReceipt
            ? getProfileName(getCollectedById(paymentForReceipt))
            : undefined
        }
      />

      <OrderActionModals
        actions={orderActions}
        getCustomerName={(id) => shiftItems.find((i) => i.customer?.id === id)?.customer?.nombre || "Cliente"}
        collectors={profiles}
        onPaymentSaved={refresh}
        onDeleted={refresh}
      />

      <SheetDrawer
        open={Boolean(paymentToEdit)}
        onClose={() => setPaymentToEdit(null)}
        title="Editar Cobro"
        headerExtra={
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-soft text-warning text-xs font-bold">
            <span>Edición</span>
          </div>
        }
      >
        {paymentToEdit ? (
          <PaymentForm
            orders={allOrders}
            initialPayment={paymentToEdit}
            getCustomerName={(id) => shiftItems.find((i) => i.customer?.id === id)?.customer?.nombre || "Cliente"}
            onSaved={() => {
              setPaymentToEdit(null);
              refresh();
            }}
            onCancel={() => setPaymentToEdit(null)}
          />
        ) : null}
      </SheetDrawer>

      <Modal
        open={Boolean(paymentToDelete)}
        title="Eliminar cobro"
        onClose={() => setPaymentToDelete(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Vas a eliminar el cobro por{" "}
            <span className="font-semibold font-mono tabular-nums">{formatRef(paymentToDelete?.monto_usd ?? 0)}</span>.
            El saldo del pedido se recalculará.
          </p>
          <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setPaymentToDelete(null)}
              disabled={deletingPayment}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => void handleConfirmDeletePayment()}
              disabled={deletingPayment}
            >
              {deletingPayment ? <Spinner className="h-5 w-5" /> : null}
              Sí, eliminar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
