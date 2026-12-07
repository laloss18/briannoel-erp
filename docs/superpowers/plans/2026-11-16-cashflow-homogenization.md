# Cashflow Module UI/UX Homogenization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Homogenize 100% of the Cashflow module (`app/(app)/mas/flujo-efectivo/page.tsx` and all 16 components in `components/cashflow/`) to comply with `DESIGN.md`, `emil-design-eng`, and `ux-heuristics`, preserving all existing workflows and data contracts.

**Architecture:** Three sequential phases: (1) Main view, balance cards, movement ledger, drawers, and payables section; (2) Monolithic forms (`supplier-payment-modal.tsx` to Fintech Hero + Keypad; `account-modal.tsx`, `supplier-modal.tsx`, `categories-manager-modal.tsx`, `movement-review-modal.tsx` to `CompactFieldRow` + `AttributeChipRow` + `<Badge>` + `<Button>`); (3) Polish pass on existing Fintech modals (`expense-form.tsx`, `transfer-modal.tsx`, `refund-modal.tsx`, `payable-modal.tsx`) to eliminate ad-hoc badges/buttons and `transition-all`.

**Tech Stack:** Next.js 16.4.3, React 19.3.1, Tailwind CSS v4, `components/ui/*` primitives, Vitest + React Testing Library.

**Spec:** [DESIGN.md](../../../DESIGN.md)

## Global Constraints
- Touch targets `>= 44px` on all interactive buttons, pills, and toggles (`<Button size="sm" | "md">`, `<Pill>`, `<CapsuleToggle>`).
- Zero ad-hoc status/category `<span>` pills — always `<Badge tone="..." size="sm" | "md">`.
- Zero `transition-all` — use targeted `transition-colors` / `transition-transform` with `active:scale-[0.98]`.
- Preserve all existing `useCashFlowPage` callbacks, form validation, and `tests/unit/components/cashflow/*` + `tests/unit/pages/cashflow-page.test.tsx` contracts.

---

### Phase 1: Main View, Cards, Ledger & Drawers
- [ ] **Task 1.1:** `app/(app)/mas/flujo-efectivo/page.tsx` — Replace ad-hoc `h-9` buttons with `<Button size="sm">` (`>= 44px`), replace ad-hoc sub-tabs with `<CapsuleToggle>` + `<Badge>`, replace remaining raw `<button>` in filter chip with `<Pill>`/`<Button>`.
- [ ] **Task 1.2:** `account-balances-cards.tsx`, `cash-movement-card.tsx`, `movement-list.tsx`, `payables-section.tsx` — Replace ad-hoc status/type `<span>` pills with `<Badge>`, replace raw `<button>` action triggers with `<Button>`/`<Pill>`, refine `transition-transform duration-150 ease-out`.
- [ ] **Task 1.3:** `account-detail-drawer.tsx`, `movement-detail-drawer.tsx` — Replace ad-hoc `<span>` status/type pills with `<Badge>` and standardize detail rows with `<CompactFieldRow>` where applicable.

### Phase 2: Monolithic Modals -> Fintech & Compact Patterns
- [ ] **Task 2.1:** `supplier-payment-modal.tsx` — Refactor to Fintech Hero + Keypad (`<CapsuleToggle>` USD/VES, `<HeroAmountDisplay>`, `<Pill>` account selector, `<AttributeChipRow>` for fecha/referencia/notas + `<SheetDrawer>`, `<NumericKeypad layout="fintech">`).
- [ ] **Task 2.2:** `account-modal.tsx` — Refactor stacked vertical fields into `<CompactFieldRow>` + `<CapsuleToggle>` (USD/VES) + `<AttributeChipRow>` + `<Badge>` + `<NumericKeypad>`/`<SheetDrawer>` for initial balance when creating, preserving all edit/audit behavior and `account-modal.test.tsx`.
- [ ] **Task 2.3:** `supplier-modal.tsx`, `categories-manager-modal.tsx`, `movement-review-modal.tsx` — Refactor to `<CompactFieldRow>`, `<Badge>`, `<Button size="sm" | "md">`, `<CapsuleToggle>` (Ingreso/Egreso in categories), preserving `categories-manager-modal.test.tsx` and `supplier-modal.test.tsx`.

### Phase 3: Polish Existing Fintech Modals & Full Verification
- [ ] **Task 3.1:** Audit `expense-form.tsx`, `transfer-modal.tsx`, `refund-modal.tsx`, `payable-modal.tsx` — Replace ad-hoc `<span>` badges with `<Badge>`, replace `transition-all` with targeted transitions, and ensure `>= 44px` on interactive rows.
- [ ] **Task 3.2:** Run `npx vitest run tests/unit/components/cashflow tests/unit/pages/cashflow-page.test.tsx tests/unit/style-guard.test.ts`, `npm run lint`, `npm run build`, and `npm run typecheck`.
