# Environment Matrix — Briannoel ERP

| Environment | Frontend Hosting | Database & Auth | Git Branch | Data Policy | Secrets Scope |
|---|---|---|---|---|---|
| **Development (Local)** | `pnpm run dev` (`localhost:3000`) | Dedicated Dev Supabase project (or `NEXT_PUBLIC_DATA_MODE=mock` for offline unit/E2E tests) | Feature branches | Synthetic / `seed.sql` | `.env.local` (gitignored) |
| **Staging (Preview)** | Vercel Preview (`*.vercel.app`) | Dedicated **Staging** Supabase project | Pull Requests / `staging` | `seed.sql` + test fixtures | Vercel `Preview` scope |
| **Production** | Vercel Production (corporate HTTPS domain) | Dedicated **Production** Supabase project | `main` (protected) | Live operational data | Vercel `Production` scope |

## Mandatory Isolation Rules

1. **Zero Credential Reuse:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` must be completely independent across Development, Staging, and Production.
2. **Fail-Closed Production Build:** `next.config.ts` aborts the build whenever `VERCEL_ENV=production` and `NEXT_PUBLIC_DATA_MODE !== "supabase"`, preventing demo/mock providers from ever shipping to production.
3. **Administrative MFA Enforcement:** Set `NEXT_PUBLIC_REQUIRE_ADMIN_MFA=true` in Vercel `Production` scope once all `owner` and `admin` accounts have enrolled TOTP factors in `/perfil`.
4. **Optional Distributed Services:** Configure `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` for distributed rate limiting (falls back to a bounded in-memory limiter if omitted) and `NEXT_PUBLIC_SENTRY_DSN` for error telemetry.
