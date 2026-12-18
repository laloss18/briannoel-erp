import { formatSafeCsvCell } from "@/lib/domain/csv-sanitize";
import { formatOrderNumber, isCollectibleOrder } from "@/lib/domain/orders";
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

export type RouteDuePeriod =
  | "all"
  | "overdue"
  | "today"
  | "next_7_days"
  | "this_week"
  | "custom";

export type RouteSortBy =
  | "due_date"
  | "zone_customer"
  | "customer"
  | "debt_desc";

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
  periodoLabel?: string;
  ordenLabel?: string;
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
  preIndexedPayments?: Map<string, Payment[]>;
  profiles?: Profile[];
  exchangeRate: number;
  collectorId?: string | null;
  zoneId?: string | null;
  zoneIds?: string[] | null;
  onlyOverdue?: boolean;
  duePeriod?: RouteDuePeriod;
  dueFrom?: string | null;
  dueTo?: string | null;
  includePriorOverdue?: boolean;
  sortBy?: RouteSortBy;
  referenceDate?: Date;
}

export interface RouteSheetHtmlOptions {
  /** Include inline previous payments per order (default true for backward compatibility). */
  includePaymentHistory?: boolean;
  /** Cap rendered payments per order in HTML/PDF to prevent 500-page blowups (default 3 when compact, Infinity when full). */
  maxPaymentsPerOrder?: number;
}

export function indexPaymentsByOrder(payments: readonly Payment[]): Map<string, Payment[]> {
  const map = new Map<string, Payment[]>();
  for (let i = 0; i < payments.length; i++) {
    const p = payments[i];
    if (p.deleted_at) continue;
    const list = map.get(p.pedido_id);
    if (list) list.push(p);
    else map.set(p.pedido_id, [p]);
  }
  return map;
}

const SORT_LABELS: Record<RouteSortBy, string> = {
  due_date: "Vencimiento (más antiguo primero)",
  zone_customer: "Zona y cliente",
  customer: "Cliente (A–Z)",
  debt_desc: "Mayor deuda",
};

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addLocalDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function extractDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return null;
  return toLocalDateKey(parsed);
}

function formatDateKeyShort(dateKey: string): string {
  const [year, month, day] = dateKey.split("-");
  if (!year || !month || !day) return dateKey;
  return `${day}/${month}/${year}`;
}

function getThisWeekDateKeys(now: Date): { startKey: string; endKey: string } {
  const day = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = addLocalDays(now, diffToMonday);
  const sunday = addLocalDays(monday, 6);
  return {
    startKey: toLocalDateKey(monday),
    endKey: toLocalDateKey(sunday),
  };
}

interface ResolvedPeriodWindow {
  period: RouteDuePeriod;
  startKey: string | null;
  endKey: string | null;
  todayKey: string;
  label?: string;
}

function resolvePeriodWindow(
  period: RouteDuePeriod,
  dueFrom: string | null | undefined,
  dueTo: string | null | undefined,
  includePriorOverdue: boolean,
  now: Date,
): ResolvedPeriodWindow {
  const todayKey = toLocalDateKey(now);
  const priorSuffix = includePriorOverdue ? " (+ vencidos anteriores)" : "";

  if (period === "all") {
    return { period, startKey: null, endKey: null, todayKey };
  }

  if (period === "overdue") {
    return {
      period,
      startKey: null,
      endKey: null,
      todayKey,
      label: "Solo vencidos",
    };
  }

  if (period === "today") {
    return {
      period,
      startKey: todayKey,
      endKey: todayKey,
      todayKey,
      label: `Vence hoy (${formatDateKeyShort(todayKey)})${priorSuffix}`,
    };
  }

  if (period === "next_7_days") {
    const endKey = toLocalDateKey(addLocalDays(now, 6));
    return {
      period,
      startKey: todayKey,
      endKey,
      todayKey,
      label: `Próximos 7 días (${formatDateKeyShort(todayKey)} – ${formatDateKeyShort(endKey)})${priorSuffix}`,
    };
  }

  if (period === "this_week") {
    const { startKey, endKey } = getThisWeekDateKeys(now);
    return {
      period,
      startKey,
      endKey,
      todayKey,
      label: `Esta semana (${formatDateKeyShort(startKey)} – ${formatDateKeyShort(endKey)})${priorSuffix}`,
    };
  }

  // Custom range
  let startKey = extractDateKey(dueFrom);
  let endKey = extractDateKey(dueTo);
  if (startKey && endKey && startKey > endKey) {
    [startKey, endKey] = [endKey, startKey];
  }

  let label: string | undefined;
  if (startKey && endKey) {
    label = `Vencimiento: ${formatDateKeyShort(startKey)} – ${formatDateKeyShort(endKey)}${priorSuffix}`;
  } else if (startKey) {
    label = `Vencimiento desde ${formatDateKeyShort(startKey)}${priorSuffix}`;
  } else if (endKey) {
    label = `Vencimiento hasta ${formatDateKeyShort(endKey)}${priorSuffix}`;
  }

  return { period, startKey, endKey, todayKey, label };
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
  preIndexedPayments,
  profiles = [],
  exchangeRate,
  collectorId,
  zoneId,
  zoneIds,
  onlyOverdue = false,
  duePeriod,
  dueFrom,
  dueTo,
  includePriorOverdue = false,
  sortBy = "due_date",
  referenceDate,
}: BuildPortfolioPdfParams): PortfolioPdfData {
  const safeExchangeRate = exchangeRate > 0 ? exchangeRate : 1;
  const customersMap = new Map<string, Customer>(customers.map((c) => [c.id, c]));
  const zonesMap = new Map<string, Zone>(zones.map((z) => [z.id, z]));
  const profilesMap = new Map<string, Profile>(profiles.map((p) => [p.id, p]));
  const activeZoneIds =
    zoneIds && zoneIds.length > 0
      ? new Set(zoneIds)
      : zoneId
        ? new Set([zoneId])
        : null;

  // Reuse pre-indexed payments map when provided (avoids re-indexing 16k+ payments on every filter change)
  const paymentsByOrder = preIndexedPayments ?? indexPaymentsByOrder(payments);

  const now = referenceDate ? new Date(referenceDate.getTime()) : new Date();
  const effectivePeriod: RouteDuePeriod = duePeriod ?? (onlyOverdue ? "overdue" : "all");
  const periodWindow = resolvePeriodWindow(
    effectivePeriod,
    dueFrom,
    dueTo,
    includePriorOverdue,
    now,
  );

  // 1. Filter eligible collectible orders (delivered orders with pending balance)
  const collectibleOrders = orders.filter((order) => {
    if (order.deleted_at) return false;
    if (!isCollectibleOrder(order.estado)) return false;
    // Must have pending balance
    const balanceUsd = getPendingBalanceUsd(order);
    if (balanceUsd <= 0.005) return false;

    // Filter by collector or first-instance delivery supervisor route
    if (collectorId) {
      const matchesAssigned = order.cobrador_asignado_id === collectorId;
      const matchesSupervisorRoute =
        !order.cobrador_asignado_id && order.supervisor_id === collectorId;
      if (!matchesAssigned && !matchesSupervisorRoute) {
        return false;
      }
    }

    // Customer must exist
    const customer = customersMap.get(order.cliente_id);
    if (!customer) return false;

    // Filter by zone(s) if specified
    if (activeZoneIds && (!customer.zona_id || !activeZoneIds.has(customer.zona_id))) {
      return false;
    }

    // Filter by due-date period
    const dueKey = extractDateKey(order.fecha_vencimiento);
    const isOrderOverdue =
      order.deuda_estado === "vencido" ||
      (dueKey !== null && dueKey < periodWindow.todayKey);

    if (periodWindow.period === "overdue") {
      if (!isOrderOverdue) return false;
    } else if (periodWindow.period !== "all") {
      const hasBound = periodWindow.startKey !== null || periodWindow.endKey !== null;
      if (hasBound) {
        const matchesWindow =
          dueKey !== null &&
          (periodWindow.startKey === null || dueKey >= periodWindow.startKey) &&
          (periodWindow.endKey === null || dueKey <= periodWindow.endKey);
        const matchesPriorOverdue = includePriorOverdue && isOrderOverdue;
        if (!matchesWindow && !matchesPriorOverdue) {
          return false;
        }
      }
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

    const dueKey = extractDateKey(order.fecha_vencimiento);
    const isOverdue =
      order.deuda_estado === "vencido" ||
      (dueKey !== null && dueKey < periodWindow.todayKey);

    let daysOverdue = 0;
    if (isOverdue && dueKey !== null) {
      const [dy, dm, dd] = dueKey.split("-").map(Number);
      const [ty, tm, td] = periodWindow.todayKey.split("-").map(Number);
      const dueUtc = Date.UTC(dy, dm - 1, dd);
      const todayUtc = Date.UTC(ty, tm - 1, td);
      const diffDays = Math.floor((todayUtc - dueUtc) / (1000 * 60 * 60 * 24));
      daysOverdue = Math.max(1, diffDays);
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
      codigoCorto: formatOrderNumber(order),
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

  // Sort customers according to selected sortBy
  items.sort((a, b) => {
    if (sortBy === "due_date") {
      const aKey = extractDateKey(a.pedidos[0]?.fechaVencimiento) ?? "9999-12-31";
      const bKey = extractDateKey(b.pedidos[0]?.fechaVencimiento) ?? "9999-12-31";
      if (aKey !== bKey) return aKey < bKey ? -1 : 1;
      return a.clienteNombre.localeCompare(b.clienteNombre, "es");
    }
    if (sortBy === "zone_customer") {
      const aNoZone = !a.zonaId;
      const bNoZone = !b.zonaId;
      if (aNoZone !== bNoZone) return aNoZone ? 1 : -1;
      const zoneCmp = a.zonaNombre.localeCompare(b.zonaNombre, "es");
      if (zoneCmp !== 0) return zoneCmp;
      return a.clienteNombre.localeCompare(b.clienteNombre, "es");
    }
    if (sortBy === "debt_desc") {
      if (b.totalDeudaUsd !== a.totalDeudaUsd) {
        return b.totalDeudaUsd - a.totalDeudaUsd;
      }
      return a.clienteNombre.localeCompare(b.clienteNombre, "es");
    }
    return a.clienteNombre.localeCompare(b.clienteNombre, "es");
  });

  const collectorProfile = collectorId ? profilesMap.get(collectorId) : null;
  const selectedZoneNames = activeZoneIds
    ? Array.from(activeZoneIds)
        .map((id) => zonesMap.get(id)?.nombre)
        .filter((n): n is string => Boolean(n))
    : [];
  const filteredZoneLabel =
    selectedZoneNames.length === 0
      ? undefined
      : selectedZoneNames.length <= 2
        ? selectedZoneNames.join(", ")
        : `${selectedZoneNames.length} zonas seleccionadas`;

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
      zonaNombre: filteredZoneLabel,
      periodoLabel: periodWindow.label,
      ordenLabel: SORT_LABELS[sortBy],
      fechaGeneracion: now.toISOString(),
    },
    items,
  };
}

/**
 * Generates a standalone, print-perfect HTML document for true PDF generation and printing.
 * Implements the Compact Voucher / Route Ticket design pattern (ADR-41) for high field efficiency,
 * minimal cognitive load, clear debt prominence, inline payments history, and complete field slip.
 */
function formatOrderCode(code: string): string {
  return code.startsWith("#") ? code : `#${code}`;
}

function renderClientRowHtml(
  client: RouteCustomerItem,
  idx: number,
  includePaymentHistory: boolean,
  maxPaymentsPerOrder: number,
): string {
  const hasMultipleOrders = client.pedidos.length > 1;

  const ordersHtml = client.pedidos
    .map((p) => {
      const statusBadge = p.esVencido
        ? `<span class="badge-overdue">Venc +${p.diasMora}d</span>`
        : `<span class="badge-current">Al d&iacute;a</span>`;
      const multiDue = hasMultipleOrders
        ? ` &middot; <strong class="order-due">${formatUsd(p.saldoPendienteUsd)}</strong>`
        : "";
      return `
        <div class="order-line">
          <span class="order-code">${formatOrderCode(p.codigoCorto)}</span>
          ${statusBadge}
          <span class="order-dates">Vence ${formatDate(p.fechaVencimiento)}${multiDue}</span>
        </div>
      `;
    })
    .join("");

  const totalPaid = client.pedidos.reduce((sum, p) => sum + p.montoPagadoUsd, 0);

  let paymentsSubRowHtml = "";
  if (includePaymentHistory) {
    const paymentRows: {
      orderCode: string;
      payment: RoutePaymentItem;
    }[] = [];
    let omittedCount = 0;

    for (const order of client.pedidos) {
      if (order.cobros.length === 0) continue;
      const sliced =
        order.cobros.length > maxPaymentsPerOrder
          ? order.cobros.slice(0, maxPaymentsPerOrder)
          : order.cobros;
      omittedCount += order.cobros.length - sliced.length;
      for (const payment of sliced) {
        paymentRows.push({ orderCode: order.codigoCorto, payment });
      }
    }

    if (paymentRows.length > 0) {
      const rowsHtml = paymentRows
        .map(({ orderCode, payment }) => {
          const refParts: string[] = [];
          if (payment.numeroTransaccion) refParts.push(`#${payment.numeroTransaccion}`);
          if (payment.numeroRecibo) refParts.push(payment.numeroRecibo);
          const refText = refParts.length > 0 ? refParts.join(" &middot; ") : "&mdash;";

          return `
            <tr>
              ${hasMultipleOrders ? `<td class="ab-order">${formatOrderCode(orderCode)}</td>` : ""}
              <td class="ab-date">${formatDate(payment.fechaCobro)}</td>
              <td class="ab-method">${payment.metodoPagoLabel}</td>
              <td class="ab-ref">${refText}</td>
              <td class="ab-amount">${formatUsd(payment.montoUsd)}</td>
            </tr>
          `;
        })
        .join("");

      const moreNote =
        omittedCount > 0
          ? `<div class="abonos-more">+${omittedCount} ${omittedCount === 1 ? "abono anterior" : "abonos anteriores"}</div>`
          : "";

      paymentsSubRowHtml = `
        <tr class="abonos-subrow">
          <td colspan="4">
            <div class="abonos-box">
              <table class="abonos-table${hasMultipleOrders ? " abonos-multi" : ""}">
                <thead>
                  <tr>
                    ${hasMultipleOrders ? `<th class="ab-order">Pedido</th>` : ""}
                    <th class="ab-date">Fecha</th>
                    <th class="ab-method">M&eacute;todo</th>
                    <th class="ab-ref">Referencia / Recibo</th>
                    <th class="ab-amount">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>
              ${moreNote}
            </div>
          </td>
        </tr>
      `;
    }
  }

  return `
    <tbody class="client-group">
      <tr class="ledger-row${paymentsSubRowHtml ? " has-abonos" : ""}">
        <td class="col-client">
          <div class="client-top">
            <span class="index-num">${idx + 1}</span>
            <span class="client-name">${client.clienteNombre}</span>
          </div>
          <div class="client-sub">${client.zonaNombre} &middot; ${client.clienteTelefono}</div>
          <div class="client-addr">${client.clienteDireccion}</div>
        </td>
        <td class="col-order">
          ${ordersHtml}
        </td>
        <td class="col-debt">
          <div class="debt-usd">${formatUsd(client.totalDeudaUsd)}</div>
          ${totalPaid > 0 ? `<div class="debt-paid">Abon: ${formatUsd(totalPaid)}</div>` : ""}
        </td>
        <td class="col-slip">
          <div class="slip-line">
            <span>Monto: _________</span>
            <span>Ref: ________</span>
          </div>
          <div class="slip-methods">
            <span><span class="chk-box"></span>$</span>
            <span><span class="chk-box"></span>Bs</span>
            <span><span class="chk-box"></span>PM</span>
            <span><span class="chk-box"></span>Trf</span>
            <span class="slip-sep">|</span>
            <span><span class="chk-box"></span>Aus</span>
            <span><span class="chk-box"></span>Reag</span>
          </div>
        </td>
      </tr>
      ${paymentsSubRowHtml}
    </tbody>
  `;
}

async function yieldToMainThread(): Promise<void> {
  if (
    typeof window !== "undefined" &&
    "scheduler" in window &&
    typeof (window as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler?.yield ===
      "function"
  ) {
    await (window as unknown as { scheduler: { yield: () => Promise<void> } }).scheduler.yield();
    return;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

export function generateRouteSheetHtml(
  data: PortfolioPdfData,
  options: RouteSheetHtmlOptions = {},
): string {
  const { summary, items } = data;
  const includePaymentHistory = options.includePaymentHistory ?? true;
  const maxPaymentsPerOrder = options.maxPaymentsPerOrder ?? Number.POSITIVE_INFINITY;

  const clientRowsHtml = items
    .map((client, idx) =>
      renderClientRowHtml(client, idx, includePaymentHistory, maxPaymentsPerOrder),
    )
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
      margin: 7mm 8mm 7mm 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 7.5pt;
      line-height: 1.22;
      color: #1c1917;
      background: #ffffff;
      margin: 0;
      padding: 0;
    }
    .header {
      border: 1px solid #d6d3d1;
      border-radius: 8px;
      padding: 5px 8px;
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: #ffffff;
    }
    .header-top {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .brand {
      font-size: 6.5pt;
      font-weight: 800;
      letter-spacing: 0.3px;
      color: #3d319b;
      background: #eeecfb;
      padding: 1px 5px;
      border-radius: 999px;
    }
    .brand-sub {
      font-size: 7pt;
      color: #78716c;
    }
    .doc-title {
      font-size: 10.5pt;
      font-weight: 800;
      margin: 0;
      color: #1c1917;
      letter-spacing: -0.2px;
    }
    .meta-line {
      font-size: 7pt;
      color: #57534e;
    }
    .meta-line strong {
      color: #1c1917;
    }
    .summary-cards {
      display: flex;
      align-items: center;
      gap: 12px;
      shrink: 0;
    }
    .sum-card {
      text-align: center;
    }
    .sum-card.highlight {
      text-align: right;
    }
    .sum-label {
      display: block;
      font-size: 6.5pt;
      font-weight: 600;
      color: #78716c;
    }
    .sum-card.highlight .sum-label {
      color: #3d319b;
    }
    .sum-val {
      font-size: 10pt;
      font-weight: 800;
      color: #1c1917;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
    }
    .sum-val.indigo {
      color: #3d319b;
    }
    .sum-sub {
      display: block;
      font-size: 6.5pt;
      color: #78716c;
      font-variant-numeric: tabular-nums;
    }

    /* Compact Ledger Table (15-20+ clients per US Letter page) */
    .ledger-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #d6d3d1;
      border-radius: 6px;
    }
    .ledger-table > thead > tr > th {
      background: #f5f2ec;
      color: #44403c;
      font-size: 6.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      text-align: left;
      padding: 4px 6px;
      border-bottom: 1.2px solid #a8a29e;
    }
    .ledger-table > thead > tr > th.th-right {
      text-align: right;
    }
    .client-group {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .ledger-row {
      page-break-inside: avoid;
      break-inside: avoid;
      border-bottom: 1px solid #e7e5e4;
    }
    .ledger-row.has-abonos {
      border-bottom: none;
    }
    .client-group:nth-of-type(even) .ledger-row {
      background: #faf9f7;
    }
    .ledger-row td {
      padding: 3.5px 6px;
      vertical-align: top;
    }
    .col-client {
      width: 34%;
    }
    .col-order {
      width: 23%;
    }
    .col-debt {
      width: 15%;
      text-align: right;
      white-space: nowrap;
    }
    .col-slip {
      width: 28%;
      border-left: 1px dashed #d6d3d1;
    }
    .client-top {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .index-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 14px;
      height: 14px;
      background: #1c1917;
      color: #ffffff;
      font-size: 6.5pt;
      font-weight: 800;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .client-name {
      font-size: 8pt;
      font-weight: 800;
      color: #1c1917;
    }
    .client-sub {
      font-size: 6.5pt;
      color: #57534e;
      font-weight: 600;
      margin-top: 1px;
    }
    .client-addr {
      font-size: 6.5pt;
      color: #78716c;
      margin-top: 0.5px;
      line-height: 1.15;
    }
    .order-line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 3px;
      font-size: 7pt;
    }
    .order-code {
      font-weight: 800;
      font-family: monospace;
      color: #1c1917;
    }
    .order-dates {
      font-size: 6.5pt;
      color: #57534e;
      display: block;
      width: 100%;
    }
    .order-due {
      color: #b91c1c;
    }
    .badge-overdue {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fca5a5;
      padding: 0 3.5px;
      border-radius: 999px;
      font-size: 6pt;
      font-weight: 800;
    }
    .badge-current {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      padding: 0 3.5px;
      border-radius: 999px;
      font-size: 6pt;
      font-weight: 700;
    }
    .abonos-subrow {
      border-bottom: 1px solid #e7e5e4;
      background: #ffffff;
    }
    .client-group:nth-of-type(even) .abonos-subrow {
      background: #faf9f7;
    }
    .abonos-subrow > td {
      padding: 0 6px 4px 24px;
    }
    .abonos-box {
      border-left: 2px solid #c7d2fe;
      background: #f8f7f4;
      border-radius: 0 4px 4px 0;
      padding: 2.5px 6px;
    }
    .abonos-more {
      font-size: 5.8pt;
      font-weight: 600;
      color: #78716c;
      margin-top: 2px;
      text-align: right;
    }
    .abonos-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .abonos-table th {
      font-size: 5.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.25px;
      color: #78716c;
      text-align: left;
      padding: 1px 4px 1.5px 0;
      border-bottom: 0.6px solid #e7e5e4;
    }
    .abonos-table td {
      font-size: 6.2pt;
      color: #44403c;
      padding: 1.5px 4px 1px 0;
      vertical-align: middle;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .abonos-table .ab-date {
      width: 15%;
      font-family: monospace;
      font-variant-numeric: tabular-nums;
      color: #57534e;
    }
    .abonos-table .ab-method {
      width: 28%;
      font-weight: 600;
      color: #1c1917;
    }
    .abonos-table .ab-ref {
      width: 39%;
      font-family: monospace;
      font-variant-numeric: tabular-nums;
      color: #57534e;
    }
    .abonos-table .ab-amount {
      width: 18%;
      text-align: right;
      padding-right: 0;
      font-family: monospace;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: #15803d;
    }
    .abonos-table.abonos-multi .ab-order {
      width: 12%;
      font-family: monospace;
      font-weight: 800;
      color: #1c1917;
    }
    .abonos-table.abonos-multi .ab-date {
      width: 14%;
    }
    .abonos-table.abonos-multi .ab-method {
      width: 24%;
    }
    .abonos-table.abonos-multi .ab-ref {
      width: 34%;
    }
    .abonos-table.abonos-multi .ab-amount {
      width: 16%;
    }
    .debt-usd {
      font-size: 8.5pt;
      font-weight: 800;
      font-family: monospace;
      font-variant-numeric: tabular-nums;
      color: #1c1917;
    }
    .debt-ves {
      font-size: 6.5pt;
      font-family: monospace;
      font-variant-numeric: tabular-nums;
      color: #78716c;
    }
    .debt-paid {
      font-size: 6pt;
      font-family: monospace;
      color: #15803d;
      font-weight: 700;
    }
    .slip-line {
      display: flex;
      justify-content: space-between;
      gap: 4px;
      font-size: 6.5pt;
      color: #44403c;
      margin-bottom: 3px;
    }
    .slip-methods {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      font-size: 6.5pt;
      color: #44403c;
    }
    .slip-sep {
      color: #d6d3d1;
    }
    .chk-box {
      display: inline-block;
      width: 7.5px;
      height: 7.5px;
      border: 1px solid #44403c;
      border-radius: 1.5px;
      background: #ffffff;
      margin-right: 1.5px;
      vertical-align: -1px;
    }
    .footer {
      margin-top: 5px;
      padding-top: 3px;
      border-top: 1px solid #e7e5e4;
      display: flex;
      justify-content: space-between;
      font-size: 6.5pt;
      color: #78716c;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-top">
      <div class="brand-row">
        <span class="brand">Briannoel C.A.</span>
        <span class="brand-sub">Venta y Distribución en Ruta</span>
      </div>
      <div class="doc-title">Hoja de Ruta &mdash; Cartera de Cobro</div>
      <div class="meta-line">
        <strong>Fecha:</strong> ${new Date().toLocaleDateString("es-VE")} &middot;
        <strong>Tasa:</strong> ${formatVes(summary.tasaBcv)}/USD
        ${summary.periodoLabel ? ` &middot; <strong>Período:</strong> ${summary.periodoLabel}` : ""}
        ${summary.cobradorNombre ? ` &middot; <strong>Cobrador:</strong> ${summary.cobradorNombre}` : ""}
        ${summary.zonaNombre ? ` &middot; <strong>Zonas:</strong> ${summary.zonaNombre}` : " &middot; Todas las zonas"}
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
        <span class="sum-val indigo">${formatUsd(summary.deudaTotalUsd)}</span>
      </div>
    </div>
  </div>

  <table class="ledger-table">
    <thead>
      <tr>
        <th># / Cliente y Dirección</th>
        <th>Pedido</th>
        <th class="th-right">Exigible</th>
        <th>Cobro en campo</th>
      </tr>
    </thead>
    <!--CLIENT_ROWS-->${clientRowsHtml}
  </table>

  <div class="footer">
    <span>Briannoel ERP &bull; Cartera de Cobro en Ruta</span>
    <span>Generado: ${new Date().toLocaleString("es-VE")}</span>
  </div>
</body>
</html>
  `;
}

/**
 * Non-blocking version of `generateRouteSheetHtml` that yields to the main thread
 * every ~50ms via `scheduler.yield()` (with `setTimeout` fallback) so clicking Print/PDF
 * on large portfolios never freezes the UI or hurts INP.
 */
export async function generateRouteSheetHtmlAsync(
  data: PortfolioPdfData,
  options: RouteSheetHtmlOptions = {},
): Promise<string> {
  const { items } = data;
  const includePaymentHistory = options.includePaymentHistory ?? true;
  const maxPaymentsPerOrder = options.maxPaymentsPerOrder ?? 3;

  // Small portfolios (< 60 clients) complete in < 5ms synchronously without overhead
  if (items.length < 60) {
    return generateRouteSheetHtml(data, { includePaymentHistory, maxPaymentsPerOrder });
  }

  const parts: string[] = new Array(items.length);
  let deadline = performance.now() + 50;
  for (let i = 0; i < items.length; i++) {
    parts[i] = renderClientRowHtml(items[i], i, includePaymentHistory, maxPaymentsPerOrder);
    if (performance.now() >= deadline) {
      await yieldToMainThread();
      deadline = performance.now() + 50;
    }
  }

  const shell = generateRouteSheetHtml({ summary: data.summary, items: [] }, options);
  return shell.replace("<!--CLIENT_ROWS-->", () => parts.join(""));
}

function escapeCsvCell(value: string | number | null | undefined): string {
  return formatSafeCsvCell(value);
}

/**
 * Generates an instant UTF-8 CSV (with BOM for Excel) of the filtered route portfolio.
 */
export function generateRouteSheetCsv(data: PortfolioPdfData): string {
  const headers = [
    "#",
    "Cliente",
    "Cédula/RIF",
    "Teléfono",
    "Zona",
    "Dirección",
    "Pedido",
    "Estado",
    "Días Mora",
    "Vencimiento",
    "Total USD",
    "Pagado USD",
    "Exigible USD",
    "Exigible Bs",
    "Cant. Abonos",
  ];
  const lines: string[] = [headers.join(",")];
  let rowIndex = 1;
  for (const client of data.items) {
    for (const order of client.pedidos) {
      lines.push(
        [
          rowIndex++,
          client.clienteNombre,
          client.clienteCedula,
          client.clienteTelefono,
          client.zonaNombre,
          client.clienteDireccion,
          formatOrderCode(order.codigoCorto),
          order.esVencido ? "Vencido" : "Al día",
          order.diasMora,
          order.fechaVencimiento.slice(0, 10),
          order.montoTotalUsd.toFixed(2),
          order.montoPagadoUsd.toFixed(2),
          order.saldoPendienteUsd.toFixed(2),
          order.saldoPendienteVes.toFixed(2),
          order.cobros.length,
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }
  return `\uFEFF${lines.join("\r\n")}`;
}
