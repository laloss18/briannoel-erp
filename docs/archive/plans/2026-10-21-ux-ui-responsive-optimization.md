# UX/UI & Responsive Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the Briannoel ERP PWA interface into an intuitive, visually stunning, fluid, and fully responsive experience (mobile-first for non-technical field sales workers, expansive desktop view for supervisors/owners) with unmistakable offline-first clarity.

**Architecture:** Component-driven refactoring leveraging Tailwind CSS v4 design tokens, adaptive responsive containers (mobile single-column / desktop multi-column grids and data tables), ergonomic touch primitives (Norman design affordances, touch targets >= 44x44px), mobile bottom-sheets / desktop modals, and Emil Kowalski style microinteractions.

**Tech Stack:** Next.js 16.3 (App Router), React 19, Tailwind CSS v4, Lucide React, Vitest, Testing Library, Playwright.

**Spec:** `docs/UX_Design_Brief.md`, `docs/PRD.md`, `docs/DECISIONES.md`

## Global Constraints

- **Mobile-first primary (375px) + Desktop scaling (1024px+):** Every screen must work effortlessly on low-end Android/iOS in route, while scaling gracefully to widescreen desktop displays without constrained squished layouts.
- **Offline-first visibility:** Clear, persistent, reassuring connectivity banner in plain Spanish. Non-technical users must know at a glance if changes are saved locally and when they will synchronize.
- **Non-expert UX (Norman principles):** Single primary objective per viewport, big recognizable buttons with icon + plain text, zero hidden gestures, instant tactile feedback, and friendly validation in plain business terminology.
- **Touch target minimum:** All interactive buttons, chips, links, and form fields must measure at least 44x44px on mobile devices.
- **Moneda referencial USD:** Precios y deudas en USD con tasa referencial visible; promotores nunca ven montos de cobro ni KPIs.
- **No breaking changes:** Preserve all business rules, role permissions, test suites, and data provider contracts.

## Review Focus

1. **Mobile thumb ergonomics:** Primary actions (Capturar, Vender, Cobrar, Filtrar) must be easily reachable with one hand at the bottom of the screen on mobile devices.
2. **Desktop widescreen utilization:** Dashboards, analytics (/kpis), customer lists, and orders must expand beyond the previous narrow `max-w-3xl` constraint to dynamic responsive widths (`max-w-7xl` or fluid) on screens >= 1024px.
3. **Form input zoom prevention:** All input elements must use text-base (16px) or equivalent to prevent auto-zooming on mobile Safari and Android Chrome.
4. **Offline state confidence:** Transitioning offline must not show frightening technical alerts, but clear indicators: "Guardado en el teléfono — se sincronizará al tener señal".
5. **Accessibility & contrast:** All text on color backgrounds must meet WCAG AA contrast (>= 4.5:1 for body text, >= 3:1 for large headers and badges).

---

### Task 1: Design System Primitives & Microinteractions Foundation

**Files:**
- Modify: `app/globals.css`
- Modify: `components/ui/button.tsx`
- Modify: `components/ui/card.tsx`
- Modify: `components/ui/badge.tsx`
- Modify: `components/ui/input.tsx`
- Test: `components/ui/button.test.tsx` (create)

**Interfaces:**
- Consumes: Tailwind CSS v4 `@theme` tokens in `app/globals.css`.
- Produces: Enhanced UI primitives with haptic-like active scales (`active:scale-[0.98]`), spring transitions, touch target assurances (min 44px on mobile), and accessible focus rings.

- [ ] **Step 1: Write test for Button touch target and responsive sizing**

Create `components/ui/button.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button component", () => {
  it("renders with minimum touch target height on mobile", () => {
    render(<Button>Guardar pedido</Button>);
    const button = screen.getByRole("button", { name: /guardar pedido/i });
    expect(button.className).toContain("min-h-");
    expect(button.className).toContain("rounded-");
  });

  it("supports fullWidth prop for mobile-friendly actions", () => {
    render(<Button fullWidth>Confirmar entrega</Button>);
    const button = screen.getByRole("button", { name: /confirmar entrega/i });
    expect(button.className).toContain("w-full");
  });
});
```

- [ ] **Step 2: Run test to verify it executes**

Run: `npm test components/ui/button.test.tsx`
Expected: PASS or minor failure depending on existing classes.

- [ ] **Step 3: Enhance `app/globals.css` with responsive utilities and refined elevation**

Add smooth active feedback, mobile safe-area utilities, touch manipulation, and responsive container helpers in `app/globals.css`.

- [ ] **Step 4: Refactor Button, Card, Badge, and Input for responsive tactile feedback**

Update `components/ui/button.tsx`, `card.tsx`, `badge.tsx`, and `input.tsx` ensuring:
- Inputs have min 48px height, 16px font size, clean focus rings.
- Cards have soft ambient shadows and rounded corners without hard visual borders.
- Badges have high-contrast text and recognizable status icons.

- [ ] **Step 5: Run tests and verify**

Run: `npm test components/ui/button.test.tsx`
Expected: PASS

---

### Task 2: Responsive AppShell, Navigation & Offline Banner

**Files:**
- Modify: `components/app/app-shell.tsx`
- Modify: `components/app/bottom-nav.tsx`
- Modify: `components/app/side-nav.tsx`
- Modify: `components/app/offline-badge.tsx`
- Modify: `components/app/header.tsx`
- Test: `components/app/bottom-nav.test.tsx` (create)

**Interfaces:**
- Consumes: `useSession`, `usePathname`, `navForRole`.
- Produces: Adaptive layout shell that scales from 375px mobile (floating bottom navigation + sticky header) to widescreen desktop (sidebar navigation + full-width fluid container option).

- [ ] **Step 1: Write test for BottomNav role items and active indicators**

Create `components/app/bottom-nav.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BottomNav } from "./bottom-nav";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "promotor" },
    ready: true,
  }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/pedidos",
}));

describe("BottomNav component", () => {
  it("renders mobile navigation items for the current role", () => {
    render(<BottomNav />);
    expect(screen.getByRole("navigation")).toBeInTheDocument();
    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(screen.getByText("Pedidos")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it executes**

Run: `npm test components/app/bottom-nav.test.tsx`
Expected: PASS

- [ ] **Step 3: Refactor `AppShell` for adaptive width**

Update `components/app/app-shell.tsx`:
Replace hardcoded `max-w-3xl` with a responsive wrapper that allows `max-w-7xl` on desktop for data-dense views (kpis, pedidos, clientes) while maintaining readability and comfortable padding.

- [ ] **Step 4: Refactor `BottomNav` and `SideNav`**

Enhance `components/app/bottom-nav.tsx` with:
- Safe-area inset bottom padding.
- Thumb-friendly height (min 56px per tab).
- Clear active pill animation with icon + label.

Enhance `components/app/side-nav.tsx` with:
- Sticky desktop sidebar with modern branding.
- Role pill and quick-access profile trigger.

- [ ] **Step 5: Enhance `OfflineBadge` & `AppHeader`**

Update `components/app/offline-badge.tsx` and `components/app/header.tsx`:
- Show unmistakable connection pill (Verde: "Conectado", Ámbar/Gris: "Sin conexión (guardando local)").
- Interactive tap to show sync status modal or tooltip explaining how offline mode works in plain Spanish.

- [ ] **Step 6: Run tests and verify**

Run: `npm test`
Expected: PASS

---

### Task 3: Adaptive Modal, BottomSheet, EmptyState & PageHeader

**Files:**
- Modify: `components/ui/modal.tsx`
- Modify: `components/ui/empty-state.tsx`
- Modify: `components/ui/page-header.tsx`
- Test: `components/ui/modal.test.tsx` (create)

**Interfaces:**
- Consumes: Modal props (`open`, `titulo`, `onClose`, `children`).
- Produces: Responsive dialog that acts as a slide-up bottom sheet on mobile screens (easy thumb interaction) and a centered modal dialog with backdrop blur on desktop.

- [ ] **Step 1: Write test for Modal rendering and accessibility**

Create `components/ui/modal.test.tsx`:
```tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Modal } from "./modal";

describe("Modal component", () => {
  it("renders title and content when open", () => {
    render(
      <Modal open={true} titulo="Filtros avanzados" onClose={vi.fn()}>
        <p>Contenido de prueba</p>
      </Modal>
    );
    expect(screen.getByText("Filtros avanzados")).toBeInTheDocument();
    expect(screen.getByText("Contenido de prueba")).toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", () => {
    const handleClose = vi.fn();
    render(
      <Modal open={true} titulo="Filtros" onClose={handleClose}>
        <p>Test</p>
      </Modal>
    );
    const closeBtn = screen.getByLabelText(/cerrar/i);
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npm test components/ui/modal.test.tsx`
Expected: PASS

- [ ] **Step 3: Implement Mobile Bottom Sheet / Desktop Modal**

Update `components/ui/modal.tsx`:
- On `< md`: Render as a slide-up bottom sheet with rounded top corners (`rounded-t-[28px]`), max-h-[85dvh], swipe affordance bar, and full-width bottom actions.
- On `>= md`: Render as a centered elevated card with smooth scale-in animation.

- [ ] **Step 4: Enhance EmptyState and PageHeader**

Update `components/ui/empty-state.tsx` and `components/ui/page-header.tsx`:
- EmptyState: Welcoming illustration/icon in soft accent bubble, encouraging headline, and primary CTA.
- PageHeader: Responsive title size, optional action button slot (e.g. "Nuevo Pedido" directly in header on desktop), breadcrumb back navigation on subpages.

- [ ] **Step 5: Run tests and verify**

Run: `npm test`
Expected: PASS

---

### Task 4: Home Dashboard & Quick Actions Optimization

**Files:**
- Modify: `app/(app)/page.tsx`
- Test: `app/(app)/page.test.tsx` (create)

**Interfaces:**
- Consumes: `useSession`, `getDataProvider`, `resumenParaPerfil`.
- Produces: Ergonomic home screen tailored to each role, with prominent daily summary cards, quick 1-tap action buttons, and offline status reassurance.

- [ ] **Step 1: Write test for Home role-based quick actions**

Create `app/(app)/page.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

vi.mock("@/lib/session/session-provider", () => ({
  useSession: () => ({
    user: { id: "u-1", name: "Carlos Promotor", role: "promotor" },
    ready: true,
  }),
}));

vi.mock("@/lib/data", () => ({
  getDataProvider: () => ({
    listClientes: async () => [],
    listPedidos: async () => [],
    listCobros: async () => [],
    listVisitas: async () => [],
  }),
}));

describe("HomePage", () => {
  it("renders greeting and quick action buttons for promotor", async () => {
    render(<HomePage />);
    expect(screen.getByText(/hola, carlos/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify initial state**

Run: `npm test app/(app)/page.test.tsx`
Expected: PASS

- [ ] **Step 3: Refactor Home layout for mobile and desktop**

Update `app/(app)/page.tsx`:
- Mobile: 2-column stats cards with large legible numbers, high-contrast role-based quick actions with primary colored icons and clear labels ("Registrar pedido", "Cobrar factura").
- Desktop: 4-column responsive KPI metric cards, action cards with contextual subtitles, and recent activity overview.

- [ ] **Step 4: Run tests and verify**

Run: `npm test app/(app)/page.test.tsx`
Expected: PASS

---

### Task 5: Clientes Module - Responsive Grid, Visual Cards & Quick Filters

**Files:**
- Modify: `components/clientes/cliente-card.tsx`
- Modify: `app/(app)/clientes/page.tsx`
- Test: `components/clientes/cliente-card.test.tsx` (create or update)

**Interfaces:**
- Consumes: `Cliente`, `Pedido`, `resumenCliente`, `calcularScore`.
- Produces: Responsive client directory (single column mobile cards with 1-tap call/whatsapp actions, dual column grid on desktop, instant search and chip filters).

- [ ] **Step 1: Write test for ClienteCard contact and score affordances**

Create/update `components/clientes/cliente-card.test.tsx`:
Verify that telephone links (`tel:`), status badges, and credit score meters render properly with accessible labels.

- [ ] **Step 2: Run test to verify**

Run: `npm test components/clientes/cliente-card.test.tsx`

- [ ] **Step 3: Refactor `ClienteCard` for field ergonomics**

Update `components/clientes/cliente-card.tsx`:
- Prominent client name and commercial establishment title.
- Direct 1-tap call button (`tel:`) and location indicator.
- Credit score visual tag (Verde / Amarillo / Rojo) with simple text ("Crédito excelente", "Atención requerida").
- Debt status clearly separated with high contrast.

- [ ] **Step 4: Refactor `app/(app)/clientes/page.tsx` for responsive layout**

Update `app/(app)/clientes/page.tsx`:
- Mobile: Sticky search input with clear button, horizontal scrollable filter chips, and full-width card list.
- Desktop: 2-column grid (`grid-cols-1 md:grid-cols-2 gap-3`), persistent sidebar filter bar or floating filter popover, and fast keyboard search shortcuts.

- [ ] **Step 5: Run tests and verify**

Run: `npm test`
Expected: PASS

---

### Task 6: Pedidos Module - Visual Timeline, Actionable Cards & Workflow

**Files:**
- Modify: `components/pedidos/pedido-card.tsx`
- Modify: `app/(app)/pedidos/page.tsx`
- Test: `components/pedidos/pedido-card.test.tsx` (create or update)

**Interfaces:**
- Consumes: `Pedido`, `saldoPendienteUsd`, `esCobrable`, role permissions.
- Produces: Order cards with distinct visual state tags, clear delivery dates, and contextual 1-tap primary action buttons (Aprobar, Entregar, Cobrar).

- [ ] **Step 1: Write test for PedidoCard actions and amounts visibility**

Verify that:
- Promotor role does NOT see amounts (`verMontos: false`), but sees debt status.
- Supervisor/Owner sees amounts and action buttons (Aprobar, Entregar).

- [ ] **Step 2: Run test to verify**

Run: `npm test components/pedidos/`

- [ ] **Step 3: Refactor `PedidoCard`**

Update `components/pedidos/pedido-card.tsx`:
- High-visibility state pill (Captado, Evaluado, Entregado, Pagado).
- Prominent unit quantity ("3 cajas / $45.00").
- Primary button with icon + text ("Cobrar $45", "Marcar Entregado", "Aprobar pedido") measuring >= 46px height.
- Secondary actions neatly grouped in three-dots menu without cluttering the card.

- [ ] **Step 4: Refactor `app/(app)/pedidos/page.tsx`**

Update `app/(app)/pedidos/page.tsx`:
- Mobile: Fast status tabs (Todos, Por cobrar, Entregados), sticky search bar, bottom sheet filters.
- Desktop: Responsive 2-column grid or structured order list, summary counter banner at top.

- [ ] **Step 5: Run tests and verify**

Run: `npm test`
Expected: PASS

---

### Task 7: Cobros & Stock Modules - Safe Field Operations & Quick Entry

**Files:**
- Modify: `app/(app)/cobros/page.tsx`
- Modify: `components/cobros/cobro-form.tsx`
- Modify: `app/(app)/stock/page.tsx`
- Test: `components/cobros/cobro-form.test.tsx` (create)

**Interfaces:**
- Consumes: `Cobro`, `Pedido`, `StockVehiculo`, data providers.
- Produces: Streamlined payment registration with plain-language method selection (Efectivo USD, Pago Móvil VES, Transferencia), clear exchange rate reference, and responsive inventory management.

- [ ] **Step 1: Write test for CobroForm payment calculations**

Create `components/cobros/cobro-form.test.tsx` verifying USD and VES calculations and validation feedback.

- [ ] **Step 2: Run test to verify**

Run: `npm test components/cobros/cobro-form.test.tsx`

- [ ] **Step 3: Refactor `CobroForm` and `CobrosPage`**

Update `components/cobros/cobro-form.tsx` and `app/(app)/cobros/page.tsx`:
- Big touchable payment method selector buttons with clear icons.
- Plain Spanish breakdown: "Monto en dólares", "Equivalente en Bolívares (Tasa del día)".
- Clear success celebration feedback ("¡Cobro registrado con éxito!").
- Desktop: 2-column layout for collection history and pending debts.

- [ ] **Step 4: Refactor `StockPage`**

Update `app/(app)/stock/page.tsx`:
- Visual inventory card showing current units loaded in vehicle with progress bar (e.g. "85 cajas disponibles").
- Big action buttons: "Cargar stock", "Descargar", "Ajustar".
- Responsive movement history table on desktop with badge indicators.

- [ ] **Step 5: Run tests and verify**

Run: `npm test`
Expected: PASS

---

### Task 8: KPIs & Analytics Desktop Dashboard & Mobile Summary

**Files:**
- Modify: `app/(app)/kpis/page.tsx`
- Modify: `components/kpis/cohort-analysis-table.tsx`
- Modify: `components/kpis/kpi-summary-card.tsx`
- Modify: `components/kpis/actionable-alerts.tsx`
- Test: Existing KPI test suites (`kpis.test.ts`, `cohort-analysis-table.test.tsx`, `kpi-summary-card.test.tsx`)

**Interfaces:**
- Consumes: `calcularBpp`, `calcularAging`, cohort calculation models.
- Produces: Executive dashboard that expands to `max-w-7xl` on desktop with multi-column charts and sticky cohort table, while providing scrollable cards and summary cards on mobile.

- [ ] **Step 1: Run existing KPI test suite before changes**

Run: `npm test components/kpis`
Expected: All 11 tests pass.

- [ ] **Step 2: Refactor `CohortAnalysisTable` and charts for widescreen responsiveness**

Update `components/kpis/cohort-analysis-table.tsx` and `app/(app)/kpis/page.tsx`:
- Unlock widescreen container on desktop (`max-w-7xl`), eliminating horizontal cramped scrollbars on 1080p+ monitors.
- Sticky first column for names/identifiers on mobile table view.
- Dual-column grid for charts on screens >= 1024px.
- Actionable alerts with distinct severity tones (amber for warning, red for critical delay).

- [ ] **Step 3: Run KPI tests to verify zero regressions**

Run: `npm test components/kpis`
Expected: PASS

---

### Task 9: End-to-End Verification, Visual Polish & Accessibility Audit

**Files:**
- Test: `playwright.config.ts`, `e2e/ux-responsive.spec.ts` (create)

**Interfaces:**
- Consumes: Playwright test harness, running dev server.
- Produces: Automated E2E verification of mobile viewport (375x812) and desktop viewport (1440x900), checking navigation, responsive layout, touch targets, and offline simulation.

- [ ] **Step 1: Create responsive E2E test suite**

Create `e2e/ux-responsive.spec.ts`:
- Test mobile viewport (375x812): Verify bottom navigation is visible, touch targets >= 44px, and modal opens as bottom sheet.
- Test desktop viewport (1440x900): Verify sidebar navigation is visible, bottom nav is hidden, and tables use full responsive container width.

- [ ] **Step 2: Run verification commands**

Run in order:
1. `npm run lint`
2. `npm run build`
3. `npm run typecheck`
4. `npm test`

Expected: 0 errors across all verification checks.

- [ ] **Step 3: Final self-review & report**

Verify against all 5 review focus items.
