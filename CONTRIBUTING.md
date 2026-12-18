# Contributing to Briannoel ERP

Thank you for contributing to **Briannoel ERP**. This guide outlines the engineering conventions, architectural guardrails, database rules, and verification gates required for every change.

---

## 1. Local Development Prerequisites

- **Node.js** `22+`
- **pnpm** `11+` (overrides are managed in `pnpm-workspace.yaml`)
- **Supabase CLI** (for authoring or testing PostgreSQL migrations)

```bash
pnpm install
cp .env.example .env.local
pnpm run dev
```

For fast local UI/domain development without a Supabase instance, keep `NEXT_PUBLIC_DATA_MODE=mock` in `.env.local`. Before opening a pull request that touches auth, RLS, sync, or API routes, test against a **Staging** Supabase project with `NEXT_PUBLIC_DATA_MODE=supabase`.

---

## 2. Branching & Commit Conventions

- Create feature/fix branches from `main` using descriptive prefixes: `feat/`, `fix/`, `sec/`, `perf/`, `docs/`, `chore/`.
- Write concise **Conventional Commits** (e.g., `feat(orders): block overdue orders for promoters`, `sec(api): enforce zod schemas on admin routes`).
- Never commit `.env.local`, `.env.perf`, credentials, personal emails/phones, or generated Service Worker build artifacts (`public/sw.js*`).

---

## 3. Code & Architectural Conventions

### Language Boundaries
- **Internal code in English:** File names, functions, hooks, React components, TypeScript interfaces, props, and code comments (`components/*`, `lib/*`, `app/api/*`).
- **User-facing UI, routes, roles & DB columns in Spanish:** App routes (`/pedidos`, `/cobros`, `/clientes`, etc.), visible UI copy, role enums (`promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner`), and PostgreSQL `snake_case` columns (`monto_total_usd`, `deuda_estado`, `deleted_at`).

### Architectural Guardrails (Enforced by ESLint)
1. **Pure Domain Layer (`lib/domain/**`):** Must remain 100% pure TypeScript with zero imports from React, Next.js, Supabase, IndexedDB, or `window`.
2. **Production Bundle Isolation:** Never import `@/data/mocks` from `app/`, `components/`, `lib/sync/`, or `lib/data/supabase/`. Production builds (`NEXT_PUBLIC_DATA_MODE=supabase`) alias mock providers to `lib/data/empty-provider.ts` and fail closed if `VERCEL_ENV=production` is misconfigured.
3. **UI Primitives & Ergonomics:** Build interfaces exclusively using primitives in `components/ui/` and semantic design tokens in `app/globals.css`. Maintain `>= 44×44px` touch targets, keyboard accessibility, and explicit `width`/`height` on `<img>` elements.
4. **Server Authority for Money & Permissions:** Never trust client-calculated totals (`monto_total_usd`, `monto_pagado_usd`, `deuda_estado`) or UI-only role checks. Enforce business rules in PostgreSQL RLS, triggers, RPCs, and server API guards (`requireAdminCaller`, `assertSameOriginMutation`, `checkRateLimit`).

---

## 4. Database Migration Rules (`supabase/migrations/`)

Every schema change must be delivered as a numbered, idempotent SQL migration (`0020_description.sql`):

1. **Expand-and-Contract:** Always make migrations backward-compatible with the currently deployed frontend (additive columns with `DEFAULT`/`NULL`, new tables, or new RPCs) before deploying frontend changes that depend on them.
2. **Mandatory RLS:** Every new `public.*` table **must** enable Row-Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) and define explicit `TO authenticated` policies.
3. **Safe Functions:** All `SECURITY DEFINER` or `SECURITY INVOKER` functions must set `SET search_path = ''` and schema-qualify all table references (`public.*`). Revoke `EXECUTE` from `PUBLIC, anon` (and from `authenticated` for internal trigger functions).
4. **Data Types & Soft-Delete:** Use `NUMERIC`/`DECIMAL` for money/rates (never `FLOAT`/`DOUBLE`), `TIMESTAMPTZ` for timestamps, and `deleted_at` soft-deletes (no physical `DELETE` policies on financial tables).
5. **Reproducibility:** Verify migrations apply cleanly from scratch (`0001` through latest) before merging.

---

## 5. Mandatory Pre-PR Verification Checklist

Run all gates locally before opening a pull request:

```bash
pnpm audit --prod --audit-level=high   # 0 critical/high production CVEs
pnpm run typecheck                     # 0 TypeScript errors
pnpm run lint                          # 0 ESLint errors or warnings
pnpm test                              # Vitest unit & security test suite
pnpm run build                         # Clean production Webpack + Serwist build
```

For UI, routing, or offline-sync changes, also run Playwright E2E checks:

```bash
pnpm run test:e2e
```
