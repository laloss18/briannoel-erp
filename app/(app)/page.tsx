"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { CardAction } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { Spinner } from "@/components/ui/spinner";
import { OrderCard } from "@/components/orders/order-card";
import { buildOrderMenuItems } from "@/components/orders/build-order-menu";
import { PaymentCard } from "@/components/payments/payment-card";
import { ReceiptModal } from "@/components/payments/receipt-modal";
import { OrderActionModals } from "@/components/orders/order-action-modals";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { canCreateOrder, canEditExchangeRate, canVerifyPayment } from "@/lib/domain/permissions";
import { getCollectedById } from "@/lib/domain/payments";
import { useSession } from "@/lib/session/session-provider";
import { useDashboard } from "@/lib/hooks/use-dashboard";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import { useOrderActions } from "@/lib/hooks/use-order-actions";
import { getDataProvider } from "@/lib/data";
import { fetchOfficialBcvRate } from "@/lib/domain/exchange-rate";
import { cn } from "@/lib/utils/cn";
import type { Order, Payment } from "@/types";

function getFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export default function HomePage() {
  const { user } = useSession();
  const router = useRouter();
  const [fetchingBcvUsd, setFetchingBcvUsd] = useState(false);
  const [fetchingBcvEur, setFetchingBcvEur] = useState(false);
  const [paymentForReceipt, setPaymentForReceipt] = useState<Payment | null>(null);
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
      const officialRate = await fetchOfficialBcvRate(currency);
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hola, ${getFirstName(user.name)}`}
        subtitle={`${ROLE_LABELS[user.role]} — Briannoel ERP`}
        action={
          canCreateOrder(user.role) ? (
            <Link
              href="/pedidos/nuevo"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white shadow-2xs transition-all hover:opacity-95 active:scale-95"
            >
              <Plus className="h-4 w-4" aria-hidden />
              <span>Nuevo pedido</span>
            </Link>
          ) : null
        }
      />

      <section
        aria-label="Cotización del día"
        className="flex items-center justify-between gap-2.5 rounded-2xl border border-border/60 bg-surface px-3.5 py-2.5 shadow-2xs text-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-muted font-medium shrink-0">
            Tasa del día:
          </span>
          <strong className="font-extrabold text-foreground font-mono text-xs sm:text-sm tracking-tight whitespace-nowrap">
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
            size="compact"
            onClick={() => refreshBcvDirect(currencyRef)}
            disabled={currencyRef === "USD" ? fetchingBcvUsd : fetchingBcvEur}
            className="rounded-full px-3 text-xs font-semibold text-primary"
            title={`Consultar tasa oficial ahora (${currencyRef})`}
          >
            {(currencyRef === "USD" ? fetchingBcvUsd : fetchingBcvEur) ? (
              <>
                <Spinner className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs">Actualizando...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span className="text-xs font-semibold">Actualizar</span>
              </>
            )}
          </Button>
        ) : null}
      </section>

      {attentionItems && attentionItems.length > 0 ? (
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-warning" aria-hidden />
              Requiere tu atención
            </h2>
            <span className="text-xs font-bold text-warning font-mono bg-warning-soft px-2 py-0.5 rounded-full">
              {attentionItems.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {attentionItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-surface p-3.5 transition-all duration-160 ease-out hover:shadow-card hover:border-border-strong active:scale-[0.985] shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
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

      {/* KPI Stats Grid */}
      {stats && stats.length > 0 ? (
        <section aria-label="Resumen del día" className="flex flex-col gap-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            Resumen del día
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {stats.map((s, idx) => {
              const isHighlighted = idx === 0;
              return (
                <Card
                  key={s.label}
                  className={cn(
                    "flex flex-col justify-between gap-1.5 p-3.5 transition-all duration-160 rounded-2xl border-border/60 shadow-2xs",
                    isHighlighted
                      ? "bg-primary-soft/10 border-primary/40 ring-1 ring-primary/20"
                      : "bg-surface",
                  )}
                >
                  <span className="text-xs font-medium text-muted truncate">
                    {s.label}
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <strong className={cn(
                      "font-mono text-xl sm:text-2xl font-black tracking-tight",
                      isHighlighted ? "text-primary" : "text-foreground",
                    )}>
                      {s.amountUsd !== undefined ? formatRef(s.amountUsd) : s.value}
                    </strong>
                  </div>
                </Card>
              );
            })}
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
            <Segmented
              ariaLabel="Filtrar bandeja de la jornada"
              value={inboxTab}
              onChange={(val) => setInboxTab(val as "todos" | "pedidos" | "cobros")}
              options={[
                { value: "todos", label: `Todos (${totalItems})` },
                { value: "pedidos", label: `Pedidos (${ordersCount})` },
                { value: "cobros", label: `Cobros (${paymentsCount})` },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {loading ? (
            <Card className="flex h-32 items-center justify-center p-4">
              <Spinner />
            </Card>
          ) : shiftItems.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center bg-surface-muted/30">
              <Clock className="h-8 w-8 text-muted/60" aria-hidden />
              <p className="text-sm font-semibold text-foreground">
                Sin movimientos registrados hoy todavía
              </p>
              <p className="text-xs text-muted max-w-sm">
                A medida que se carguen pedidos o cobros durante la jornada, aparecerán aquí para fácil consulta y auditoría.
              </p>
            </Card>
          ) : (
            shiftItems.map((item) => {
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
                const paymentMenuItems: CardAction[] = [
                  {
                    key: "ver_comprobante",
                    label: "Ver comprobante",
                    icon: Receipt,
                    ariaLabel: `Ver comprobante de cobro de ${item.customer?.nombre || item.titulo}`,
                    onSelect: () => setPaymentForReceipt(payment),
                  },
                ];
                if (canVerifyPayments) {
                  paymentMenuItems.push({
                    key: "alternar_verificado",
                    label: payment.verificado ? "Marcar sin verificar" : "Verificar cobro",
                    icon: ShieldCheck,
                    ariaLabel: payment.verificado ? "Marcar sin verificar" : "Verificar cobro",
                    onSelect: () => handleToggleVerified(payment),
                  });
                }
                return (
                  <PaymentCard
                    key={item.id}
                    payment={payment}
                    customerName={item.customer?.nombre || item.titulo}
                    getProfileName={getProfileName}
                    canVerify={canVerifyPayments}
                    menuItems={paymentMenuItems}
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
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface p-3.5 shadow-xs transition-all duration-160 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card active:scale-[0.99]"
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
                      <span className="text-sm font-bold tracking-tight text-foreground">
                        {item.montoPrincipalUsd !== undefined
                          ? formatRef(item.montoPrincipalUsd)
                          : item.montoPrincipal}
                      </span>
                    )}
                    <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform duration-160 group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
                  </div>
                </Link>
              );
            })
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
    </div>
  );
}
