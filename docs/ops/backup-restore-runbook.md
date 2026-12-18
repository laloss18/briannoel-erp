# Encrypted Backup & Restore Runbook — Briannoel ERP

## 1. Automated Daily Encrypted Backups (Offsite)

- **Workflow:** `.github/workflows/db-backup.yml` (runs daily at `03:00 UTC` / `23:00 VET`, plus manual `workflow_dispatch`).
- **Format & Encryption:** `pg_dump --format=custom --schema=public` encrypted with `openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt` using `BACKUP_ENCRYPTION_KEY` (`>= 32` characters), paired with a `SHA-256` checksum.
- **Offsite Storage:** Uploaded to an external S3 / Cloudflare R2 bucket (`BACKUP_S3_URI`) and archived as an encrypted GitHub Actions artifact (30-day retention).
- **Target RPO:** 24 hours (or near-zero by triggering `workflow_dispatch` prior to any production migration).
- **Target RTO:** `<= 30` minutes into a clean Staging/Recovery Supabase project.

## 2. Verified Restore Procedure

1. **Download the encrypted dump and checksum** from S3/R2 or GitHub Actions (`briannoel-db-backup-<STAMP>`).
2. **Verify integrity:**
   ```bash
   sha256sum -c briannoel-<STAMP>.dump.enc.sha256
   ```
3. **Decrypt the archive:**
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 \
     -in briannoel-<STAMP>.dump.enc \
     -out briannoel-<STAMP>.dump \
     -pass env:BACKUP_ENCRYPTION_KEY
   ```
4. **Restore into target PostgreSQL database (validate on Staging first):**
   ```bash
   pg_restore --clean --if-exists --no-owner --no-privileges \
     --dbname="$STAGING_SUPABASE_DB_URL" \
     briannoel-<STAMP>.dump
   ```
5. **Verify row counts and securely wipe temporary plaintext dump:**
   ```bash
   psql "$STAGING_SUPABASE_DB_URL" -c "SELECT count(*) AS pedidos FROM public.pedidos; SELECT count(*) AS cobros FROM public.cobros;"
   shred -u briannoel-<STAMP>.dump
   ```

## 3. Timed Restore Drill Log

| Date | Operator | Backup Stamp | Target | Measured RTO | Outcome |
|---|---|---|---|---|---|
| *Pending first Staging drill* | — | — | Staging | — | Execute before production go-live |
