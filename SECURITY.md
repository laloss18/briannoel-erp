# Security Policy — Briannoel ERP

## 1. Security Architecture Overview

Briannoel ERP handles internal commercial, credit, payroll, and treasury operations. Security is enforced in depth across the browser, edge proxy, API routes, and PostgreSQL:

- **Transport & Browser Defenses:** Production traffic enforces HTTPS (`308` redirect + `HSTS`), hardened `Content-Security-Policy` (`object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`, strict `connect-src`), `COOP: same-origin-allow-popups`, `CORP: same-origin`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Authentication & Session Integrity:** Edge middleware (`proxy.ts`) validates sessions via `supabase.auth.getUser()`. Admin API routes require `requireAdminCaller()`, support mandatory **TOTP MFA (`AAL2`)** for `owner` and `admin` (`NEXT_PUBLIC_REQUIRE_ADMIN_MFA=true`), and trigger global session revocation (`auth.admin.signOut(id, "global")`) on deactivation, rejection, role change, or password reset.
- **CSRF, Rate Limiting & Validation:** Cookie-authenticated API mutations verify Fetch Metadata (`Sec-Fetch-Site`), `Origin`/`Referer`, and `Content-Type: application/json` before authentication, apply Upstash Redis / bounded in-memory rate limiting, and validate payloads with strict `zod` schemas.
- **Database Isolation & Auditability:** 100% of `public.*` tables enforce Row-Level Security (RLS). Financial tables prohibit physical deletes and write immutable change records to the append-only `public.audit_logs` table.
- **Offline Data Hygiene:** Service Worker caching excludes authentication, API, RSC payloads, and Supabase traffic (`NetworkOnly`). Logging out or losing session validity purges in-memory caches, Web Storage, dynamic SW Cache Storage, IndexedDB (`synced` + `historial_consultado`), and emits `Clear-Site-Data`.
- **Internal Leak Controls:** CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) and log export events to `audit_logs`. Structured server logs correlate by `x-request-id` and automatically redact passwords, tokens, and PII.

---

## 2. Secrets & Credential Policy

- **Zero Secrets in Git:** Never commit `.env.local`, `.env.perf`, `SUPABASE_SERVICE_ROLE_KEY`, database connection strings, backup encryption keys, or third-party tokens.
- **Environment Isolation:** Development, Staging (Vercel Preview), and Production (Vercel Production) use completely independent Supabase projects, domains, and secrets.
- **Automated Scanning:** CI enforces `pnpm audit --prod --audit-level=high`, GitHub CodeQL SAST (`security-extended`), and weekly Dependabot security updates.

---

## 3. Reporting a Security Vulnerability or Incident

Because Briannoel ERP is an internal enterprise system, **do not open public GitHub issues for security vulnerabilities**.

Report suspected vulnerabilities, exposed credentials, or security incidents immediately to the internal IT Security contact:

- **Contact:** `soporte@briannoel.com`
- **Include:** Affected route/module, reproduction steps (without attaching production PII), impact assessment, and any `x-request-id` observed.

For emergency administrative lockout procedures, refer to [`docs/ops/data-retention-and-breakglass.md`](docs/ops/data-retention-and-breakglass.md).
