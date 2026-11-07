"use client";

import { useMemo, useState } from "react";
import { ExternalLink, FileText, Phone, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/input";
import {
  buildPortfolioPdfData,
  generateRouteSheetHtml,
} from "@/lib/domain/portfolio-pdf";
import { formatUsd, formatVes, formatDate } from "@/lib/utils/format";
import type { Customer, Order, Payment, Profile, Zone } from "@/types";

export interface PortfolioPdfModalProps {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  customers: Customer[];
  zones: Zone[];
  payments?: Payment[];
  profiles: Profile[];
  currentExchangeRate: number;
  defaultCollectorId?: string | null;
}

export function PortfolioPdfModal({
  open,
  onClose,
  orders,
  customers,
  zones,
  payments = [],
  profiles,
  currentExchangeRate,
  defaultCollectorId = null,
}: PortfolioPdfModalProps) {
  const [selectedCollector, setSelectedCollector] = useState<string>(defaultCollectorId ?? "");
  const [selectedZone, setSelectedZone] = useState<string>("");
  const [onlyOverdue, setOnlyOverdue] = useState<boolean>(false);

  // Collectors list
  const collectors = useMemo(() => {
    return profiles.filter((p) => p.role === "cobrador" || p.role === "supervisor");
  }, [profiles]);

  // Build report data
  const pdfData = useMemo(() => {
    return buildPortfolioPdfData({
      orders,
      customers,
      zones,
      payments,
      profiles,
      exchangeRate: currentExchangeRate,
      collectorId: selectedCollector || null,
      zoneId: selectedZone || null,
      onlyOverdue,
    });
  }, [orders, customers, zones, payments, profiles, currentExchangeRate, selectedCollector, selectedZone, onlyOverdue]);

  const handlePrint = () => {
    if (typeof window === "undefined") return;

    try {
      const html = generateRouteSheetHtml(pdfData);
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();

        if (iframe.contentWindow && typeof iframe.contentWindow.print === "function") {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch {
            window.print();
          }
        } else {
          window.print();
        }

        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      } else {
        window.print();
      }
    } catch {
      window.print();
    }
  };

  const handleOpenCleanTab = () => {
    if (typeof window === "undefined") return;
    const html = generateRouteSheetHtml(pdfData);
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      titulo="Hoja de Ruta — Cartera de Cobro"
      className="max-w-4xl max-h-[92dvh]"
    >
      <div className="flex flex-col gap-4">
        {/* Filter bar - hidden during print */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border/80 bg-surface-muted/60 p-3">
          <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[240px]">
            {collectors.length > 0 ? (
              <div className="w-full sm:w-auto flex-1 min-w-[140px]">
                <Select
                  value={selectedCollector}
                  onChange={(e) => setSelectedCollector(e.target.value)}
                  className="h-9 text-xs"
                  aria-label="Filtrar por cobrador"
                >
                  <option value="">Todos los cobradores</option>
                  {collectors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.role})
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <div className="w-full sm:w-auto flex-1 min-w-[140px]">
              <Select
                value={selectedZone}
                onChange={(e) => setSelectedZone(e.target.value)}
                className="h-9 text-xs"
                aria-label="Filtrar por zona"
              >
                <option value="">Todas las zonas</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.nombre}
                  </option>
                ))}
              </Select>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-foreground select-none">
              <input
                type="checkbox"
                checked={onlyOverdue}
                onChange={(e) => setOnlyOverdue(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              Solo vencidos
            </label>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleOpenCleanTab}
              className="gap-1.5 text-xs font-semibold"
              title="Abrir en pestaña independiente para guardar o exportar en PDF nativo"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Vista PDF
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePrint}
              className="gap-1.5 font-semibold shadow-sm"
            >
              <Printer className="h-4 w-4" aria-hidden />
              Imprimir / Guardar PDF
            </Button>
          </div>
        </div>

        {/* Printable Route Sheet Document */}
        <div
          id="printable-route-sheet"
          className="printable-sheet flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-6 text-foreground print:border-none print:p-0"
        >
          {/* Document Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-primary">
                  Briannoel C.A.
                </span>
                <span className="text-xs text-muted">Venta y Distribución en Ruta</span>
              </div>
              <h1 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Hoja de Ruta — Cartera de Cobro
              </h1>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <span>
                  <strong>Fecha de emisión:</strong> {new Date().toLocaleDateString("es-VE")}
                </span>
                {pdfData.summary.cobradorNombre ? (
                  <span>
                    <strong>Cobrador:</strong> {pdfData.summary.cobradorNombre}
                  </span>
                ) : null}
                {pdfData.summary.zonaNombre ? (
                  <span>
                    <strong>Zona:</strong> {pdfData.summary.zonaNombre}
                  </span>
                ) : null}
                <span>
                  <strong>Tasa referencial:</strong> {formatVes(pdfData.summary.tasaBcv)}/USD
                </span>
              </div>
            </div>

            {/* Quick KPI summary box */}
            <div className="flex flex-wrap gap-2 text-right">
              <div className="rounded-lg bg-surface-muted px-3 py-1.5 text-center">
                <span className="block text-[10px] uppercase font-semibold text-muted">Clientes</span>
                <span className="text-base font-bold text-foreground">{pdfData.summary.totalClientes}</span>
              </div>
              <div className="rounded-lg bg-surface-muted px-3 py-1.5 text-center">
                <span className="block text-[10px] uppercase font-semibold text-muted">Pedidos</span>
                <span className="text-base font-bold text-foreground">{pdfData.summary.totalPedidos}</span>
              </div>
              <div className="rounded-lg bg-primary/10 px-3 py-1.5 text-center border border-primary/20">
                <span className="block text-[10px] uppercase font-semibold text-primary">Total Exigible</span>
                <span className="text-base font-bold text-primary">{formatUsd(pdfData.summary.deudaTotalUsd)}</span>
                <span className="block text-[10px] text-muted">≈ {formatVes(pdfData.summary.deudaTotalVes)}</span>
              </div>
            </div>
          </div>

          {/* Empty state if no customers */}
          {pdfData.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted">
              <FileText className="h-10 w-10 stroke-1 text-muted/60 mb-2" aria-hidden />
              <p className="text-sm font-medium">No hay cobros pendientes para el filtro seleccionado.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {pdfData.items.map((client, idx) => (
                <div
                  key={client.clienteId}
                  className="route-client-card rounded-xl border border-border/80 bg-surface p-4 text-xs shadow-soft transition-shadow hover:shadow-card break-inside-avoid print:border-black print:text-black print:shadow-none"
                >
                  {/* Client title and contact info */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-2.5">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-foreground text-xs font-bold text-surface print:bg-black print:text-white">
                          {idx + 1}
                        </span>
                        <h2 className="text-base font-bold tracking-tight text-foreground print:text-black">
                          {client.clienteNombre}
                        </h2>
                        <span className="rounded-md border border-border/80 bg-surface-muted/60 px-2 py-0.5 text-[11px] font-semibold text-muted print:border-black">
                          {client.clienteCedula}
                        </span>
                        <a
                          href={`tel:${client.clienteTelefono}`}
                          className="no-print inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors"
                        >
                          <Phone className="h-3 w-3" aria-hidden />
                          {client.clienteTelefono}
                        </a>
                        <span className="print:inline hidden font-mono text-xs">
                          Tel: {client.clienteTelefono}
                        </span>
                      </div>
                      <p className="text-xs text-muted print:text-black">
                        <strong>Dirección:</strong> {client.clienteDireccion} — <span className="italic font-medium text-foreground print:text-black">Zona: {client.zonaNombre}</span>
                      </p>
                    </div>

                    <div className="rounded-lg border border-border/90 bg-surface-muted/30 px-3 py-1.5 text-right print:border-black print:bg-white">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted print:text-black">
                        Saldo Total Exigible
                      </span>
                      <strong className="text-base font-extrabold text-foreground print:text-black">
                        {formatUsd(client.totalDeudaUsd)}
                      </strong>
                      <span className="block text-[10px] font-medium text-muted print:text-black">
                        ≈ {formatVes(client.totalDeudaVes)}
                      </span>
                    </div>
                  </div>

                  {/* Orders Voucher Strips and Inline Payments */}
                  <div className="mt-3 flex flex-col gap-2">
                    {client.pedidos.map((order) => (
                      <div
                        key={order.pedidoId}
                        className="flex flex-col gap-1.5 rounded-lg border border-border/70 bg-surface-muted/40 p-2.5 print:border print:bg-white"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-foreground">
                              Pedido #{order.codigoCorto}
                            </span>
                            <span className="text-muted">
                              Entrega: {order.fechaEntrega ? formatDate(order.fechaEntrega) : "—"} &bull; Vence: <strong>{formatDate(order.fechaVencimiento)}</strong>
                            </span>
                            {order.esVencido ? (
                              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-bold text-danger border border-danger/30 print:border-black print:text-black">
                                ⚠️ Vencido (+{order.diasMora}d)
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-500/30 print:border-black print:text-black">
                                ✓ Al día
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                            <span>Facturado: <strong className="text-foreground">{formatUsd(order.montoTotalUsd)}</strong></span>
                            <span>&bull;</span>
                            <span>Abonado: <strong className="text-foreground">{formatUsd(order.montoPagadoUsd)}</strong></span>
                            <span>&bull;</span>
                            <span>Resta: <strong className="text-danger font-bold text-xs">{formatUsd(order.saldoPendienteUsd)}</strong></span>
                          </div>
                        </div>

                        {/* Associated Payments Inline Capsules */}
                        {order.cobros.length > 0 ? (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-border/40 pt-1.5 text-[10px] text-muted print:border-black print:text-black">
                            <span className="font-bold text-foreground print:text-black">
                              Abonos previos ({order.cobros.length}):
                            </span>
                            {order.cobros.map((c) => (
                              <span
                                key={c.id}
                                className="inline-flex items-center gap-1 rounded border border-border/60 bg-surface px-1.5 py-0.5 print:border-black"
                              >
                                &bull; <strong>{formatDate(c.fechaCobro)}:</strong> {formatUsd(c.montoUsd)}
                                ({c.metodoPagoLabel}{c.numeroTransaccion ? ` #${c.numeroTransaccion}` : ""})
                                <span className={c.verificado ? "font-bold text-emerald-600 print:text-black" : "font-bold text-amber-600 print:text-black"}>
                                  {c.verificado ? "✓" : "Pend"}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {/* Physical Route Operational Slip (Talon de Cobranza) */}
                  <div className="mt-3 rounded-lg border border-dashed border-border/90 bg-surface p-2.5 text-[11px] print:border-black print:bg-white">
                    <div className="flex flex-wrap items-center gap-2 border-b border-dashed border-border/60 pb-2 mb-2 text-[10px]">
                      <span className="font-bold uppercase tracking-wider text-foreground print:text-black">
                        Resultado de visita:
                      </span>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                        Cobro Total
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                        Abono Parcial
                      </label>
                      <span className="text-border-strong font-bold">|</span>
                      <span className="text-muted font-medium">No cobrado:</span>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                        Ausente
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                        Sin fondos
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <span className="h-3 w-3 rounded-sm border border-foreground/60 print:border-black inline-block" />
                        Reagendado
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-b border-dashed border-border/60 pb-2 mb-2">
                      <div>
                        <strong>Recibido:</strong> $ _________ &nbsp;/&nbsp; Bs _________
                      </div>
                      <div>
                        <strong>Método:</strong> [ ] Efec $ &nbsp; [ ] Efec Bs &nbsp; [ ] Pago Móvil &nbsp; [ ] Zelle/Transf
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] text-muted print:text-black">
                      <div>
                        <strong>Ref / Comprobante:</strong> _____________________
                      </div>
                      <div className="sm:text-right">
                        <strong>Firma / Sello del comercio:</strong> ___________________________
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Document Footer */}
          <div className="mt-4 pt-3 border-t border-border flex justify-between items-center text-[10px] text-muted print:text-black">
            <span>Briannoel ERP — Hoja de Cartera y Ruta para Cobranza de Campo</span>
            <span>Generado: {new Date().toLocaleTimeString("es-VE")}</span>
          </div>
        </div>

        {/* Modal footer buttons */}
        <div className="no-print flex justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleOpenCleanTab}
            className="gap-1.5 font-semibold"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            Vista PDF
          </Button>
          <Button type="button" variant="primary" onClick={handlePrint} className="gap-1.5 font-semibold">
            <Printer className="h-4 w-4" aria-hidden />
            Imprimir / Guardar PDF
          </Button>
        </div>
      </div>
    </Modal>
  );
}
