# Brand Manual & Frontend Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Formalize the Briannoel ERP Brand Manual in `DESIGN.md` and `app/globals.css`, enforce it automatically via `tests/unit/style-guard.test.ts`, and migrate `components/` and `app/` to 100% semantic tokens, light-only high-contrast mode, and a strict 4-weight typography hierarchy.

**Architecture:** `app/globals.css` (`@theme`) serves as the runtime CSS/Tailwind v4 token layer, `DESIGN.md` serves as the human- and AI-readable Brand Manual (structured per `design-md` skill + atomic component specs), and `tests/unit/style-guard.test.ts` acts as an automated regression gate in Vitest.

**Tech Stack:** Next.js 16.4.3, React 19.3.1, Tailwind CSS v4 (`@theme`), Vitest, TypeScript 5.9.3.

**Spec:** [DESIGN.md](../../../DESIGN.md) & [app/globals.css](../../../app/globals.css)

## Global Constraints
- **Light-only (High Solar Contrast):** Zero `dark:` classes anywhere in `components/` or `app/`.
- **Strict 4-Weight Typography:** `font-normal` (400), `font-medium` (500), `font-semibold` (600), `font-bold` (700), plus `font-extrabold` (800) exclusively for Hero Display monetary amounts. Zero `font-black`.
- **Typography Floor:** Minimum `12px` (`text-xs`) in operative UI, except documented micro-labels in `components/ui/badge.tsx` and `components/ui/pill.tsx`.
- **Semantic Colors Only:** Zero raw Tailwind palette colors (`slate`, `gray`, `zinc`, `blue`, `emerald`, `red`, `amber`, `orange`, `green`) and zero raw hex literals (`#...`) in `components/` and `app/` TSX/TS files.

---

### Task 1: Expand Semantic Tokens in `app/globals.css`
- [ ] **Step 1:** Audit any semantic gaps in `app/globals.css` (e.g., `--color-confirm`, `--color-confirm-foreground`, `--color-surface-hover`, `--color-backdrop`, `--color-neutral-soft`).
- [ ] **Step 2:** Add missing semantic tokens in `@theme` inside `app/globals.css` while preserving all existing tokens and `@media print` rules.

### Task 2: Expand `DESIGN.md` into the Complete Brand Manual
- [ ] **Step 1:** Restructure and expand Sections 1–4 of `DESIGN.md` using `design-md` conventions:
  - Visual Theme & Atmosphere (Light-only High Solar Contrast).
  - Complete Semantic Color Palette table (Descriptive Name, Hex, CSS Token, Tailwind Class, Functional Role, Do/Don't).
  - Typography & Strict Weight Hierarchy (`Plus Jakarta Sans` + `Geist Mono`, 4 weights + Hero `800`, 12px floor).
  - Geometry, Radii, Elevation & Print rules.
- [ ] **Step 2:** Preserve and align Sections 5+ (Atomic Components, Anti-Patterns, Fintech Hero + Drawer, UX Heuristics) so `font-black` references become `font-extrabold` and `bg-gray-100`/`bg-blue-100` anti-patterns are explicitly documented.

### Task 3: Migrate `components/` and `app/` to Brand Manual Compliance
- [ ] **Step 1:** Remove all `dark:` classes across `components/` and `app/`.
- [ ] **Step 2:** Replace all `font-black` with `font-extrabold` (Hero amounts) or `font-bold` (headings/KPIs/badges).
- [ ] **Step 3:** Replace raw hex literals (`9` occurrences) and raw Tailwind palette classes (`text-*`, `bg-*`, `border-*`, `ring-*`) across `components/` and `app/` with semantic tokens (`surface`, `surface-muted`, `foreground`, `muted`, `subtle`, `border`, `primary`, `success`, `warning`, `danger`, `info`, `offline`, `aging-*`, `confirm`).

### Task 4: Expand `tests/unit/style-guard.test.ts` & Full Verification
- [ ] **Step 1:** Update `tests/unit/style-guard.test.ts` to scan all `.tsx`/`.ts` files under `components/` and `app/` for:
  - Zero `dark:` classes.
  - Zero `font-black` classes.
  - Zero raw Tailwind color classes (`text-/bg-/border-` with `slate|gray|zinc|blue|emerald|red|amber|orange|green`).
  - Zero raw hex literals in JSX/TSX (excluding documented SVG/chart/PDF data constants if any).
  - Typography floor (`>= 12px`) with explicit allowlist only for `badge.tsx` and `pill.tsx`.
- [ ] **Step 2:** Run `npm test`, `npm run lint`, `npm run build`, and `npm run typecheck` and confirm 100% pass.
