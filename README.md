# Briannoel ERP — Field Sales & Route Distribution System

[![Next.js](https://img.shields.io/badge/Next.js-16.4.3-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-blue?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.1.18-38BDF8?logo=tailwindcss)](https://tailwindcss.com/)
[![Serwist PWA](https://img.shields.io/badge/PWA-Serwist-FF6B6B?logo=pwa)](https://serwist.pages.dev/)
[![Vitest](https://img.shields.io/badge/Unit_Tests-224%20Passing-6E9F18?logo=vitest)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/E2E_Tests-21%20Passing-2EAD33?logo=playwright)](https://playwright.dev/)
[![License](https://img.shields.io/badge/License-Proprietary-red)](#)

> **Enterprise Offline-First Route-to-Market ERP** built specifically for field route operations, credit/cash sales cycles, vehicle inventory logistics, and multi-currency debt reconciliation in Venezuela.

---

## Executive Overview

Briannoel ERP is an internal, mobile-first Progressive Web Application (PWA) engineered to run seamlessly in extreme network-constrained and connectivity-dead field environments. It automates commercial route cycles for distributing single-product packaged goods (*"Galletas Trigo de Oro 90g"*), from on-site merchant onboarding and geo-located order capture, to warehouse stock dispatching, vehicle reloads, cash/electronic collections, automated default management, and cohort-based recovery metrics (BPP).

### Key Operational Pillars

- **Offline-First Resilience (ADR-02, ADR-05):** Local IndexedDB mutation queue with optimistic UI updates. When network connectivity drops in route, field agents capture orders and log payments uninterrupted; changes sync with Last-Write-Wins (LWW) versioning upon reconnecting.
- **Reference Currency Engine (ADR-27):** Dual-currency model anchored to **USD as the foundational reference currency** (`monto_total_usd`, `cobros.monto_usd`). Foreign exchange parity (`VES`, `EUR`) is derived via live or manual exchange rates with exact dual-currency receipts, without UI acronym clutter.
- **Strict Role-Based Access Control (RBAC):** Five operational roles (`promotor`, `supervisor`, `cobrador`, `admin`, `owner`) with absolute segregation of duties. Field promoters capture orders without seeing financial receivables or cash balances, while collectors manage only debts strictly assigned to them.
- **Automated Financial Rules & Invoicing:**
  - **VAT (IVA) Included (ADR-26):** Tax is built into unit base pricing; legal breakdowns are computed automatically on the server.
  - **Cash-to-Credit Dynamic Switching (ADR-30):** 3-day cash grace window. Unpaid orders automatically transition to 15-day credit terms at regular pricing.
  - **Single 16% Default Penalty (ADR-18):** Fixed surcharge applied automatically once credit exceeds 15 days past maturity.
  - **Customer Wallet (ADR-39):** Customer overpayments are stored as reusable store credit (`saldo_a_favor`) for future orders.
  - **Residual Debt Closure (ADR-38):** Management write-off workflow with explicit audit logging for cents-level residual balances (≤ $0.50).
  - **Daily Cash Close & Batch Reconciliation (ADR-37):** Multi-channel cash drawer audits with bulk verification and filtering.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client["Field Device (PWA / Mobile / Desktop)"]
        UI["Modern Fintech UI (Next.js 16.4 App Router)"]
        LocalStore["Client Storage (IndexedDB + Cache)"]
        SyncWorker["Serwist Service Worker & Sync Engine"]
        UI <-->|Optimistic Mutation| LocalStore
        LocalStore <-->|Queue / Background Replay| SyncWorker
    end

    subgraph Edge["Network Boundary"]
        HTTP["HTTP API / Security Middleware (Service Role Auth)"]
    end

    subgraph Backend["Cloud Infrastructure (Supabase / PostgreSQL 16)"]
        Postgres[("PostgreSQL Database (16 Tables)")]
        RLS["Row Level Security Policies"]
        Cron["pg_cron (Overdue Calculation & Inactivation)"]
        Storage["Encrypted S3 Storage (Storefront Photos)"]
        
        HTTP --> RLS --> Postgres
        Cron --> Postgres
        HTTP --> Storage
    end

    SyncWorker <-->|REST Sync & Batch Reconcile| HTTP
```

### Order Life Cycle State Machine

```mermaid
stateDiagram-v2
    [*] --> captado: Promotor / Supervisor registers order
    captado --> evaluado: Supervisor evaluates credit limit & stock
    captado --> rechazado: Rejected with mandatory reason
    evaluado --> entregado: Supervisor confirms delivery & deducts vehicle stock
    evaluado --> rechazado: Cancelled prior to delivery
    entregado --> pagado_parcial: Partial payment received
    entregado --> pagado_total: Full payment or wallet credit applied
    entregado --> devuelto: Physical return of goods
    pagado_parcial --> pagado_total: Outstanding balance cleared
    entregado --> cancelado: Manual residual write-off (ADR-38)
    pagado_parcial --> cancelado: Manual residual write-off (ADR-38)
```

---

## Directory & File Structure

The project follows a clean separation of concerns: English-standardized internal code (functions, interfaces, domain logic, components) paired with Spanish localized routing and UI labels for local field personnel.

```text
briannoel-erp/
├── app/                           # Next.js 16.4 App Router (Client & Server Components)
│   ├── (app)/                     # Authenticated layout wrapped in AppShell & Session
│   │   ├── page.tsx               # Dashboard / Action Inbox tailored per role
│   │   ├── clientes/              # Customer directory, onboarding form, and detail view
│   │   ├── pedidos/               # Order pipeline, live pricing calculator, and order detail
│   │   ├── cobros/                # Payment collection log, batch reconciliation, and receipt generator
│   │   ├── kpis/                  # Executive BI, BPP Cohort tables, Aging Debt charts, and Alerts
│   │   ├── stock/                 # Warehouse inventory, vehicle stock, and transfer logs
│   │   └── mas/                   # Settings, profile, zone configuration, and help center
│   ├── login/                     # Secure session switch and role authentication
│   ├── globals.css                # 3-Layer Design System (@theme inline Tailwind CSS v4)
│   └── manifest.webmanifest       # PWA Manifest configuration
├── components/                    # Modular, accessible UI components (Atomic hierarchy)
│   ├── app/                       # Application Shell (Header, Sidebar, BottomNav, OfflineBadge)
│   ├── ui/                        # Reusable primitives (Button, Card, Modal, Segmented, Chart)
│   ├── customers/                 # CustomerCard, CustomerForm, CustomerInfoHeader
│   ├── orders/                    # OrderCard, LiveTotals, HistoryTimeline, ActionModals
│   ├── payments/                  # PaymentCard, PaymentForm, CashCloseSummary, BatchBar
│   └── kpis/                      # ExecutiveSummary, AgingChart, CohortTable, ExpirationCard
├── lib/                           # Core Domain Engine, Data Access, and Utilities
│   ├── domain/                    # Pure Domain Logic & Business Rules (0 external framework deps)
│   │   ├── orders.ts              # Life cycle, overdue calculations, and total computations
│   │   ├── payments.ts            # Payment method parsing, audit log tracking, and wallet credit
│   │   ├── permissions.ts         # Role access rules, amount visibility guards, and filters
│   │   ├── reconciliation.ts      # Multi-channel cash drawer audits and batch verification
│   │   ├── kpis.ts                # BPP cohort calculation, default metrics, and aging debt
│   │   ├── exchange-rate.ts       # USD/VES/EUR parity converter and offline rate cache
│   │   ├── geo.ts                 # O(1) zone, municipality, and state indexing
│   │   ├── stock.ts               # Vehicle stock ledger and load/unload arithmetic
│   │   └── config.ts              # Application parameters and default constraints
│   ├── data/                      # Data Provider Layer (Abstraction over Local & Supabase)
│   │   ├── types.ts               # DataProvider interface contract
│   │   ├── mock-provider.ts       # Robust Mock Data Provider with localStorage fallback
│   │   ├── cache.ts               # In-memory reactive data cache (0ms lookup)
│   │   ├── offline-db.ts          # IndexedDB abstraction for mutation queues
│   │   └── sync-engine.ts         # Conflict-free background replay engine (LWW)
│   ├── hooks/                     # Custom React hooks (useDashboard, useOrderDetail, etc.)
│   ├── session/                   # Auth & session provider with role switching
│   └── utils/                     # Shared helpers (date, formatting, contact, cn, nav)
├── types/                         # TypeScript definitions mapped 1:1 to PostgreSQL Schema
├── data/                          # Deterministic seeds (geography, sample routes, transactions)
├── tests/unit/                    # Comprehensive Vitest unit test suite (58 suites, 224 tests)
├── e2e/                           # Playwright End-to-End tests (21 journeys: Mobile + Desktop + PWA)
└── docs/                          # Source of Truth specifications & ADRs
    ├── product/                   # PRD, User Journeys & Roadmap, UX Design Brief
    ├── architecture/              # TRD, PostgreSQL Backend Schema
    └── decisions/                 # ADR Registry (DECISIONES.md)
```

---

## Role-Based Access Control (RBAC) Matrix

| Capability / Action | `promotor` | `supervisor` | `cobrador` | `admin` | `owner` |
|:---|:---:|:---:|:---:|:---:|:---:|
| **Customer Acquisition & Onboarding** | ✅ Full | ✅ Full | ❌ Read Only | ✅ Full | ✅ Full |
| **Financial Receivables & Balances** | ❌ Masked | ✅ Full | ✅ Assigned Only | ✅ Full | ✅ Full |
| **Order Capture & Price Quoting** | ✅ Full | ✅ Full | ❌ Blocked | ✅ Full | ✅ Full |
| **Order Approval & Evaluation** | ❌ Blocked | ✅ Full | ❌ Blocked | ✅ Full | ✅ Full |
| **Vehicle Stock & Route Delivery** | ❌ Blocked | ✅ Full | ❌ Blocked | ✅ Full | ✅ Full |
| **Payment Collection in Field** | ❌ Blocked | ✅ Full | ✅ Full | ✅ Full | ✅ Full |
| **Cash Close & Batch Verification** | ❌ Blocked | ✅ Assigned | ❌ Blocked | ✅ Full | ✅ Full |
| **Payment Edit / Void (Audit Log)** | ❌ Blocked | ❌ Blocked | ❌ Blocked | ✅ Audit | ✅ Audit |
| **Manual Residual Debt Closure (ADR-38)** | ❌ Blocked | ❌ Blocked | ❌ Blocked | ✅ Audit | ✅ Audit |
| **KPI & Analytical Cohort Dashboard** | Promotor Units | Route Portfolio | Assigned Portfolio | Total Enterprise | Total Enterprise |

---

## Critical Business Logic & Decisions (ADR Reference)

The system behavior is governed strictly by the Architecture Decision Records (ADRs) documented in [`docs/decisions/DECISIONES.md`](docs/decisions/DECISIONES.md):

- **ADR-18 (Default Surcharge):** A single 16% late fee is assessed against the un-surcharged total on the 15th overdue day.
- **ADR-24 (Immutable Collections):** Field collectors cannot edit or delete logged receipts. Only `owner`/`admin` can edit (which invalidates verification and creates audit trails) or soft-delete (`deleted_at`).
- **ADR-25 (Order-Level Collector Portfolio):** Debt is assigned per order (`pedidos.cobrador_asignado_id`), not per customer. Collectors see exclusively their assigned delinquent orders.
- **ADR-26 (Tax-Inclusive Pricing):** Base prices include VAT (`IVA`). The system extracts the tax base automatically on the server (`monto_total_usd / (1 + iva_pct)`).
- **ADR-27 (USD As Reference Standard):** All monetary ledgers use USD base. Bolivar (`VES`) equivalents are calculated dynamically using the active reference rate without acronym tags in the UI.
- **ADR-30 (Cash-to-Credit Auto Conversion):** Cash orders allow 3 days for payment. Failure to pay within 3 days triggers automated re-pricing to credit terms with a 15-day due date from original delivery.
- **ADR-31 / ADR-32 (BPP Cohort Model):** Collection performance is evaluated by dispatch cohort (`Cobrado al corte ÷ Facturado × 100`) attributed to collectors and supervisors, preventing distorted averages.
- **ADR-37 (Multi-Channel Cash Reconciliation):** Complete end-of-day cash drawer balancing by payment instrument (`efectivo_usd`, `pago_movil`, `transferencia`, `zelle`, `binance`) with batch verification.
- **ADR-38 (Residual Debt Write-off):** Cent-level residuals (≤ $0.50) can be manually closed with mandatory reasons and user attribution.
- **ADR-39 (Customer Store Credit Wallet):** Overpayments automatically credit the customer's wallet balance (`billetera_saldo_usd`), allowing immediate deduction from subsequent orders.

---

## Developer Guide & Commands

### Prerequisites

- **Node.js:** `v20.x LTS` or higher
- **npm:** `v10.x` or higher

### Installation

```bash
# Clone the repository
git clone https://github.com/organization/briannoel-erp.git
cd briannoel-erp

# Install dependencies (React 19, Next.js 16.4, Tailwind v4, Serwist)
npm install
```

### Local Development & Network Testing

```bash
# Run local Next.js dev server on 0.0.0.0:3000 (accessible across Wi-Fi/LAN)
npm run dev

# Run production build
npm run build

# Start production server accessible to mobile devices on LAN
npm run start:lan

# One-step build and run for Wi-Fi mobile testing
npm run lan
```

### Quality Assurance & Verification Gates

All changes must pass the 5 automated verification gates before pushing:

```bash
# 1. Typecheck (TypeScript 5.9 strict verification across all files)
npm run typecheck

# 2. Linting (ESLint 9 + Next.js rules, 0 errors & 0 warnings)
npm run lint

# 3. Unit Test Suite (Vitest with 58 test suites and 224 assertions)
npm test

# 4. Production Build Verification
npm run build

# 5. End-to-End Suite (Playwright desktop, mobile touch, offline, and journeys)
npx playwright test
```

---

## Project Documentation Index

| File | Scope & Authority |
|:---|:---|
| [`docs/architecture/Backend_Schema.md`](docs/architecture/Backend_Schema.md) | **Supreme schema authority:** 16 PostgreSQL tables, foreign keys, RLS policies, indexes, and pg_cron jobs. |
| [`docs/product/PRD.md`](docs/product/PRD.md) | **Supreme business authority:** User stories, functional requirements, KPIs, and acceptance criteria. |
| [`docs/decisions/DECISIONES.md`](docs/decisions/DECISIONES.md) | **Cross-cutting architectural registry:** 39 approved Architecture Decision Records (ADRs). |
| [`docs/product/User_Journeys.md`](docs/product/User_Journeys.md) | Master user journey map, edge case inventory, roadmap, and E2E coverage matrix. |
| [`docs/architecture/TRD.md`](docs/architecture/TRD.md) | Technical architecture, REST `/v1` endpoints, security, and offline sync protocol. |
| [`docs/product/UX_Design_Brief.md`](docs/product/UX_Design_Brief.md) | Visual design system, tactile ergonomics, daylight readability, and color tokens. |
| [`AGENTS.md`](AGENTS.md) | Single source of truth guidelines for AI coding agents (Claude, OpenCode, Antigravity). |

---

## License

Proprietary enterprise software developed for **Briannoel C.A.** All rights reserved. Unauthorized copying or redistribution is strictly prohibited.
