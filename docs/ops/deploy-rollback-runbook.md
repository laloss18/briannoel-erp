# Deployment & Rollback Runbook — Briannoel ERP

## 1. Frontend ↔ Database Compatibility Policy (Expand-and-Contract)

1. **Expand First (Backward-Compatible):** Every SQL migration under `supabase/migrations/` must be additive (new nullable/defaulted columns, new tables, new RPCs) so the currently live frontend continues operating without downtime.
2. **Deploy Frontend:** Validate the Vercel Preview deployment against Staging, then promote to Production via `main`.
3. **Contract Later:** Only drop deprecated columns, policies, or RPCs in a subsequent migration after confirming no older PWA clients remain active.

## 2. Pre-Deployment Checklist

- [ ] `pnpm audit --prod --audit-level=high` exits with `0` (zero critical/high vulnerabilities).
- [ ] `pnpm run typecheck && pnpm run lint && pnpm test` pass cleanly.
- [ ] Migrations (`0001` through latest) apply cleanly from scratch on Staging.
- [ ] On-demand encrypted backup triggered via `.github/workflows/db-backup.yml` before applying production SQL migrations.
- [ ] Manual smoke test on Preview (Desktop Chrome + Mobile): `/api/health`, `/api/ready`, login + MFA TOTP, and order creation.

## 3. Deployment Procedure

1. Apply pending migrations to the Production Supabase project (`supabase db push --linked` from the approved release commit).
2. Merge to `main`; Vercel automatically builds and promotes with `NEXT_PUBLIC_DATA_MODE=supabase`.
3. Verify `GET https://<domain>/api/health` (`200 ok`) and `GET https://<domain>/api/ready` (`200 ready`).

## 4. Rollback Procedure

1. **Frontend Rollback (RTO < 2 minutes):**
   - In Vercel Dashboard → Deployments → select the previous healthy production deployment → **Promote to Production**, or run `vercel rollback <deployment-url> --yes`.
   - Under *Expand-and-Contract*, the rolled-back frontend remains compatible with the expanded database schema.
2. **Database Rollback (if a migration introduces severe regression):**
   - Never run ad-hoc `DROP` statements in production.
   - Either apply a tested forward-fix migration (`0020_revert_...sql`) or restore the latest verified encrypted backup following [`backup-restore-runbook.md`](./backup-restore-runbook.md).
