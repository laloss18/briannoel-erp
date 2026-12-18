"use client";

import { memo, useEffect, useState } from "react";
import { FileText, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RouteCustomerItem } from "@/lib/domain/portfolio-pdf";
import { formatDate, formatUsd } from "@/lib/utils/format";

const formatOrderCode = (code: string) => (code.startsWith("#") ? code : `#${code}`);

const PREVIEW_PAGE_SIZE = 25;
const ABOVE_FOLD_COUNT = 4;

export interface RouteSheetPreviewListProps {
  items: RouteCustomerItem[];
  includePaymentHistory: boolean;
  maxPaymentsPerOrder?: number;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  return isDesktop;
}

export const RouteSheetPreviewList = memo(function RouteSheetPreviewList({
  items,
  includePaymentHistory,
  maxPaymentsPerOrder = 3,
}: RouteSheetPreviewListProps) {
  const isDesktop = useIsDesktop();
  const [prevItems, setPrevItems] = useState(items);
  const [visibleCount, setVisibleCount] = useState(PREVIEW_PAGE_SIZE);

  // Reset pagination when the filtered list reference changes (React 19 derived-state pattern)
  if (items !== prevItems) {
    setPrevItems(items);
    setVisibleCount(PREVIEW_PAGE_SIZE);
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center text-muted">
        <FileText className="h-10 w-10 stroke-1 text-muted/60 mb-2" aria-hidden />
        <p className="text-sm font-medium">No hay cobros pendientes para el filtro seleccionado.</p>
      </div>
    );
  }

  const visibleItems = items.slice(0, visibleCount);
  const remaining = items.length - visibleItems.length;

  return (
    <div className="route-preview-container flex flex-col gap-3">
      {!isDesktop ? (
        <div className="flex flex-col gap-2.5">
          {visibleItems.map((client, idx) => {
            const isSingleOrder = client.pedidos.length === 1;
            const deferredClass = idx >= ABOVE_FOLD_COUNT ? "route-preview-item-deferred" : "";
            return (
              <div
                key={client.clienteId}
                className={`route-client-card ${deferredClass} rounded-2xl border border-border/80 bg-surface p-3.5 sm:p-4 text-xs shadow-card break-inside-avoid print:border-black print:text-black print:shadow-none flex flex-col gap-2.5`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-surface print:bg-black print:text-surface mt-0.5 font-mono tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground print:text-black leading-snug">
                        {client.clienteNombre}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-surface-muted/80 border border-border/60 px-2 py-0.5 text-xs font-medium text-muted print:border-black">
                          {client.zonaNombre}
                        </span>
                        <span className="font-mono text-xs text-muted print:text-black">
                          {client.clienteCedula}
                        </span>
                        <a
                          href={`tel:${client.clienteTelefono}`}
                          className="no-print inline-flex items-center gap-1 rounded-full bg-primary-soft/70 px-2 py-0.5 text-xs font-semibold text-primary hover:bg-primary-soft transition-colors font-mono tabular-nums"
                        >
                          <Phone className="h-3 w-3" aria-hidden />
                          {client.clienteTelefono}
                        </a>
                      </div>
                      <p className="mt-1 flex items-start gap-1 text-xs text-muted print:text-black leading-snug">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-muted" aria-hidden />
                        <span>{client.clienteDireccion}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Exigible
                    </span>
                    <span className="block font-mono text-base font-extrabold text-primary tabular-nums">
                      {formatUsd(client.totalDeudaUsd)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 border-t border-border/60 pt-2">
                  {client.pedidos.map((order) => {
                    const shownPayments = includePaymentHistory
                      ? order.cobros.slice(0, maxPaymentsPerOrder)
                      : [];
                    const hiddenPayments = order.cobros.length - shownPayments.length;
                    return (
                      <div key={order.pedidoId} className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-foreground">
                              {formatOrderCode(order.codigoCorto)}
                            </span>
                            {order.esVencido ? (
                              <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger border border-danger-border">
                                Venc +{order.diasMora}d
                              </span>
                            ) : (
                              <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success border border-success-border">
                                Al día
                              </span>
                            )}
                            <span className="text-muted font-mono tabular-nums">
                              Vence {formatDate(order.fechaVencimiento)}
                            </span>
                          </div>
                          {!isSingleOrder ? (
                            <span className="font-mono font-bold text-foreground tabular-nums">
                              {formatUsd(order.saldoPendienteUsd)}
                            </span>
                          ) : null}
                        </div>

                        {includePaymentHistory && order.cobros.length > 0 ? (
                          <div className="mt-1 rounded-lg border-l-2 border-l-primary/40 bg-surface-muted/45 px-2.5 py-1.5">
                            <table className="w-full border-collapse table-fixed text-xs">
                              <thead>
                                <tr className="border-b border-border/60 text-left text-xs font-semibold text-muted">
                                  <th className="w-[24%] pb-1 font-semibold">Fecha</th>
                                  <th className="w-[28%] pb-1 font-semibold">Método</th>
                                  <th className="w-[28%] pb-1 font-semibold">Ref.</th>
                                  <th className="w-[20%] pb-1 text-right font-semibold">Monto</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/40">
                                {shownPayments.map((c) => {
                                  const refParts: string[] = [];
                                  if (c.numeroTransaccion) refParts.push(`#${c.numeroTransaccion}`);
                                  if (c.numeroRecibo) refParts.push(c.numeroRecibo);
                                  const refText = refParts.length > 0 ? refParts.join(" · ") : "—";
                                  return (
                                    <tr key={c.id}>
                                      <td className="py-1 pr-1.5 font-mono tabular-nums text-muted truncate">
                                        {formatDate(c.fechaCobro)}
                                      </td>
                                      <td className="py-1 pr-1.5 font-medium text-foreground truncate">
                                        {c.metodoPagoLabel}
                                      </td>
                                      <td className="py-1 pr-1.5 font-mono tabular-nums text-muted truncate">
                                        {refText}
                                      </td>
                                      <td className="py-1 text-right font-mono font-bold tabular-nums text-success whitespace-nowrap">
                                        {formatUsd(c.montoUsd)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            {hiddenPayments > 0 ? (
                              <p className="mt-1 text-xs text-muted">
                                +{hiddenPayments}{" "}
                                {hiddenPayments === 1 ? "abono anterior" : "abonos anteriores"}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-surface shadow-card">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-muted/70 text-left text-xs font-bold uppercase tracking-wider text-muted">
                <th className="px-3 py-2 w-[34%]"># / Cliente y Dirección</th>
                <th className="px-3 py-2 w-[26%]">Pedido</th>
                <th className="px-3 py-2 w-[15%] text-right">Exigible</th>
                <th className="px-3 py-2 w-[25%]">Cobro en campo</th>
              </tr>
            </thead>
            {visibleItems.map((client, idx) => {
              const totalPaid = client.pedidos.reduce((sum, p) => sum + p.montoPagadoUsd, 0);
              const hasMultipleOrders = client.pedidos.length > 1;
              const deferredClass = idx >= ABOVE_FOLD_COUNT ? "route-preview-item-deferred" : "";
              const rowBg = idx % 2 === 1 ? "bg-surface-muted/25" : "bg-surface";

              const paymentRows: {
                orderCode: string;
                payment: RouteCustomerItem["pedidos"][number]["cobros"][number];
              }[] = [];
              let omittedCount = 0;

              if (includePaymentHistory) {
                for (const order of client.pedidos) {
                  if (order.cobros.length === 0) continue;
                  const shown = order.cobros.slice(0, maxPaymentsPerOrder);
                  omittedCount += order.cobros.length - shown.length;
                  for (const payment of shown) {
                    paymentRows.push({ orderCode: order.codigoCorto, payment });
                  }
                }
              }

              return (
                <tbody
                  key={client.clienteId}
                  className={`${deferredClass} border-b border-border/60 last:border-b-0 break-inside-avoid`}
                >
                  <tr className={`${rowBg} align-top`}>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-surface font-mono tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-foreground">{client.clienteNombre}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted font-medium">
                        {client.zonaNombre} · {client.clienteTelefono}
                      </p>
                      <p className="text-xs text-muted/90 leading-snug">
                        {client.clienteDireccion}
                      </p>
                    </td>

                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-1">
                        {client.pedidos.map((order) => (
                          <div key={order.pedidoId} className="flex flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="font-mono font-bold text-foreground">
                                {formatOrderCode(order.codigoCorto)}
                              </span>
                              {order.esVencido ? (
                                <span className="rounded-full bg-danger-soft px-1.5 py-0.5 text-xs font-semibold text-danger border border-danger-border">
                                  Venc +{order.diasMora}d
                                </span>
                              ) : (
                                <span className="rounded-full bg-success-soft px-1.5 py-0.5 text-xs font-semibold text-success border border-success-border">
                                  Al día
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-muted font-mono tabular-nums">
                              Vence {formatDate(order.fechaVencimiento)}
                              {hasMultipleOrders ? ` · ${formatUsd(order.saldoPendienteUsd)}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="font-mono font-extrabold text-sm text-foreground tabular-nums">
                        {formatUsd(client.totalDeudaUsd)}
                      </div>
                      {totalPaid > 0 ? (
                        <div className="font-mono text-xs font-semibold text-success tabular-nums">
                          Abon: {formatUsd(totalPaid)}
                        </div>
                      ) : null}
                    </td>

                    <td className="px-3 py-2 border-l border-dashed border-border/80">
                      <div className="flex justify-between gap-2 text-xs text-muted mb-1">
                        <span>Monto: ________</span>
                        <span>Ref: ________</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>[ ] $</span>
                        <span>[ ] Bs</span>
                        <span>[ ] PM</span>
                        <span>[ ] Trf</span>
                        <span className="text-border-strong">|</span>
                        <span>[ ] Aus</span>
                        <span>[ ] Reag</span>
                      </div>
                    </td>
                  </tr>

                  {paymentRows.length > 0 ? (
                    <tr className={rowBg}>
                      <td colSpan={4} className="px-3 pb-2.5 pt-0 pl-9">
                        <div className="rounded-lg border-l-2 border-l-primary/40 bg-surface-muted/45 px-2.5 py-1.5">
                          <table className="w-full border-collapse table-fixed text-xs">
                            <thead>
                              <tr className="border-b border-border/60 text-left text-xs font-semibold text-muted">
                                {hasMultipleOrders ? (
                                  <th className="w-[12%] pb-1 font-semibold">Pedido</th>
                                ) : null}
                                <th
                                  className={`${hasMultipleOrders ? "w-[14%]" : "w-[15%]"} pb-1 font-semibold`}
                                >
                                  Fecha
                                </th>
                                <th
                                  className={`${hasMultipleOrders ? "w-[24%]" : "w-[28%]"} pb-1 font-semibold`}
                                >
                                  Método
                                </th>
                                <th
                                  className={`${hasMultipleOrders ? "w-[34%]" : "w-[39%]"} pb-1 font-semibold`}
                                >
                                  Referencia / Recibo
                                </th>
                                <th
                                  className={`${hasMultipleOrders ? "w-[16%]" : "w-[18%]"} pb-1 text-right font-semibold`}
                                >
                                  Monto
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                              {paymentRows.map(({ orderCode, payment }) => {
                                const refParts: string[] = [];
                                if (payment.numeroTransaccion) {
                                  refParts.push(`#${payment.numeroTransaccion}`);
                                }
                                if (payment.numeroRecibo) refParts.push(payment.numeroRecibo);
                                const refText = refParts.length > 0 ? refParts.join(" · ") : "—";
                                return (
                                  <tr key={payment.id}>
                                    {hasMultipleOrders ? (
                                      <td className="py-1 pr-2 font-mono font-bold text-foreground truncate">
                                        {formatOrderCode(orderCode)}
                                      </td>
                                    ) : null}
                                    <td className="py-1 pr-2 font-mono tabular-nums text-muted truncate">
                                      {formatDate(payment.fechaCobro)}
                                    </td>
                                    <td className="py-1 pr-2 font-medium text-foreground truncate">
                                      {payment.metodoPagoLabel}
                                    </td>
                                    <td className="py-1 pr-2 font-mono tabular-nums text-muted truncate">
                                      {refText}
                                    </td>
                                    <td className="py-1 text-right font-mono font-bold tabular-nums text-success whitespace-nowrap">
                                      {formatUsd(payment.montoUsd)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          {omittedCount > 0 ? (
                            <p className="mt-1 text-xs text-muted">
                              +{omittedCount}{" "}
                              {omittedCount === 1 ? "abono anterior" : "abonos anteriores"}
                            </p>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              );
            })}
          </table>
        </div>
      )}

      {remaining > 0 ? (
        <div className="no-print flex flex-col sm:flex-row items-center justify-between gap-2 rounded-xl border border-border/80 bg-surface px-3.5 py-2.5 text-xs text-muted">
          <span>
            Mostrando <strong className="text-foreground">{visibleItems.length}</strong> de{" "}
            <strong className="text-foreground">{items.length}</strong> clientes en vista previa
            (la exportación incluye los {items.length} clientes filtrados).
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setVisibleCount((prev) => prev + PREVIEW_PAGE_SIZE)}
          >
            Mostrar {Math.min(PREVIEW_PAGE_SIZE, remaining)} más ({remaining} restantes)
          </Button>
        </div>
      ) : null}
    </div>
  );
});
