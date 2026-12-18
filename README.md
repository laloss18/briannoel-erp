# Briannoel ERP — Offline-First Field Sales & Route Distribution PWA

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-087EA4?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-%5E6.0.3-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.5-38BDF8?logo=tailwindcss)](https://tailwindcss.com/)
[![Serwist PWA](https://img.shields.io/badge/PWA-Serwist-FF6B6B?logo=pwa)](https://serwist.pages.dev/)
[![Supabase](https://img.shields.io/badge/PostgreSQL-Supabase_(32_Tables)-3ECF8E?logo=supabase)](https://supabase.com/)
[![Vitest](https://img.shields.io/badge/Unit_Tests-125_Suites-6E9F18?logo=vitest)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/E2E_Tests-19_Specs-2EAD33?logo=playwright)](https://playwright.dev/)
[![License](https://img.shields.io/badge/License-Proprietary-red)](#license)

> **Enterprise Offline-First Route-to-Market ERP** engineered for field route sales, credit & cash order cycles, vehicle and warehouse inventory logistics, multi-account cashflow treasury, hybrid payroll, and multi-currency debt reconciliation in Venezuela.

---

## Executive Overview

**Briannoel ERP** is an internal, mobile-first Progressive Web Application (PWA) designed to operate reliably in bandwidth-constrained field environments. It orchestrates end-to-end commercial route operations for packaged-goods distribution (base product: *"Galletas Trigo de Oro 90g"*, with an editable catalog in `/productos`):

- **Field Onboarding & Order Pipeline (`/clientes`, `/pedidos`):** Geo-located merchant registration with compressed WebP evidence photos, multi-line order capture, credit/cash pricing rules, supervisor evaluation, delivery confirmation, and vehicle stock deduction.
- **Multi-Currency Reference Engine (`/cobros`, `/ajustes`):** Anchored to **USD as the reference currency** (`monto_total_usd`, `cobros.monto_usd`), featuring a global `$ USD / € EUR` header switcher and dynamic `VES` conversion using active or manual exchange rates.
- **Automated Financial & Credit Controls:**
  - **VAT (IVA) Included:** Tax is built into unit pricing with automatic server-side breakdown.
  - **Cash-to-Credit Auto-Conversion:** Unpaid cash orders automatically convert to 15-day credit terms recalculated at credit pricing after a 3-day grace window.
  - **Single 16% Default Surcharge:** Applied once at 6 days overdue (+21 days from delivery).
  - **Customer Wallet (`saldo_a_favor_usd`):** Overpayments automatically credit the customer's wallet for future deductions.
  - **Manual Residual Closure:** Cent-level write-offs (`$1.00 USD` default threshold, with audited loss override) transition orders cleanly to `cerrado`.
  - **Promoter Overdue Block (`OVERDUE_BALANCE_BLOCKED`):** Promoters are blocked both in the UI (without exposing monetary balances) and by a server-side PostgreSQL trigger from creating orders for customers with overdue debt; supervisors, admins, and owners can authorize exceptions with full audit logging.
- **Supervisor Portfolio Transfers (`/clientes`):** Admins and owners can atomically transfer customers (individually or by zone) between supervisors via `rpc_transfer_customer_portfolio`, granting the receiving supervisor full historical and active visibility over transferred orders and collections.
- **Collections, Cash Close & Offline Route Sheets (`/cobros`):** Daily cash drawer balancing, batch payment reconciliation, and printable offline Route Sheet PDF/CSV exports (protected against CSV Formula Injection and logged in `audit_logs`).
- **Treasury, Hybrid Payroll, Prizes & Warehouse Audits (`/flujo-efectivo`, `/nominas`, `/productos`, `/stock`):** Multi-account cashflow with server-maintained balances, accounts payable (`cuentas_por_pagar`), hybrid commission/base/advance payroll runs, discretionary prize redemptions/concessions, and physical vs. theoretical warehouse stock audits (`arqueos_almacen`).
- **Executive BI & Server-Side KPIs (`/kpis`):** Cohort tables, aging debt analysis, actionable alerts, and server-aggregated `rpc_kpi_summary` combining closed daily snapshots (`kpis_diarios`) with live same-day activity and offline snapshot fallback.

---

## Architecture & Technology Stack

### Core Stack

| Layer | Technology |
|---|---|
| **Framework & Runtime** | Next.js `16.4.6` (App Router, Webpack production build), React `19.3.1`, TypeScript `^6.0.3` (`strict: true`) |
| **Styling & Design System** | Tailwind CSS `v4.3.5`, Editorial Light design tokens (`app/globals.css`), 46 reusable UI primitives (`components/ui/`) |
| **Offline-First & PWA** | Serwist (`@serwist/next`), IndexedDB v3 (`idb` — `briannoel-erp-v1` with layered `synced` + `historial_consultado` + `pending` + `blobs` + `meta`), SWR `MemoryCache` (LRU 150) |
| **Backend & Database** | Supabase PostgreSQL (**32 tables** across migrations `0001`–`0019`), Supabase Auth (with TOTP MFA), Private Storage (`evidencias`), `pg_cron`, RLS on 100% of tables |
| **Security & Validation** | Strict `zod` schemas, Fetch Metadata + Origin CSRF guard, Upstash Redis / bounded in-memory rate limiter, structured JSON logger with automatic PII redaction |
| **Quality & CI/CD** | Vitest (`125` unit suites), Playwright (`19` E2E specs across Desktop Chrome, Pixel 7, iPhone 14 WebKit), ESLint 10, GitHub Actions CI + CodeQL SAST + Dependabot + Daily Encrypted DB Backups |

### High-Level System Architecture

```mermaid
flowchart LR
    subgraph Client["Mobile-First PWA (Browser / Standalone)"]
        UI["Next.js App Router UI<br/>46 UI Primitives + Role-Scoped Views"]
        SW["Serwist Service Worker<br/>CacheFirst: /_next/static/*<br/>NetworkOnly: Auth, API, RSC, Supabase"]
        IDB["IndexedDB v3 (briannoel-erp-v1)<br/>synced (180d + open debts)<br/>historial_consultado (30d TTL)<br/>pending queue + blobs"]
        SYNC["SyncEngine<br/>Keyset Cursor Pagination + LWW CAS<br/>Explicit Column Projections"]
        UI --> IDB
        UI --> SYNC
        SYNC --> IDB
        SW -.-> UI
    end

    subgraph Edge["Next.js Server & Edge Proxy (Vercel)"]
        PROXY["proxy.ts<br/>getUser() Verification, HTTPS 308,<br/>x-request-id, Secure Cookies"]
        API["API Routes<br/>/api/admin/users/*, /api/auth/logout,<br/>/api/health, /api/ready"]
        SEC["Security Layer<br/>HSTS, CSP, COOP/CORP, CSRF,<br/>Zod, Rate Limiter, Redacted JSON Logs"]
        PROXY --> SEC
        API --> SEC
    end

    subgraph Data["Supabase Platform (PostgreSQL + Auth + Storage)"]
        AUTH["Supabase Auth<br/>bcrypt + TOTP MFA (AAL2)<br/>Global Session Revocation"]
        PG["PostgreSQL (32 Tables)<br/>100% RLS + Triggers + Atomic RPCs<br/>Append-Only audit_logs"]
        STG["Private Storage (evidencias)<br/>Signed URLs + MIME/Size Policies"]
    end

    SYNC -->|HTTPS / WSS| PG
    UI -->|HTTPS| PROXY
    API --> AUTH
    API --> PG
    UI -->|Signed URLs| STG
```

### Order Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> captado: Promotor / Supervisor registers order
    captado --> evaluado: Supervisor approves credit & stock
    captado --> cancelado: Rejected with reason
    evaluado --> entregado: Delivery confirmed & vehicle stock deducted
    evaluado --> cancelado: Cancelled prior to delivery
    entregado --> cerrado: Paid in full or manual residual write-off
    entregado --> cancelado: Full return / post-delivery cancellation
```

*(Payment progress is tracked independently via `deuda_estado`: `pendiente`, `pagando`, `vencido`, `pagado`.)*

---

## AI-Accelerated Engineering Workflow

Briannoel ERP was engineered using a **disciplined, AI-accelerated development workflow** designed to combine rapid iteration with production-grade rigor:

- **Plan-First Execution:** Complex multi-layer features (database migrations, offline sync engines, financial calculators, and security hardening) are architected and reviewed as explicit technical plans before implementation.
- **Automated Architectural Guardrails:** Custom ESLint rules (`eslint.config.mjs`) enforce strict separation of concerns—keeping `lib/domain/**` 100% pure (zero UI/Supabase/side-effect imports) and blocking `@/data/mocks` imports anywhere in production app code—while Webpack aliases strip mock providers from `NEXT_PUBLIC_DATA_MODE=supabase` builds.
- **Continuous Verification Loops:** Every change passes static type-checking (`tsc --noEmit`), zero-warning linting (`eslint`), automated unit testing (`vitest`), dependency vulnerability auditing (`pnpm audit --prod`), and production bundle builds (`next build --webpack`).
- **Iterative Security & Performance Audits:** The codebase underwent a comprehensive 6-domain pre-production audit (PWA lifecycle, performance, cybersecurity, database integrity, testing, and operations), driving targeted remediation across Phases 0, 1, 2A, and 2B.

---

## Software Engineering & Cybersecurity Standards Compliance

Briannoel ERP is hardened against **OWASP ASVS**, **PWA Offline Security**, and **PostgreSQL Production** best practices:

| Domain | Implemented Controls | Status |
|---|---|---|
| **Transport & Browser Hardening** | Forced HTTPS 308 redirect, `HSTS` (`max-age=31536000; includeSubDomains; preload`), hardened `Content-Security-Policy` (`object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`, strict `connect-src`), `COOP`, `CORP`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Referrer-Policy` | **Implemented** |
| **Session, CSRF & MFA** | Real `getUser()` verification in `proxy.ts`, `Secure` + `SameSite=Lax` cookies, Fetch Metadata (`Sec-Fetch-Site`) + `Origin` + `application/json` CSRF guard before auth, TOTP MFA enrollment/verification (`AAL2`) for `owner`/`admin`, immediate global session revocation on deactivation/role change/password reset, `Clear-Site-Data` + full IndexedDB/Cache Storage purge on logout/expiry | **Implemented** |
| **RBAC & Data Isolation** | 6 roles (`promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner`), **32/32 PostgreSQL tables** with Row-Level Security, server-authoritative triggers, `SECURITY DEFINER` functions with `SET search_path = ''`, fail-closed production build guard | **Implemented** |
| **Input & Export Safety** | Strict `zod` schemas on admin APIs, allowlisted `EmailOtpType` and Storage column updates, CSV Formula Injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), server-side export audit logging (`rpc_log_export_audit`), Upstash Redis / bounded in-memory rate limiting | **Implemented** |
| **Database Integrity & Auditability** | 100% `NUMERIC`/`DECIMAL` monetary columns and `TIMESTAMPTZ` UTC timestamps, FK/`UNIQUE`/`CHECK` constraints, `statement_timeout`/`lock_timeout`, soft-delete-only enforcement on financial tables, append-only `public.audit_logs` table with immutable triggers, atomic multi-table RPCs | **Implemented** |
| **Offline Sync & Performance** | Layered IndexedDB v3 (`synced` 180-day operational window + open debts; `historial_consultado` 30-day TTL archive), keyset cursor pagination, explicit column projections (zero `.select("*")`), controlled SW update prompt, `/~offline` fallback, progressive list windowing & `useDeferredValue` | **Implemented** |
| **Supply Chain, Observability & DR** | `pnpm audit --prod --audit-level=high` in CI (0 critical/high CVEs), CodeQL SAST, Dependabot, structured JSON logging with `x-request-id` and automatic PII/secret redaction, `/api/health` & `/api/ready`, daily AES-256-CBC encrypted `pg_dump` workflow with SHA-256 checksums and offsite S3/R2 upload | **Implemented** |

---

## Repository Structure

```text
briannoel-erp/
├── .github/
│   ├── dependabot.yml              # Weekly npm & GitHub Actions security updates
│   └── workflows/
│       ├── ci.yml                  # SCA audit, ESLint, Next.js build, TypeScript, Vitest
│       ├── codeql.yml              # CodeQL SAST (javascript-typescript, security-extended)
│       └── db-backup.yml           # Daily encrypted pg_dump (AES-256-CBC PBKDF2) + offsite upload
├── app/                            # Next.js 16.4.6 App Router
│   ├── (app)/                      # Authenticated AppShell routes (pedidos, cobros, clientes, kpis, stock, flujo-efectivo, nominas, productos, zonas, usuarios, ajustes, perfil)
│   ├── (auth)/                     # Login (with MFA TOTP), self-registration, password recovery
│   ├── api/
│   │   ├── admin/users/            # Zod-validated, CSRF + rate-limited Auth/Profile admin APIs
│   │   ├── auth/logout/            # Server logout with Clear-Site-Data header
│   │   ├── health/ & ready/        # Liveness and Supabase readiness probes
│   ├── auth/callback/              # Allowlisted OTP/OAuth callback handler
│   ├── ~offline/                   # Static offline fallback page
│   ├── error.tsx / global-error.tsx / not-found.tsx
│   ├── manifest.ts & sw.ts         # PWA manifest and strict Serwist Service Worker
│   └── globals.css                 # Tailwind v4 design tokens
├── components/                     # 46 UI primitives (ui/) + domain feature modules
├── lib/
│   ├── domain/                     # Pure business logic (orders, customers, cashflow, payroll, KPIs, csv-sanitize)
│   ├── data/                       # DataProvider, SupabaseOfflineProvider, IndexedDB v3, RPC wrappers
│   ├── sync/                       # SyncEngine (cursor pagination, LWW CAS), explicit projections, historical archive
│   ├── security/                   # CSRF guard, Zod admin schemas, rate limiter, export audit
│   ├── observability/              # Structured JSON logger with PII/secret redaction & request_id
│   ├── session/                    # SessionProvider, full client session cleanup
│   ├── storage/                    # Private evidence upload queue & signed URL cache
│   ├── supabase/                   # Browser, Server, Admin & requireAdminCaller clients
│   └── hooks/ & utils/             # Feature hooks and shared formatting/validation utilities
├── docs/ops/                       # Operational runbooks (environments, deploy/rollback, backup/restore, retention & break-glass)
├── supabase/
│   ├── config.toml                 # Local Supabase config (JWT expiry, TOTP MFA)
│   ├── seed.sql                    # Production-safe base catalogs (zero demo users/orders)
│   └── migrations/                 # 19 versioned SQL migrations (0001–0019, 32 tables)
├── tests/unit/                     # 125 Vitest unit & security test suites
├── e2e/                            # 19 Playwright E2E specs (Desktop Chrome, Pixel 7, iPhone 14)
├── proxy.ts                        # Edge auth verification, HTTPS redirect & x-request-id
├── next.config.ts                  # Serwist PWA, Webpack mock exclusion, security headers & fail-closed guard
├── CONTRIBUTING.md                 # Developer onboarding & contribution standards
└── SECURITY.md                     # Security architecture & vulnerability disclosure policy
```

---

## Quick Start & Local Setup

### Prerequisites

- **Node.js** `22+`
- **pnpm** `11+`
- **Supabase CLI** (optional, required only for local database migrations)

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment

Copy [`.env.example`](.env.example) to `.env.local`:

```bash
cp .env.example .env.local
```

- **Local Demo / Test Mode (no backend required):** set `NEXT_PUBLIC_DATA_MODE=mock`.
- **Supabase Connected Mode:** set `NEXT_PUBLIC_DATA_MODE=supabase` and provide `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

### 3. Apply Database Migrations (Supabase Mode)

```bash
pnpm run db:migrate
```

### 4. Run & Verify

```bash
pnpm run dev               # Start local dev server (0.0.0.0:3000)
pnpm run typecheck         # TypeScript strict check (tsc --noEmit)
pnpm run lint              # ESLint 10 architectural & code quality checks
pnpm test                  # Vitest unit & security test suite
pnpm run build             # Production Webpack + Serwist PWA build
pnpm run test:e2e          # Playwright E2E suite (Desktop + Mobile projects)
pnpm audit --prod --audit-level=high  # Production dependency vulnerability gate
```

---

## Operational Documentation & Contributing

- **Contributing Guide:** [`CONTRIBUTING.md`](CONTRIBUTING.md)
- **Security Policy:** [`SECURITY.md`](SECURITY.md)
- **Environment Matrix:** [`docs/ops/environments.md`](docs/ops/environments.md)
- **Deploy & Rollback Runbook:** [`docs/ops/deploy-rollback-runbook.md`](docs/ops/deploy-rollback-runbook.md)
- **Encrypted Backup & Restore Runbook:** [`docs/ops/backup-restore-runbook.md`](docs/ops/backup-restore-runbook.md)
- **Data Retention, Break-Glass & Support:** [`docs/ops/data-retention-and-breakglass.md`](docs/ops/data-retention-and-breakglass.md)

---

## License

Proprietary enterprise software developed for **Briannoel C.A.** All rights reserved.
