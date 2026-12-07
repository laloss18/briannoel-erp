import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const AUDITED_TYPOGRAPHY_FILES = [
  // UI Primitives
  "components/ui/status-banner.tsx",
  "components/ui/id-chip.tsx",
  "components/ui/contact-actions.tsx",
  "components/ui/badge.tsx",

  // Grupo A: Auth y Shell
  "app/(auth)/login/page.tsx",
  "app/(auth)/recuperar/page.tsx",
  "app/(app)/perfil/page.tsx",
  "app/(app)/usuarios/page.tsx",
  "components/app/app-shell.tsx",
  "components/app/floating-action-button.tsx",
  "components/app/header.tsx",
  "components/app/mobile-drawer-nav.tsx",
  "components/app/offline-badge.tsx",
  "components/app/providers.tsx",
  "components/app/role-guard.tsx",
  "components/app/service-worker-register.tsx",
  "components/app/side-nav.tsx",
  "components/exchange-rate/exchange-rate-modal.tsx",
  "components/exchange-rate/index.ts",
  "components/sync/sync-status-drawer.tsx",
  "components/users/user-form-drawer.tsx",
  "components/users/credentials-copy-card.tsx",

  // Grupo B: Dashboard, KPIs, Stock
  "app/(app)/page.tsx",
  "app/(app)/kpis/page.tsx",
  "app/(app)/stock/page.tsx",
  "components/kpis/actionable-alerts.tsx",
  "components/kpis/aging-debt-chart.tsx",
  "components/kpis/channel-breakdown-card.tsx",
  "components/kpis/cohort-analysis-table.tsx",
  "components/kpis/cohort-summary-blocks.tsx",
  "components/kpis/executive-summary-card.tsx",
  "components/kpis/expiration-projection-card.tsx",
  "components/kpis/kpi-summary-card.tsx",
  "components/kpis/my-performance-section.tsx",
  "components/kpis/overdue-by-zone-card.tsx",
  "components/kpis/promoter-default-card.tsx",
  "components/kpis/upcoming-expirations-card.tsx",

  // Grupo C: Pedidos y Clientes
  "app/(app)/pedidos/page.tsx",
  "app/(app)/pedidos/nuevo/page.tsx",
  "app/(app)/pedidos/[id]/page.tsx",
  "app/(app)/pedidos/[id]/editar/page.tsx",
  "app/(app)/clientes/page.tsx",
  "app/(app)/clientes/nuevo/page.tsx",
  "app/(app)/clientes/[id]/page.tsx",
  "app/(app)/clientes/[id]/editar/page.tsx",
  "components/orders/assign-portfolio-modal.tsx",
  "components/orders/build-order-menu.ts",
  "components/orders/customer-quick-selector.tsx",
  "components/orders/modals/assign-collector-modal.tsx",
  "components/orders/modals/manual-close-order-modal.tsx",
  "components/orders/modals/order-return-modal.tsx",
  "components/orders/order-action-modals.tsx",
  "components/orders/order-card-menu.tsx",
  "components/orders/order-card.tsx",
  "components/orders/order-condition-chips.tsx",
  "components/orders/order-financial-summary-card.tsx",
  "components/orders/order-info-header.tsx",
  "components/orders/order-line-editor-sheet.tsx",
  "components/orders/order-live-totals.tsx",
  "components/orders/order-payments-list.tsx",
  "components/orders/portfolio-assignment-bar.tsx",
  "components/customers/credit-score-ring.tsx",
  "components/customers/customer-card.tsx",
  "components/customers/customer-form.tsx",
  "components/customers/customer-info-header.tsx",
  "components/customers/location-input.tsx",
  "components/customers/photo-input.tsx",

  // Grupo D: Cobros, Tesorería y Nóminas
  "app/(app)/cobros/page.tsx",
  "app/(app)/flujo-efectivo/page.tsx",
  "app/(app)/nominas/page.tsx",
  "components/payments/batch-reconciliation-bar.tsx",
  "components/payments/batch-verification-modal.tsx",
  "components/payments/cash-close-summary.tsx",
  "components/payments/payment-card.tsx",
  "components/payments/payment-form.tsx",
  "components/payments/portfolio-pdf-modal.tsx",
  "components/payments/receipt-modal.tsx",
  "components/payroll/advance-card.tsx",
  "components/payroll/advance-modal.tsx",
  "components/payroll/compensation-config-modal.tsx",
  "components/payroll/new-period-modal.tsx",
  "components/payroll/payout-modal.tsx",
  "components/payroll/payroll-kpi-cards.tsx",
  "components/payroll/payroll-staff-list.tsx",
  "components/payroll/paystub-modal.tsx",
  "components/payroll/period-detail-modal.tsx",
  "components/payroll/self-service-payroll-view.tsx",
  "components/payroll/staff-compensation-card.tsx",
  "components/cashflow/account-balances-cards.tsx",
  "components/cashflow/account-detail-drawer.tsx",
  "components/cashflow/account-modal.tsx",
  "components/cashflow/cash-movement-card.tsx",
  "components/cashflow/categories-manager-modal.tsx",
  "components/cashflow/credit-payment-plan-card.tsx",
  "components/cashflow/expense-form.tsx",
  "components/cashflow/movement-detail-drawer.tsx",
  "components/cashflow/movement-list.tsx",
  "components/cashflow/new-expense-modal.tsx",
  "components/cashflow/pending-commitments-banner.tsx",
  "components/cashflow/transfer-modal.tsx",

  // Grupo E: Configuración y Catálogos
  "app/(app)/productos/page.tsx",
  "app/(app)/ajustes/page.tsx",
  "app/(app)/zonas/page.tsx",
];

const HEX_ALLOWLIST = new Set([
  "app/layout.tsx",
  "app/manifest.ts",
]);

function collectUiFiles(dir: string): string[] {
  const root = resolve(process.cwd(), dir);
  const results: string[] = [];

  for (const entry of readdirSync(root)) {
    const full = join(root, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectUiFiles(relative(process.cwd(), full)));
    } else if (entry.endsWith(".tsx") || entry.endsWith(".ts")) {
      results.push(relative(process.cwd(), full).replace(/\\/g, "/"));
    }
  }
  return results;
}

const ALL_UI_FILES = [...collectUiFiles("components"), ...collectUiFiles("app")];

describe("Brand Manual & Design System Guardrails (DESIGN.md)", () => {
  it.each(AUDITED_TYPOGRAPHY_FILES)(
    "file %s respects the typography floor (>= 12px)",
    (relPath) => {
      const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
      const match = content.match(/text-\[(9|10|11)px\]/g);
      expect(
        match,
        `Found sub-12px font sizes (${match?.join(", ")}) in ${relPath}`,
      ).toBeNull();
    },
  );

  it("enforces Light-Only High Solar Contrast policy (zero dark: classes)", () => {
    const violations: string[] = [];
    for (const relPath of ALL_UI_FILES) {
      const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
      const match = content.match(/\bdark:[^\s"'`\}]+/g);
      if (match) {
        violations.push(`${relPath}: ${match.join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("enforces Strict 4-Weight Typography policy (zero font-black / thin / light)", () => {
    const violations: string[] = [];
    for (const relPath of ALL_UI_FILES) {
      const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
      const match = content.match(/\bfont-(?:black|thin|extralight|light)\b/g);
      if (match) {
        violations.push(`${relPath}: ${match.join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("enforces Semantic Color Tokens (zero raw Tailwind palette shades)", () => {
    const rawColorRegex =
      /\b(?:text|bg|border|ring|divide|from|to|via)-(?:slate|gray|zinc|neutral|stone|blue|indigo|sky|cyan|emerald|green|teal|red|rose|amber|yellow|orange|purple|violet|fuchsia|pink)-\d+(?:\/\d+)?\b/g;
    const violations: string[] = [];
    for (const relPath of ALL_UI_FILES) {
      const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
      const match = content.match(rawColorRegex);
      if (match) {
        violations.push(`${relPath}: ${match.join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("forbids raw hex literals in UI components and pages", () => {
    const violations: string[] = [];
    for (const relPath of ALL_UI_FILES) {
      if (HEX_ALLOWLIST.has(relPath)) continue;
      const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
      const match = content.match(/#[0-9a-fA-F]{3,6}\b/g);
      if (match) {
        violations.push(`${relPath}: ${match.join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
