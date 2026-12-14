import { formatDate } from "@/lib/utils/format";
import {
  GIFT_RECIPIENT_LABELS,
  TIPO_MOVIMIENTO_STOCK_LABELS,
  WAREHOUSE_AUDIT_REASON_LABELS,
} from "@/lib/utils/labels";
import type {
  VehicleStock,
  WarehouseAuditDiscrepancyReason,
  WarehouseAuditPrizeLine,
  WarehouseAuditStatus,
} from "@/types";
import type { SupervisorPeriodLedger } from "./warehouse-audit";

export interface WarehouseAuditExportPayload {
  supervisorNombre: string;
  auditorNombre: string;
  fechaInicio: string;
  fechaFin: string;
  referenciaExterna: string | null;
  ledger: SupervisorPeriodLedger;
  unidadesDespachadasAlmacen: number;
  unidadesFisicasCierre: number;
  unidadesDeterioradas: number;
  diferenciaCarga: number;
  diferenciaCierre: number;
  premiosDetalle: WarehouseAuditPrizeLine[];
  estado: WarehouseAuditStatus;
  motivoDiferencia: WarehouseAuditDiscrepancyReason;
  notas: string | null;
  profilesMap?: Map<string, string>;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatSigned(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Generates an offline, print-ready HTML document (PDF via browser print) for warehouse stock reconciliation.
 */
export function buildWarehouseAuditPdfHtml(data: WarehouseAuditExportPayload): string {
  const periodLabel =
    data.fechaInicio === data.fechaFin
      ? formatDate(data.fechaInicio)
      : `${formatDate(data.fechaInicio)} al ${formatDate(data.fechaFin)}`;

  const totalPrizeDiff = data.premiosDetalle.reduce((sum, l) => sum + l.diferencia, 0);
  const statusLabel = data.estado === "cuadrado" ? "CUADRADO" : "CON DIFERENCIA";
  const statusClass = data.estado === "cuadrado" ? "badge-ok" : "badge-warn";
  const reasonLabel = WAREHOUSE_AUDIT_REASON_LABELS[data.motivoDiferencia] ?? data.motivoDiferencia;

  const prizeRowsHtml =
    data.premiosDetalle.length === 0
      ? `<tr><td colspan="6" class="empty-cell">Sin premios despachados ni canjeados en el período.</td></tr>`
      : data.premiosDetalle
          .map(
            (p) => `
          <tr>
            <td><strong>${escapeHtml(p.premio_nombre)}</strong></td>
            <td class="num">${p.despachado_almacen}</td>
            <td class="num">${p.canjeado_sistema}</td>
            <td class="num">${p.esperado_retorno}</td>
            <td class="num">${p.retornado_fisico}</td>
            <td class="num ${p.diferencia < 0 ? "neg" : p.diferencia > 0 ? "pos" : ""}"><strong>${formatSigned(p.diferencia)}</strong></td>
          </tr>`,
          )
          .join("");

  const auditRows = data.ledger.auditMovements ?? data.ledger.periodMovements;
  const movementRowsHtml =
    auditRows.length === 0
      ? `<tr><td colspan="5" class="empty-cell">Sin movimientos de arqueo registrados en el período.</td></tr>`
      : auditRows
          .map((m: VehicleStock) => {
            const supName = data.profilesMap?.get(m.supervisor_id) ?? data.supervisorNombre;
            const typeLabel = TIPO_MOVIMIENTO_STOCK_LABELS[m.tipo_movimiento] ?? m.tipo_movimiento;
            const itemTag = m.premio_id ? ` [Premio: ${m.producto}]` : "";
            const recipientTag =
              m.tipo_movimiento === "regalo" && m.destinatario_tipo
                ? ` (${GIFT_RECIPIENT_LABELS[m.destinatario_tipo] ?? m.destinatario_tipo})`
                : "";
            return `
          <tr>
            <td>${escapeHtml(formatDate(m.created_at))}</td>
            <td>${escapeHtml(supName)}</td>
            <td>${escapeHtml(`${typeLabel}${recipientTag}${itemTag}`)}</td>
            <td class="num ${m.cantidad < 0 ? "neg" : "pos"}"><strong>${formatSigned(m.cantidad)}</strong></td>
            <td>${escapeHtml(m.notas ?? (m.pedido_id ? `Pedido ${m.pedido_id.slice(0, 8)}` : "—"))}</td>
          </tr>`;
          })
          .join("");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Acta de Arqueo de Almacén — ${escapeHtml(data.supervisorNombre)}</title>
  <style>
    @page { size: letter; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1c1917;
      font-size: 9.5pt;
      line-height: 1.4;
      margin: 0;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #1c1917;
      padding-bottom: 10px;
      margin-bottom: 14px;
      gap: 16px;
    }
    .brand { font-size: 13pt; font-weight: 800; letter-spacing: -0.02em; }
    .brand-sub { font-size: 8pt; color: #57534e; margin-top: 2px; }
    .doc-title { font-size: 11.5pt; font-weight: 700; margin-top: 6px; }
    .meta { font-size: 8.5pt; color: #44403c; margin-top: 4px; }
    .badge-ok {
      display: inline-block; padding: 4px 10px; border-radius: 999px;
      background: #dcfce7; color: #166534; font-weight: 700; font-size: 8.5pt;
    }
    .badge-warn {
      display: inline-block; padding: 4px 10px; border-radius: 999px;
      background: #fee2e2; color: #991b1b; font-weight: 700; font-size: 8.5pt;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }
    .sum-card {
      border: 1px solid #d6d3d1;
      border-radius: 8px;
      padding: 8px 10px;
      background: #fafaf9;
    }
    .sum-label { font-size: 7.5pt; text-transform: uppercase; color: #57534e; font-weight: 600; }
    .sum-val { font-size: 13pt; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
    h2 {
      font-size: 9.5pt;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #44403c;
      margin: 14px 0 6px;
      border-bottom: 1px solid #e7e5e4;
      padding-bottom: 3px;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 8.5pt; }
    th, td { border: 1px solid #e7e5e4; padding: 5px 7px; text-align: left; }
    th { background: #f5f5f4; font-weight: 700; color: #292524; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .neg { color: #b91c1c; }
    .pos { color: #15803d; }
    .empty-cell { text-align: center; color: #78716c; padding: 10px; }
    .notes-box {
      border: 1px solid #d6d3d1;
      border-radius: 8px;
      padding: 8px 10px;
      background: #fafaf9;
      margin-top: 8px;
      font-size: 8.5pt;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
      margin-top: 34px;
      page-break-inside: avoid;
    }
    .sig-line {
      border-top: 1px solid #44403c;
      padding-top: 5px;
      text-align: center;
      font-size: 8pt;
      color: #44403c;
    }
    .footer {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      font-size: 7pt;
      color: #78716c;
      border-top: 1px solid #e7e5e4;
      padding-top: 6px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Briannoel C.A.</div>
      <div class="brand-sub">Control de Almacén y Distribución en Ruta</div>
      <div class="doc-title">Acta de Arqueo — Stock de Vehículo y Premios</div>
      <div class="meta">
        <strong>Supervisor:</strong> ${escapeHtml(data.supervisorNombre)} &middot;
        <strong>Período:</strong> ${escapeHtml(periodLabel)} &middot;
        <strong>Auditor:</strong> ${escapeHtml(data.auditorNombre)}
        ${data.referenciaExterna ? ` &middot; <strong>Guía/Ref. Almacén:</strong> ${escapeHtml(data.referenciaExterna)}` : ""}
      </div>
    </div>
    <div>
      <span class="${statusClass}">${statusLabel}</span>
    </div>
  </div>

  <div class="summary-grid">
    <div class="sum-card">
      <div class="sum-label">Stock Teórico Final</div>
      <div class="sum-val">${data.ledger.stockTeoricoFinal} u.</div>
    </div>
    <div class="sum-card">
      <div class="sum-label">Conteo Físico Cierre</div>
      <div class="sum-val">${data.unidadesFisicasCierre} u.</div>
    </div>
    <div class="sum-card">
      <div class="sum-label">Dif. Unidades (Cierre)</div>
      <div class="sum-val ${data.diferenciaCierre < 0 ? "neg" : data.diferenciaCierre > 0 ? "pos" : ""}">${formatSigned(data.diferenciaCierre)} u.</div>
    </div>
    <div class="sum-card">
      <div class="sum-label">Dif. Premios</div>
      <div class="sum-val ${totalPrizeDiff < 0 ? "neg" : totalPrizeDiff > 0 ? "pos" : ""}">${formatSigned(totalPrizeDiff)} u.</div>
    </div>
  </div>

  <h2>1. Cuadre de Unidades en Vehículo</h2>
  <table>
    <thead>
      <tr>
        <th>Concepto</th>
        <th class="num">Sistema (ERP)</th>
        <th class="num">Almacén / Físico</th>
        <th class="num">Diferencia</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Stock inicial antes del período</td>
        <td class="num">${data.ledger.stockInicial}</td>
        <td class="num">—</td>
        <td class="num">—</td>
      </tr>
      <tr>
        <td>Cargas al vehículo vs. Despacho externo de almacén</td>
        <td class="num">${data.ledger.cargas}</td>
        <td class="num">${data.unidadesDespachadasAlmacen}</td>
        <td class="num ${data.diferenciaCarga < 0 ? "neg" : data.diferenciaCarga > 0 ? "pos" : ""}"><strong>${formatSigned(data.diferenciaCarga)}</strong></td>
      </tr>
      <tr>
        <td>Entregas a clientes / Devoluciones / Descargas</td>
        <td class="num">-${data.ledger.entregas} / +${data.ledger.devoluciones} / -${data.ledger.descargas}</td>
        <td class="num">—</td>
        <td class="num">—</td>
      </tr>
      <tr>
        <td>Unidades regaladas / cortesías</td>
        <td class="num">-${data.ledger.regalos}</td>
        <td class="num">—</td>
        <td class="num">—</td>
      </tr>
      <tr>
        <td>Transferencias netas / Ajustes netos</td>
        <td class="num">${formatSigned(data.ledger.transferenciasNeto)} / ${formatSigned(data.ledger.ajustesNeto)}</td>
        <td class="num">—</td>
        <td class="num">—</td>
      </tr>
      <tr>
        <td><strong>Stock final (Teórico vs. Conteo Físico / Retorno)</strong></td>
        <td class="num"><strong>${data.ledger.stockTeoricoFinal}</strong></td>
        <td class="num"><strong>${data.unidadesFisicasCierre}</strong></td>
        <td class="num ${data.diferenciaCierre < 0 ? "neg" : data.diferenciaCierre > 0 ? "pos" : ""}"><strong>${formatSigned(data.diferenciaCierre)}</strong></td>
      </tr>
      <tr>
        <td>Unidades deterioradas / merma reportada</td>
        <td class="num">—</td>
        <td class="num">${data.unidadesDeterioradas}</td>
        <td class="num">—</td>
      </tr>
    </tbody>
  </table>

  <h2>2. Cuadre de Premios por Tipo</h2>
  <table>
    <thead>
      <tr>
        <th>Premio</th>
        <th class="num">Despachado Almacén</th>
        <th class="num">Canjeado (ERP)</th>
        <th class="num">Esperado Retorno</th>
        <th class="num">Retornado Físico</th>
        <th class="num">Diferencia</th>
      </tr>
    </thead>
    <tbody>
      ${prizeRowsHtml}
    </tbody>
  </table>

  <h2>3. Movimientos de Arqueo en el Período (${auditRows.length})</h2>
  <table>
    <thead>
      <tr>
        <th>Fecha</th>
        <th>Supervisor</th>
        <th>Tipo</th>
        <th class="num">Cantidad</th>
        <th>Notas / Referencia</th>
      </tr>
    </thead>
    <tbody>
      ${movementRowsHtml}
    </tbody>
  </table>

  <div class="notes-box">
    <div><strong>Clasificación del arqueo:</strong> ${escapeHtml(reasonLabel)}</div>
    <div><strong>Observaciones:</strong> ${escapeHtml(data.notas?.trim() || "Sin observaciones adicionales.")}</div>
  </div>

  <div class="signatures">
    <div class="sig-line"><strong>Encargado de Almacén</strong><br/>${escapeHtml(data.auditorNombre)}</div>
    <div class="sig-line"><strong>Supervisor de Ruta</strong><br/>${escapeHtml(data.supervisorNombre)}</div>
    <div class="sig-line"><strong>V°B° Gerencia / Dueño</strong><br/>Firma y fecha</div>
  </div>

  <div class="footer">
    <span>Briannoel ERP &bull; Acta de Arqueo de Almacén</span>
    <span>Generado: ${escapeHtml(new Date().toLocaleString("es-VE"))}</span>
  </div>
</body>
</html>`;
}

/**
 * Generates a UTF-8 BOM CSV (Excel-compatible) containing unit reconciliation, prize breakdown, and movements.
 */
export function buildWarehouseAuditCsv(data: WarehouseAuditExportPayload): string {
  const lines: string[] = [];
  const pushRow = (cols: (string | number | null | undefined)[]) => {
    lines.push(cols.map(csvCell).join(","));
  };

  pushRow(["ACTA DE ARQUEO DE ALMACEN - BRIANNOEL ERP"]);
  pushRow(["Supervisor", data.supervisorNombre]);
  pushRow(["Periodo", `${data.fechaInicio} a ${data.fechaFin}`]);
  pushRow(["Auditor", data.auditorNombre]);
  pushRow(["Referencia externa", data.referenciaExterna ?? ""]);
  pushRow(["Estado", data.estado === "cuadrado" ? "Cuadrado" : "Con diferencia"]);
  pushRow(["Motivo", WAREHOUSE_AUDIT_REASON_LABELS[data.motivoDiferencia] ?? data.motivoDiferencia]);
  pushRow(["Observaciones", data.notas ?? ""]);
  pushRow([]);

  pushRow(["CUADRE DE UNIDADES"]);
  pushRow(["Concepto", "Sistema (ERP)", "Almacen / Fisico", "Diferencia"]);
  pushRow(["Stock inicial", data.ledger.stockInicial, "", ""]);
  pushRow(["Cargas vs Despacho almacen", data.ledger.cargas, data.unidadesDespachadasAlmacen, data.diferenciaCarga]);
  pushRow(["Entregas a clientes", -data.ledger.entregas, "", ""]);
  pushRow(["Devoluciones", data.ledger.devoluciones, "", ""]);
  pushRow(["Transferencias netas", data.ledger.transferenciasNeto, "", ""]);
  pushRow(["Descargas", -data.ledger.descargas, "", ""]);
  pushRow(["Unidades regaladas / cortesias", -data.ledger.regalos, "", ""]);
  pushRow(["Ajustes netos", data.ledger.ajustesNeto, "", ""]);
  pushRow(["Stock final (Teorico vs Fisico)", data.ledger.stockTeoricoFinal, data.unidadesFisicasCierre, data.diferenciaCierre]);
  pushRow(["Unidades deterioradas", "", data.unidadesDeterioradas, ""]);
  pushRow([]);

  pushRow(["CUADRE DE PREMIOS"]);
  pushRow(["Premio", "Despachado Almacen", "Canjeado ERP", "Esperado Retorno", "Retornado Fisico", "Diferencia"]);
  for (const p of data.premiosDetalle) {
    pushRow([
      p.premio_nombre,
      p.despachado_almacen,
      p.canjeado_sistema,
      p.esperado_retorno,
      p.retornado_fisico,
      p.diferencia,
    ]);
  }
  pushRow([]);

  pushRow(["MOVIMIENTOS DE ARQUEO EN EL PERIODO"]);
  pushRow(["Fecha", "Supervisor", "Tipo", "Cantidad", "Notas"]);
  for (const m of data.ledger.auditMovements ?? data.ledger.periodMovements) {
    const baseType = TIPO_MOVIMIENTO_STOCK_LABELS[m.tipo_movimiento] ?? m.tipo_movimiento;
    const recipientTag =
      m.tipo_movimiento === "regalo" && m.destinatario_tipo
        ? ` (${GIFT_RECIPIENT_LABELS[m.destinatario_tipo] ?? m.destinatario_tipo})`
        : "";
    const prizeTag = m.premio_id ? ` [Premio: ${m.producto}]` : "";
    pushRow([
      m.created_at,
      data.profilesMap?.get(m.supervisor_id) ?? data.supervisorNombre,
      `${baseType}${recipientTag}${prizeTag}`,
      m.cantidad,
      m.notas ?? (m.pedido_id ? `Pedido ${m.pedido_id}` : ""),
    ]);
  }

  return `\uFEFF${lines.join("\r\n")}`;
}

export function openWarehouseAuditPrintWindow(html: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const frameWindow = iframe.contentWindow;
    const doc = frameWindow?.document;
    if (!frameWindow || !doc) {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    };

    try {
      frameWindow.addEventListener("afterprint", cleanup, { once: true });
    } catch {
      // Ignore if afterprint is unsupported
    }

    setTimeout(() => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch {
        window.print();
      }
    }, 100);

    setTimeout(cleanup, 60_000);
    return true;
  } catch {
    return false;
  }
}

export function downloadWarehouseAuditCsv(csv: string, fileName: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
