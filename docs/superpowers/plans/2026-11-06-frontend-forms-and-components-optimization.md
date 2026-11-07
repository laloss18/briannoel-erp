# Modern Mobile & Fintech Ergonomic Layouts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the ERP frontend from traditional desktop-style vertical forms into modern, compact, high-density mobile PWA layouts inspired by leading fintech apps (Rial/Revolut/CashApp): hero numeric displays, horizontal attribute chip carousels, paired inline tiles, integrated numeric keypads in the thumb zone, and drawer pickers.

**Architecture:** 
- **Fintech Data-Entry Pattern:** Adopt the compact interaction model (Hero amount + Currency capsule + Context pills + Horizontal attribute chips + Integrated tactile keypad) across all financial and operational workflows.
- **High-Density Compact Tiles:** Replace monolithic vertical `<label><input>` stacks with paired inline tiles (e.g. Document Type + Number, Zone + Credit Limit, Phone + WhatsApp quick actions).
- **Drawer Pickers over Page Bloat:** Auxiliary data (categories, accounts, dates, payment methods, GPS adjustments) are selected via lightweight Bottom Sheets with $\ge 48$px targets rather than expanding the main viewport.
- **Thumb-Zone Optimization:** Crucial triggers and primary confirms are anchored in the bottom 40% of the viewport with zero-delay tactile response (`active:scale-95`).

**Tech Stack:** Next.js 16.4.3 (App Router), React 19.3.1, Tailwind CSS v4, Lucide React, Vitest, React Testing Library.

**Spec:** [`docs/product/UX_Design_Brief.md`](../../product/UX_Design_Brief.md), [`docs/decisions/DECISIONES.md`](../../decisions/DECISIONES.md), and modern fintech design patterns.

## Global Constraints

- **Anti-Monolith Form Rule:** Strictly avoid single-purpose vertical scrolling forms with multiple stacked labels. Use horizontal grouping, capsule toggles, and attribute chip rows.
- **Mobile Touch Floor:** All interactive targets, pills, chips, and keypad buttons must have a touch footprint of at least $44\times44$px (optimally 48px).
- **No-Hover Doctrine:** No functionality may rely on hover; all tactile actions use `active:scale-[0.97]` and visible state markers.
- **Fintech Component Primitives:** Clean rounded shapes (`rounded-2xl`, `rounded-3xl`), soft neutral surface colors (`bg-surface-muted`, `bg-surface`), and high-contrast typography.
- **Spanish UI & Server-Authority:** Labels and user-facing copy remain in plain Venezuelan Spanish; monetary totals conform to ADR-26 (IVA included) and ADR-36 (editable unit price).
- **Zero Regression Policy:** All 352 unit tests and TypeScript checks must pass on every task.

## Review Focus

1. **Information Density & Screen Fitting:** Forms must display their core fields and primary action within the visible viewport on standard mobile screens ($\ge 375\times 667$px) without requiring endless vertical scrolling.
2. **Horizontal Attribute Chips with Bottom Sheets:** Tap-to-pick chips (`[ 📅 Hoy ]`, `[ 🏷 Categoría ]`, `[ 📍 Zona ]`, `[ 🏦 Banco ]`) must open smooth Bottom Sheet drawers anchored to the thumb zone.
3. **Hero Display Fluidity:** Hero numbers (`$ 0.00` / `Bs 0,00`) must automatically scale down for large numbers without horizontal clipping or wrapping.
4. **Keypad Responsiveness:** The integrated numeric keypad must handle rapid taps without delay (`touch-action: manipulation`, active feedback).
5. **Dual Currency Sync:** Toggling between USD and VES must instantly convert and reflect equivalent amounts using the active exchange rate.

---

## Task Structure

### Task 1: Modern Mobile Primitives (`CapsuleToggle`, `AttributeChipRow`, `CompactFieldRow`, `NumericKeypad`, `SheetDrawer`)

**Files:**
- Create / Modify: `components/ui/capsule-toggle.tsx`
- Create / Modify: `components/ui/attribute-chip-row.tsx`
- Create / Modify: `components/ui/compact-field-row.tsx`
- Modify: `components/ui/numeric-keypad.tsx`
- Modify: `components/ui/sheet-drawer.tsx`
- Test: `tests/unit/components/ui/capsule-toggle.test.tsx`
- Test: `tests/unit/components/ui/compact-field-row.test.tsx`
- Test: `tests/unit/components/ui/numeric-keypad.test.tsx`

**Steps:**
- [ ] Write failing unit test for `CapsuleToggle` asserting:
  - Renders options as a compact sliding pill toggle (e.g. `Bs Bolívares` vs `$ Dólares`).
  - Minimum 44px tap target with smooth animated indicator and keyboard accessibility.
- [ ] Implement `CapsuleToggle` in `components/ui/capsule-toggle.tsx`.
- [ ] Write failing unit test for `AttributeChipRow` asserting:
  - Horizontal scrolling row of interactive attribute chips with leading icons (`📅 Fecha`, `🏷 Categoría`, `📍 Ubicación`).
  - Active/selected states with clear badges and tap handlers opening bottom drawers.
- [ ] Implement `AttributeChipRow` in `components/ui/attribute-chip-row.tsx`.
- [ ] Write failing unit test for `CompactFieldRow` asserting:
  - Horizontal card layout: persistent label on left, value/input on right (`Descripción | Tu egreso`).
- [ ] Implement `CompactFieldRow` in `components/ui/compact-field-row.tsx`.
- [ ] Refine `NumericKeypad` in `components/ui/numeric-keypad.tsx`:
  - 4 columns: `1 2 3 C`, `4 5 6 [✓]`, `7 8 9`, `00 0 ⌫`.
  - Support green confirmation button `[ ✓ ]` with tactile `active:scale-95`.
- [ ] Run tests to verify pass: `npx vitest run tests/unit/components/ui/`.
- [ ] Commit: `git commit -m "feat(ui): add modern fintech mobile primitives (CapsuleToggle, AttributeChipRow, CompactFieldRow, NumericKeypad)"`.

---

### Task 2: Flujo de Efectivo & Cajas (Direct Replica of Fintech Reference)

**Files:**
- Modify: `components/cashflow/new-expense-modal.tsx`
- Modify: `components/cashflow/account-modal.tsx`
- Modify: `components/cashflow/transfer-modal.tsx`
- Modify: `components/cashflow/payable-modal.tsx`
- Test: `tests/unit/components/cashflow/new-expense-modal.test.tsx`
- Test: `tests/unit/components/cashflow/payable-modal.test.tsx`

**Steps:**
- [ ] Write failing test in `tests/unit/components/cashflow/new-expense-modal.test.tsx` asserting:
  - Header: Back button `<` + Movement type pill `[ ⬇ Egreso ⌵ ]` (with color icon).
  - Currency Capsule: `[ Bs Bolívares | $ Dólares ]`.
  - Hero Amount: Giant typography (`Bs 0,00` / `$ 0.00`).
  - Account pill: `[ 💼 Selecciona una cuenta ⌵ ]` opening account drawer.
  - Description row: Compact horizontal card (`Descripción | Tu egreso`).
  - Attribute chips: `[ 📅 Hoy ] [ 🏷 Categoría ] [ 🔖 Plantilla ]`.
  - Integrated keypad with direct green confirmation check `[ ✓ ]`.
- [ ] Refactor `new-expense-modal.tsx`, `account-modal.tsx`, `transfer-modal.tsx`, and `payable-modal.tsx`.
- [ ] Run cashflow tests: `npx vitest run tests/unit/components/cashflow/`.
- [ ] Commit: `git commit -m "refactor(cashflow): align all cashflow modals with fintech hero and keypad layout"`.

---

### Task 3: Fintech Payment & Collection Entry Flow (`components/payments/payment-form.tsx`)

**Files:**
- Modify: `components/payments/payment-form.tsx`
- Modify: `components/payments/receipt-modal.tsx`
- Test: `tests/unit/components/payments/payment-form.test.tsx`

**Steps:**
- [ ] Write failing test in `tests/unit/components/payments/payment-form.test.tsx` verifying:
  - Header displays customer summary and debt badge.
  - Currency capsule switcher (`$ Dólares` / `Bs Bolívares`).
  - Giant hero display for payment amount.
  - Payment method selector renders as attribute chips (`💵 Efectivo`, `📱 Pago Móvil`, `🏦 Transferencia`, `👛 Saldo a Favor`).
  - When Pago Móvil or Transferencia is active, bank selector and reference number appear as a compact dual-tile.
  - Integrated keypad operates change assistant calculations with instant visual feedback.
- [ ] Refactor `components/payments/payment-form.tsx`.
- [ ] Run tests to verify pass: `npx vitest run tests/unit/components/payments/payment-form.test.tsx`.
- [ ] Commit: `git commit -m "refactor(payments): modernize payment entry with fintech hero display and attribute chips"`.

---

### Task 4: Streamlined Order Creation & Multi-Product Flow (`pedidos/nuevo`)

**Files:**
- Modify: `app/(app)/pedidos/nuevo/page.tsx`
- Modify: `components/orders/customer-quick-selector.tsx`
- Modify: `components/orders/order-condition-chips.tsx`
- Modify: `components/orders/order-products-section.tsx`
- Modify: `components/orders/order-live-totals.tsx`
- Test: `tests/unit/pages/new-order-page.test.tsx`

**Steps:**
- [ ] Write failing test in `tests/unit/pages/new-order-page.test.tsx` asserting:
  - Customer selection rendered as an elegant top pill with instant drawer search.
  - Commercial conditions (Type of sale, IVA, Credit Days, Discount) in a horizontal chip carousel (`[ 🏷️ Contado 3d ⌵ ] [ 📊 IVA 16% ⌵ ] [ ✂️ 0% Desc ⌵ ]`).
  - Multi-product items display as compact cards with price badges and ergonomic circular stepper buttons (`[-] 50 [+]`) with quick keypad on tap.
  - Pinned bottom bar shows live dual-currency totals and large primary dispatch button.
- [ ] Refactor order creation components.
- [ ] Run test to verify pass: `npx vitest run tests/unit/pages/new-order-page.test.tsx`.
- [ ] Commit: `git commit -m "refactor(orders): convert order creation into compact fintech flow with horizontal condition chips"`.

---

### Task 5: High-Density Customer Onboarding & Edit Layout (`customer-form.tsx`)

**Files:**
- Modify: `components/customers/customer-form.tsx`
- Modify: `components/customers/location-input.tsx`
- Modify: `components/customers/photo-input.tsx`
- Test: `tests/unit/components/customers/customer-form.test.tsx`

**Steps:**
- [ ] Write failing test in `tests/unit/components/customers/customer-form.test.tsx` asserting:
  - Document type and number are integrated into a single horizontal tile (`[ V ⌵ ] [ 12345678 ]`).
  - Customer name and phone use clean compact rows with direct dial/WhatsApp action buttons.
  - Location and Photos are represented as interactive status chips (`📍 GPS Automático (Ajustar)` and `📷 Fotos (2 cargadas)`) opening bottom drawer pickers.
  - Sticky bottom confirm button is positioned in the thumb zone.
- [ ] Refactor `customer-form.tsx` and subcomponents.
- [ ] Run test to verify pass: `npx vitest run tests/unit/components/customers/customer-form.test.tsx`.
- [ ] Commit: `git commit -m "refactor(customers): compress customer onboarding into high-density modern mobile tiles"`.

---

### Task 6: Global Verification & Regression Gate

**Files:**
- Test: Full Vitest suite (`tests/unit/**/*.test.ts*`)
- Test: Playwright E2E suites (`e2e/journeys/*.spec.ts`, `e2e/views/*.spec.ts`)

**Steps:**
- [ ] Run `npm run typecheck` to confirm 0 TypeScript issues.
- [ ] Run `npm run lint` to confirm 0 ESLint warnings or errors.
- [ ] Run `npm test -- --run` to ensure all 352+ unit tests pass.
- [ ] Run `npm run test:e2e:journeys` for Playwright validation.
- [ ] Run `npm run build` to verify production bundle.
- [ ] Commit: `git commit -m "chore(ui): finalize modern fintech layout overhaul across the ERP"`.
