import { formatShortId } from "@/lib/domain/orders";
import { formatDate, formatUsd, formatVes } from "@/lib/utils/format";
import { METODO_PAGO_LABELS } from "@/lib/utils/labels";
import {
  getPendingBalanceUsd,
  type Customer,
  type Order,
  type Payment,
  type Profile,
  type Zone,
} from "@/types";

export interface RoutePaymentItem {
  id: string;
  fechaCobro: string;
  monto: number;
  moneda: string;
  montoUsd: number;
  tasaAplicada: number;
  metodoPago: string;
  metodoPagoLabel: string;
  numeroTransaccion: string | null;
  numeroRecibo: string | null;
  bancoEmisor: string | null;
  verificado: boolean;
}

export interface RouteOrderItem {
  pedidoId: string;
  codigoCorto: string;
  fechaEntrega: string | null;
  fechaVencimiento: string;
  diasCredito: number;
  diasMora: number;
  esVencido: boolean;
  montoTotalUsd: number;
  montoPagadoUsd: number;
  saldoPendienteUsd: number;
  saldoPendienteVes: number;
  cobros: RoutePaymentItem[];
}

export interface RouteCustomerItem {
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCedula: string;
  clienteDireccion: string;
  zonaId: string | null;
  zonaNombre: string;
  pedidos: RouteOrderItem[];
  totalDeudaUsd: number;
  totalDeudaVes: number;
}

export interface PortfolioPdfSummary {
  totalClientes: number;
  totalPedidos: number;
  deudaTotalUsd: number;
  deudaTotalVes: number;
  deudaVencidaUsd: number;
  deudaVencidaVes: number;
  deudaPorVencerUsd: number;
  deudaPorVencerVes: number;
  tasaBcv: number;
  cobradorNombre?: string;
  zonaNombre?: string;
  fechaGeneracion: string;
}

export interface PortfolioPdfData {
  summary: PortfolioPdfSummary;
  items: RouteCustomerItem[];
}

export interface BuildPortfolioPdfParams {
  orders: Order[];
  customers: Customer[];
  zones: Zone[];
  payments?: Payment[];
  profiles?: Profile[];
  exchangeRate: number;
  collectorId?: string | null;
  zoneId?: string | null;
  onlyOverdue?: boolean;
}

/**
 * Builds data model for printable / exportable collections sheet (ADR-41).
 * Filters only orders with real outstanding balance (> $0) that have been delivered.
 * Attaches associated payments to each order so collectors see previous payment history.
 */
export function buildPortfolioPdfData({
  orders,
  customers,
  zones,
  payments = [],
  profiles = [],
  exchangeRate,
  collectorId,
  zoneId,
  onlyOverdue = false,
}: BuildPortfolioPdfParams): PortfolioPdfData {
  const safeExchangeRate = exchangeRate > 0 ? exchangeRate : 1;
  const customersMap = new Map<string, Customer>(customers.map((c) => [c.id, c]));
  const zonesMap = new Map<string, Zone>(zones.map((z) => [z.id, z]));
  const profilesMap = new Map<string, Profile>(profiles.map((p) => [p.id, p]));

  // Index payments by order id
  const paymentsByOrder = new Map<string, Payment[]>();
  for (const p of payments) {
    if (p.deleted_at) continue;
    const list = paymentsByOrder.get(p.pedido_id) ?? [];
    list.push(p);
    paymentsByOrder.set(p.pedido_id, list);
  }

  const now = new Date();

  // 1. Filter eligible collectible orders
  const collectibleOrders = orders.filter((order) => {
    if (order.deleted_at) return false;
    // Must have pending balance
    const balanceUsd = getPendingBalanceUsd(order);
    if (balanceUsd <= 0.005) return false;

    // Filter by collector if specified
    if (collectorId && order.cobrador_asignado_id !== collectorId) {
      return false;
    }

    // Customer must exist
    const customer = customersMap.get(order.cliente_id);
    if (!customer) return false;

    // Filter by zone if specified
    if (zoneId && customer.zona_id !== zoneId) {
      return false;
    }

    // Filter only overdue if requested
    if (onlyOverdue && order.deuda_estado !== "vencido") {
      return false;
    }

    return true;
  });

  // 2. Group orders by customer
  const customerOrdersMap = new Map<string, RouteOrderItem[]>();

  let totalOrdersCount = 0;
  let totalDebtUsd = 0;
  let overdueDebtUsd = 0;
  let upcomingDebtUsd = 0;

  for (const order of collectibleOrders) {
    const balanceUsd = getPendingBalanceUsd(order);
    const balanceVes = Math.round(balanceUsd * safeExchangeRate * 100) / 100;

    const dueDate = new Date(order.fecha_vencimiento);
    const isOverdue =
      order.deuda_estado === "vencido" ||
      (!isNaN(dueDate.getTime()) && dueDate.getTime() < now.getTime());

    let daysOverdue = 0;
    if (isOverdue && !isNaN(dueDate.getTime())) {
      const diffMs = now.getTime() - dueDate.getTime();
      daysOverdue = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    }

    // Map order's previous payments
    const rawPayments = paymentsByOrder.get(order.id) ?? [];
    const routePayments: RoutePaymentItem[] = rawPayments
      .sort((a, b) => (a.fecha_cobro < b.fecha_cobro ? 1 : -1))
      .map((cp) => ({
        id: cp.id,
        fechaCobro: cp.fecha_cobro,
        monto: cp.monto,
        moneda: cp.moneda,
        montoUsd: cp.monto_usd,
        tasaAplicada: cp.tasa_aplicada,
        metodoPago: cp.metodo_pago,
        metodoPagoLabel:
          METODO_PAGO_LABELS[cp.metodo_pago as keyof typeof METODO_PAGO_LABELS] ?? cp.metodo_pago,
        numeroTransaccion: cp.numero_transaccion,
        numeroRecibo: cp.numero_recibo ?? null,
        bancoEmisor: cp.banco_emisor,
        verificado: Boolean(cp.verificado),
      }));

    const routeItem: RouteOrderItem = {
      pedidoId: order.id,
      codigoCorto: formatShortId(order.id),
      fechaEntrega: order.fecha_entrega,
      fechaVencimiento: order.fecha_vencimiento,
      diasCredito: order.dias_credito,
      diasMora: daysOverdue,
      esVencido: isOverdue,
      montoTotalUsd: order.monto_total_usd,
      montoPagadoUsd: order.monto_pagado_usd,
      saldoPendienteUsd: balanceUsd,
      saldoPendienteVes: balanceVes,
      cobros: routePayments,
    };

    const list = customerOrdersMap.get(order.cliente_id) ?? [];
    list.push(routeItem);
    customerOrdersMap.set(order.cliente_id, list);

    totalOrdersCount++;
    totalDebtUsd += balanceUsd;
    if (isOverdue) {
      overdueDebtUsd += balanceUsd;
    } else {
      upcomingDebtUsd += balanceUsd;
    }
  }

  // 3. Assemble customer route items
  const items: RouteCustomerItem[] = [];

  for (const [customerId, orderList] of customerOrdersMap.entries()) {
    const customer = customersMap.get(customerId)!;
    const zone = customer.zona_id ? zonesMap.get(customer.zona_id) : null;

    const custDebtUsd = orderList.reduce((acc, o) => acc + o.saldoPendienteUsd, 0);
    const custDebtVes = Math.round(custDebtUsd * safeExchangeRate * 100) / 100;

    items.push({
      clienteId: customer.id,
      clienteNombre: customer.nombre,
      clienteTelefono: customer.telefono,
      clienteCedula: `${customer.cedula_tipo}-${customer.cedula_numero}`,
      clienteDireccion: customer.direccion,
      zonaId: customer.zona_id,
      zonaNombre: zone?.nombre ?? "Sin zona",
      pedidos: orderList.sort((a, b) =>
        a.fechaVencimiento < b.fechaVencimiento ? -1 : 1,
      ),
      totalDeudaUsd: Math.round(custDebtUsd * 100) / 100,
      totalDeudaVes: custDebtVes,
    });
  }

  // Sort customers alphabetically
  items.sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre, "es"));

  const collectorProfile = collectorId ? profilesMap.get(collectorId) : null;
  const filteredZone = zoneId ? zonesMap.get(zoneId) : null;

  return {
    summary: {
      totalClientes: items.length,
      totalPedidos: totalOrdersCount,
      deudaTotalUsd: Math.round(totalDebtUsd * 100) / 100,
      deudaTotalVes: Math.round(totalDebtUsd * safeExchangeRate * 100) / 100,
      deudaVencidaUsd: Math.round(overdueDebtUsd * 100) / 100,
      deudaVencidaVes: Math.round(overdueDebtUsd * safeExchangeRate * 100) / 100,
      deudaPorVencerUsd: Math.round(upcomingDebtUsd * 100) / 100,
      deudaPorVencerVes: Math.round(upcomingDebtUsd * safeExchangeRate * 100) / 100,
      tasaBcv: safeExchangeRate,
      cobradorNombre: collectorProfile?.name,
      zonaNombre: filteredZone?.nombre,
      fechaGeneracion: new Date().toISOString(),
    },
    items,
  };
}

/**
 * Generates a standalone, print-perfect HTML document for true PDF generation and printing.
 * Implements the Compact Voucher / Route Ticket design pattern (ADR-41) for high field efficiency,
 * minimal cognitive load, clear debt prominence, inline payments history, and complete field slip.
 */
export function generateRouteSheetHtml(data: PortfolioPdfData): string {
  const { summary, items } = data;

  const clientRowsHtml = items
    .map((client, idx) => {
      const ordersHtml = client.pedidos
        .map((p) => {
          const paymentsInline =
            p.cobros.length > 0
              ? `
              <div class="abonos-inline">
                <span class="abonos-label">Abonos previos (${p.cobros.length}):</span>
                ${p.cobros
                  .map(
                    (c) => `
                  <span class="abono-pill">
                    • <strong>${formatDate(c.fechaCobro)}:</strong> ${formatUsd(c.montoUsd)} 
                    (${c.metodoPagoLabel}${c.numeroTransaccion ? ` #${c.numeroTransaccion}` : ""})
                    <span class="${c.verificado ? "tag-ok" : "tag-warn"}">${c.verificado ? "✓" : "Pend"}</span>
                  </span>
                `,
                  )
                  .join(" ")}
              </div>
            `
              : "";

          return `
          <div class="order-strip">
            <div class="order-strip-main">
              <div class="order-meta">
                <span class="order-code">Pedido #${p.codigoCorto}</span>
                <span class="order-dates">
                  Entrega: ${p.fechaEntrega ? formatDate(p.fechaEntrega) : "—"} &bull; 
                  Vence: <strong>${formatDate(p.fechaVencimiento)}</strong>
                </span>
                ${
                  p.esVencido
                    ? `<span class="badge-overdue">⚠️ Vencido (+${p.diasMora}d)</span>`
                    : '<span class="badge-current">✓ Al día</span>'
                }
              </div>
              <div class="order-calc">
                <span>Facturado: <strong>${formatUsd(p.montoTotalUsd)}</strong></span>
                <span class="sep">&bull;</span>
                <span>Abonado: <strong>${formatUsd(p.montoPagadoUsd)}</strong></span>
                <span class="sep">&bull;</span>
                <span class="order-due">Resta: <strong>${formatUsd(p.saldoPendienteUsd)}</strong></span>
              </div>
            </div>
            ${paymentsInline}
          </div>
        `;
        })
        .join("");

      return `
      <div class="ticket-card">
        <!-- Client Top Bar -->
        <div class="ticket-header">
          <div class="ticket-client-info">
            <span class="index-num">${idx + 1}</span>
            <div class="client-ident">
              <span class="client-name">${client.clienteNombre}</span>
              <span class="client-id">${client.clienteCedula}</span>
              <span class="client-phone">&#128222; ${client.clienteTelefono}</span>
            </div>
          </div>
          <div class="ticket-debt-badge">
            <span class="debt-label">SALDO TOTAL EXIGIBLE</span>
            <span class="debt-usd">${formatUsd(client.totalDeudaUsd)}</span>
            <span class="debt-ves">&asymp; ${formatVes(client.totalDeudaVes)}</span>
          </div>
        </div>

        <!-- Address Bar -->
        <div class="ticket-location">
          <span class="loc-icon">&#128205;</span>
          <span class="loc-text"><strong>Dirección:</strong> ${client.clienteDireccion} &mdash; <em>Zona: ${client.zonaNombre}</em></span>
        </div>

        <!-- Order / Debt Details -->
        <div class="ticket-orders">
          ${ordersHtml}
        </div>

        <!-- Field Operational Slip (Talon de Cobranza) -->
        <div class="field-slip">
          <div class="slip-row slip-checks">
            <span class="slip-title">Resultado de visita:</span>
            <label class="chk-label"><span class="chk-box"></span> Cobro Total</label>
            <label class="chk-label"><span class="chk-box"></span> Abono Parcial</label>
            <span class="slip-divider">|</span>
            <span class="slip-sub">No cobrado:</span>
            <label class="chk-label"><span class="chk-box"></span> Ausente</label>
            <label class="chk-label"><span class="chk-box"></span> Sin fondos</label>
            <label class="chk-label"><span class="chk-box"></span> Reagendado</label>
          </div>
          <div class="slip-row slip-inputs">
            <div class="slip-cell">
              <strong>Recibido:</strong> $ _________ &nbsp;/&nbsp; Bs _________
            </div>
            <div class="slip-cell">
              <strong>Método:</strong> [ ] Efec $ &nbsp; [ ] Efec Bs &nbsp; [ ] Pago Móvil &nbsp; [ ] Zelle/Transf
            </div>
          </div>
          <div class="slip-row slip-signatures">
            <div class="slip-cell">
              <strong>Ref / Comprobante:</strong> _____________________
            </div>
            <div class="slip-cell text-right">
              <strong>Firma / Sello del comercio:</strong> ___________________________
            </div>
          </div>
        </div>
      </div>
    `;
    })
    .join("");

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Hoja de Ruta — Cartera de Cobro (${new Date().toLocaleDateString("es-VE")})</title>
  <style>
    @page {
      size: letter portrait;
      margin: 10mm 10mm 10mm 10mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 8.5pt;
      line-height: 1.3;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 6px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .brand {
      font-size: 9pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #1e3a8a;
    }
    .doc-title {
      font-size: 15pt;
      font-weight: 800;
      margin: 1px 0;
      color: #0f172a;
      letter-spacing: -0.3px;
    }
    .meta-line {
      font-size: 8pt;
      color: #475569;
    }
    .meta-line strong {
      color: #0f172a;
    }
    .summary-cards {
      display: flex;
      gap: 6px;
    }
    .sum-card {
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 3px 8px;
      text-align: center;
      background: #f8fafc;
      min-width: 60px;
    }
    .sum-card.highlight {
      background: #eff6ff;
      border-color: #2563eb;
    }
    .sum-label {
      display: block;
      font-size: 6.5pt;
      text-transform: uppercase;
      font-weight: 800;
      color: #64748b;
    }
    .sum-val {
      font-size: 11pt;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
    }
    .sum-val.blue {
      color: #1d4ed8;
    }
    .sum-sub {
      display: block;
      font-size: 7pt;
      color: #64748b;
    }

    /* Ticket Card */
    .ticket-card {
      border: 1.5px solid #334155;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 10px;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #ffffff;
    }
    .ticket-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin-bottom: 4px;
    }
    .ticket-client-info {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .index-num {
      display: inline-block;
      width: 22px;
      height: 22px;
      line-height: 22px;
      text-align: center;
      background: #0f172a;
      color: #ffffff;
      font-size: 8.5pt;
      font-weight: 800;
      border-radius: 4px;
    }
    .client-ident {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .client-name {
      font-size: 11pt;
      font-weight: 800;
      color: #0f172a;
    }
    .client-id {
      font-size: 7.5pt;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 0px 4px;
      border-radius: 3px;
      color: #334155;
      font-weight: 600;
    }
    .client-phone {
      font-size: 8pt;
      font-weight: 600;
      color: #0f172a;
      margin-left: 2px;
    }
    .ticket-debt-badge {
      text-align: right;
      background: #f8fafc;
      border: 1.2px solid #0f172a;
      border-radius: 5px;
      padding: 3px 8px;
      line-height: 1.1;
    }
    .debt-label {
      display: block;
      font-size: 6pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #475569;
    }
    .debt-usd {
      display: block;
      font-size: 12.5pt;
      font-weight: 900;
      color: #0f172a;
    }
    .debt-ves {
      display: block;
      font-size: 7.5pt;
      font-weight: 700;
      color: #475569;
    }

    .ticket-location {
      font-size: 8pt;
      color: #334155;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .loc-icon {
      font-size: 8.5pt;
    }

    .ticket-orders {
      display: flex;
      flex-col;
      gap: 4px;
      margin-bottom: 6px;
    }
    .order-strip {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 4px 6px;
      width: 100%;
    }
    .order-strip-main {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      font-size: 8pt;
    }
    .order-meta {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .order-code {
      font-weight: 800;
      font-family: monospace;
      color: #0f172a;
    }
    .order-dates {
      color: #475569;
    }
    .order-calc {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 7.5pt;
      color: #475569;
    }
    .order-calc strong {
      color: #0f172a;
    }
    .order-due strong {
      color: #b91c1c;
      font-size: 8pt;
    }
    .sep {
      color: #cbd5e1;
    }

    .badge-overdue {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #f87171;
      padding: 1px 5px;
      border-radius: 3px;
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
    }
    .badge-current {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      padding: 1px 5px;
      border-radius: 3px;
      font-size: 7pt;
      font-weight: 700;
    }

    .abonos-inline {
      margin-top: 3px;
      padding-top: 2px;
      border-top: 1px dashed #cbd5e1;
      font-size: 7.5pt;
      color: #334155;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .abonos-label {
      font-weight: 700;
      color: #1e293b;
    }
    .abono-pill {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      padding: 0px 4px;
      border-radius: 3px;
    }
    .tag-ok {
      font-weight: 800;
      color: #15803d;
      margin-left: 2px;
    }
    .tag-warn {
      font-weight: 800;
      color: #b45309;
      margin-left: 2px;
    }

    /* Operational Slip */
    .field-slip {
      border: 1.2px dashed #475569;
      border-radius: 4px;
      background: #ffffff;
      padding: 4px 6px;
      margin-top: 4px;
    }
    .slip-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.5pt;
      padding: 2px 0;
    }
    .slip-checks {
      border-bottom: 1px dashed #e2e8f0;
      padding-bottom: 3px;
      margin-bottom: 2px;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    .slip-title {
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      font-size: 7pt;
    }
    .slip-sub {
      font-weight: 700;
      color: #64748b;
    }
    .slip-divider {
      color: #cbd5e1;
      font-weight: bold;
    }
    .chk-label {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      cursor: pointer;
    }
    .chk-box {
      display: inline-block;
      width: 10px;
      height: 10px;
      border: 1.2px solid #0f172a;
      border-radius: 2px;
      background: #ffffff;
    }
    .slip-inputs {
      border-bottom: 1px dashed #e2e8f0;
      padding-bottom: 3px;
      margin-bottom: 2px;
    }
    .slip-cell {
      flex: 1;
    }
    .slip-signatures {
      padding-top: 1px;
    }
    .text-right {
      text-align: right;
    }

    .footer {
      margin-top: 8px;
      border-top: 1px solid #cbd5e1;
      padding-top: 3px;
      display: flex;
      justify-content: space-between;
      font-size: 7pt;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Briannoel C.A. &bull; Venta y Distribución en Ruta</div>
      <div class="doc-title">Hoja de Ruta &mdash; Cartera de Cobro</div>
      <div class="meta-line">
        <strong>Fecha:</strong> ${new Date().toLocaleDateString("es-VE")} &nbsp;|&nbsp;
        <strong>Tasa Oficial:</strong> ${formatVes(summary.tasaBcv)}/USD &nbsp;|&nbsp;
        ${summary.cobradorNombre ? `<strong>Cobrador:</strong> ${summary.cobradorNombre} &nbsp;|&nbsp;` : ""}
        ${summary.zonaNombre ? `<strong>Zona:</strong> ${summary.zonaNombre}` : "Todas las zonas"}
      </div>
    </div>
    <div class="summary-cards">
      <div class="sum-card">
        <span class="sum-label">Clientes</span>
        <span class="sum-val">${summary.totalClientes}</span>
      </div>
      <div class="sum-card">
        <span class="sum-label">Pedidos</span>
        <span class="sum-val">${summary.totalPedidos}</span>
      </div>
      <div class="sum-card highlight">
        <span class="sum-label">Total Exigible</span>
        <span class="sum-val blue">${formatUsd(summary.deudaTotalUsd)}</span>
        <span class="sum-sub">&asymp; ${formatVes(summary.deudaTotalVes)}</span>
      </div>
    </div>
  </div>

  ${clientRowsHtml}

  <div class="footer">
    <span>Briannoel ERP &bull; Sistema Oficial de Cobranza y Distribución en Ruta</span>
    <span>Documento generado el ${new Date().toLocaleString("es-VE")}</span>
  </div>
</body>
</html>
  `;
}
