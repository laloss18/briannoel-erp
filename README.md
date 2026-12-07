# Briannoel ERP — Field Sales & Route Distribution System

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-blue?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-^6.0.3-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.5-38BDF8?logo=tailwindcss)](https://tailwindcss.com/)
[![Serwist PWA](https://img.shields.io/badge/PWA-Serwist-FF6B6B?logo=pwa)](https://serwist.pages.dev/)
[![Vitest](https://img.shields.io/badge/Unit_Tests-640%20Tests%20(118%20Suites)-6E9F18?logo=vitest)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/E2E_Tests-18%20Specs-2EAD33?logo=playwright)](https://playwright.dev/)
[![License](https://img.shields.io/badge/License-Proprietary-red)](#)

> **Enterprise Offline-First Route-to-Market ERP** built for field route operations, credit/cash sales cycles, vehicle & warehouse inventory logistics, multi-account cashflow, hybrid payroll, and multi-currency debt reconciliation in Venezuela.

---

## Executive Overview

Briannoel ERP is an internal, mobile-first Progressive Web Application (PWA) engineered to run in network-constrained field environments. It manages commercial route cycles for packaged goods distribution (base product: *"Galletas Trigo de Oro 90g"*, editable catalog in `/productos`), from on-site merchant onboarding and geo-located order capture to vehicle stock dispatching, warehouse audits, multi-currency collections, automated default surcharges, cashflow treasury, and hybrid payroll.

### Key Operational Pillars

- **Dual-Mode Offline-First Persistence (ADR-02, ADR-05, ADR-47):** Production mode runs `SupabaseOfflineProvider` (`lib/data/supabase/*`) backed by Supabase PostgreSQL + Auth + Storage + SWR `MemoryCache` + IndexedDB (`briannoel-erp-v1` with **28** `MutationEntity` collections) and differentiated Serwist PWA caching, while Webpack build aliases exclude `@/data/mocks` completely from production bundles. Local demo/test mode runs `IndexedDbDataProvider` over `MockDataProvider`.
- **Reference Currency Engine (ADR-27):** Anchored to **USD as reference currency** (`monto_total_usd`, `cobros.monto_usd`), with a global `$ USD / € EUR` header toggle and dynamic `VES` conversion using active/manual exchange rates (without external acronyms in the UI).
- **Strict Role-Based Access Control (RBAC):** Six operational roles (`promotor`, `supervisor`, `cobrador`, `almacen`, `admin`, `owner`). Promoters cannot view monetary receivables or payment history; collectors see only delinquent orders assigned to them (`pedidos.cobrador_asignado_id`, ADR-25); warehouse staff (`almacen`) manage vehicle loads and warehouse audits (`arqueos_almacen`, ADR-45).
- **Automated Financial & Treasury Rules:**
  - **VAT (IVA) Included (ADR-26):** Tax is built into unit pricing; breakdown computed automatically.
  - **Cash-to-Credit Auto-Conversion (ADR-30 / ADR-33):** 3-day cash grace window; unpaid cash orders convert to 15-day credit terms recalculated at credit unit pricing.
  - **Single 16% Default Surcharge (ADR-18 / ADR-34):** Applied once after **6 days overdue** (+21 days from delivery).
  - **Customer Wallet (ADR-39):** Overpayments credit `saldo_a_favor_usd` for future order deductions.
  - **Manual Residual Debt Closure (ADR-38):** Cent-level write-offs (default threshold `$1.00 USD`, with override option when assuming loss + mandatory reason) transition orders to `cerrado`.
  - **Daily Cash Close, Batch Reconciliation & Route PDF (ADR-37, ADR-41):** Multi-channel cash drawer balancing, bulk verification, and printable offline portfolio PDF.
  - **Multi-Account Cashflow, Hybrid Payroll & Prizes/Warehouse Audits (ADR-42–ADR-45):** Treasury accounts, inter-account transfers, accounts payable (`cuentas_por_pagar`), commission/advance payroll runs, prize redemptions/concessions, and warehouse stock reconciliation.

---

## System Architecture

### Order Life Cycle State Machine (ADR-38)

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

*(Financial payment progress is tracked independently via `deuda_estado`: `pendiente`, `pagando`, `vencido`, `pagado`.)*

---

## Directory & File Structure

```text
briannoel-erp/
├── app/                           # Next.js 16.4.6 App Router (30 routes incl. /mas/* redirects)
│   ├── (app)/                     # Authenticated AppShell layout
│   │   ├── page.tsx               # Role-tailored Dashboard
│   │   ├── clientes/              # Customer directory, onboarding, detail & edit
│   │   ├── pedidos/               # Order pipeline, new order, detail & edit
│   │   ├── cobros/                # Collections, cash close, batch reconciliation & route PDF
│   │   ├── kpis/                  # Executive BI, cohort tables, aging debt & alerts
│   │   ├── stock/                 # Warehouse audits & vehicle inventory ledger
│   │   ├── flujo-efectivo/        # Multi-account treasury, payables & transfers
│   │   ├── nominas/               # Hybrid payroll periods, incentives & advances
│   │   ├── productos/             # Product & prize catalog management
│   │   ├── zonas/                 # Territorial zones directory (states/municipalities)
│   │   ├── usuarios/              # Team user & access provisioning (Admin/Owner)
│   │   ├── ajustes/               # System parameters, thresholds & exchange rates
│   │   ├── perfil/                # Personal profile & offline sync settings
│   │   └── mas/                   # Legacy redirects to flat top-level routes
│   ├── api/admin/users/           # Server-side Supabase Auth admin provisioning routes
│   ├── (auth)/login/              # Supabase / Demo authentication screen
│   └── globals.css                # Neo-Fintech Editorial Warm Stone tokens (@theme Tailwind v4)
├── components/                    # Atomic UI primitives & feature modules
│   ├── app/                       # AppShell, Header, SideNav, MobileDrawerNav, FAB, OfflineBadge
│   ├── ui/                        # 44 reusable primitives (Button, Pill, CapsuleToggle, SheetDrawer, etc.)
│   ├── customers/                 # Customer cards, forms & headers
│   ├── orders/                    # Order cards, totals, line editor & action modals
│   ├── payments/                  # Payment form, cash close, batch bar & route PDF
│   ├── cashflow/                  # Multi-account treasury, payables & transfers
│   ├── payroll/                   # Hybrid payroll periods, incentives & advances
│   ├── prizes/                    # Prize catalog & redemption widgets
│   ├── stock/                     # Warehouse audit panel & history
│   ├── users/                     # User creation drawer & credentials copy modal
│   └── kpis/                      # Executive summary, aging chart, cohort table & alerts
├── lib/
│   ├── domain/                    # Pure business logic, runtime-store & KPIs
│   ├── data/                      # DataProvider, SWR MemoryCache, SupabaseOfflineProvider (supabase/*), Mock/IndexedDB
│   ├── sync/                      # SyncEngine, modular entity mappers (mappers/*) & SyncContext
│   ├── hooks/                     # Custom React hooks per page/feature
│   ├── session/                   # SessionProvider & local session store
│   └── utils/                     # Formatting, dates, contacts, navigation, retry, uuid
├── supabase/migrations/           # PostgreSQL schema (30 tables across 0001–0012), RLS, indexes & pg_cron
├── tests/unit/                    # Vitest suite (118 files, 640 tests)
├── e2e/                           # Playwright E2E suite (18 specs)
└── docs/                          # Source of Truth specs, ADRs & Drift Report
```

---

## Developer Guide & Commands

```bash
# Install dependencies
pnpm install

# Local development (0.0.0.0:3000)
pnpm run dev

# Verification gates
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
pnpm run test:e2e
```

---

## Project Documentation Index

| File | Scope & Authority |
|:---|:---|
| [`DESIGN.md`](DESIGN.md) | **Visual & Brand System:** Neo-Fintech Editorial palette, tokens, typography, geometry, and `components/ui/` catalog. |
| [`docs/architecture/Backend_Schema.md`](docs/architecture/Backend_Schema.md) | **Schema & Security Authority:** 30 PostgreSQL tables, FKs, RLS policies, indexes, and `pg_cron` jobs. |
| [`docs/product/PRD.md`](docs/product/PRD.md) | **Business Authority:** User stories, functional requirements, KPIs, and acceptance criteria. |
| [`docs/decisions/DECISIONES.md`](docs/decisions/DECISIONES.md) | **ADR Registry:** Cross-cutting architectural & business decisions (ADR-01 to ADR-47). |
| [`docs/decisions/2026-11-28_DRIFT_REPORT.md`](docs/decisions/2026-11-28_DRIFT_REPORT.md) | **Drift & Known Bugs Report:** Verified code-vs-doc audit and technical backlog. |
| [`docs/product/User_Journeys.md`](docs/product/User_Journeys.md) | Master user journey map (UJ-01 to UJ-08), edge cases, and E2E matrix. |
| [`docs/architecture/TRD.md`](docs/architecture/TRD.md) | Technical architecture, offline IndexedDB layer, Serwist PWA, and projected `/v1` API. |
| [`docs/product/UX_Design_Brief.md`](docs/product/UX_Design_Brief.md) | Ergonomic field UX flows, navigation, breakpoints, and screen patterns. |
| [`AGENTS.md`](AGENTS.md) | Master index and operational rules for AI coding agents. |

---

## License

Proprietary enterprise software developed for **Briannoel C.A.** All rights reserved.
