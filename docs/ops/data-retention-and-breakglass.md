# Data Retention, Anonymization, Break-Glass & Support Policy

## 1. Data Retention, Soft-Delete & Anonymization

- **Financial & Commercial Records (`pedidos`, `cobros`, `devoluciones`, `flujo_caja_movimientos`, `nominas_*`, `audit_logs`):** Physical deletion is prohibited (`FOR DELETE` RLS policies revoked in migration `0017`). Records use auditable soft-delete (`deleted_at`) with a minimum **5-year** accounting/fiscal retention window.
- **Audit Trail (`public.audit_logs`):** Strictly append-only (`UPDATE` and `DELETE` blocked at the database trigger level).
- **Customer PII & Evidence Photos (`evidencias` bucket):** Reviewed annually. Upon formal `owner`-approved request or after `> 2` years of inactivity with `$0` open balance, anonymize PII (`nombre = 'Cliente Anonimizado'`, clear `telefono`, `cedula_numero`, and `foto_*`) while preserving financial ledger integrity.
- **Device Offline Cache (`briannoel-erp-v1`):** `historial_consultado` entries expire automatically after **30 days** (`pruneExpiredHistorical`), and all authenticated client caches/storage are purged on logout or session revocation (`purgeClientSessionData`).

## 2. Employee Usage & Audit Notice

- Briannoel ERP is an internal corporate system. All order creation, collections, treasury movements, exports, and administrative actions are logged in `public.audit_logs` and structured server logs (`x-request-id`). A visible notice is displayed on `/login` and `/perfil`.

## 3. Emergency Break-Glass Administrative Account

- Maintain **one dedicated emergency `owner` account** (`breakglass-owner@briannoel.com`) isolated from daily operations, secured with a `>= 24`-character password and TOTP seed stored in the corporate password vault / physical safe under executive custody.
- **Activation Criteria:** Only when the primary `owner` loses credentials/MFA device or during a critical security incident.
- **Mandatory Post-Use Rotation:** Rotate the password and regenerate the TOTP factor immediately after incident closure and record the event in the incident log.

## 4. End-User Support & Incident Channel

- **Internal IT Support:** `soporte@briannoel.com` (surfaced in `/login`, `/perfil`, `app/error.tsx`, and `app/not-found.tsx`).
- **Severity Tiers:**
  - **P1 (Outage / inability to authenticate / sync failure):** Immediate escalation to IT/Admin with screenshot and user identifier.
  - **P2 (Module defect or balance discrepancy):** Same-day report including order/receipt number.
