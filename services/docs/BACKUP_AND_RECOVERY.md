# EKVANT AC SERVICE — Backup & Recovery Runbook

## 1. Automated Backups (Recommended Production Setup)
- Upgrade the production Supabase project to **Pro Tier** to enable **Daily Automated Backups** and optional **Point-in-Time Recovery (PITR)**.
- Financial history (`invoices`, `payments`, `mechanic_commissions`, `expenses`) is additionally protected inside PostgreSQL by delete-prevention triggers (`prevent_financial_delete`) and append-only `audit_logs`.

## 2. Manual Logical Database Backup (`pg_dump`)
Run weekly or before major schema updates from a secure machine using your Supabase direct database connection string:
```bash
pg_dump "postgresql://postgres:[DB-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres" \
  --schema=public \
  --no-owner \
  --no-privileges \
  -F c \
  -f "ekvant_backup_$(date +%Y%m%d).dump"
```

## 3. CSV / Report Exports
From **Admin Panel → Reports (PDF/CSV)** and **Commercial & AC Inventory → Export CSV**, download monthly snapshots of:
- Bookings, Customer Service History, Pending Payments, Income & Expenses, Commissions, AC Inventory, and AMC Contracts.

## 4. Storage Backup (Photos & AMC Documents)
- Use the Supabase CLI or an automated script with `service_role` on a secure admin workstation to sync buckets (`booking-photos`, `job-photos`, `ac-inventory-photos`, `amc-documents`, `expense-receipts`) to encrypted local/cloud storage.

## 5. Recovery Procedure
1. **Database Restore**:
   - From **Supabase Dashboard → Database → Backups**, choose the target restore point; OR
   - Restore a `.dump` file to a clean project via:
     ```bash
     pg_restore --clean --if-exists -d "postgresql://postgres:[DB-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres" ekvant_backup_YYYYMMDD.dump
     ```
2. **Post-Restore Verification**:
   - Confirm `RLS` is enabled on all 20 tables.
   - Verify Owner, Customer Care, and Mechanic logins at `/staff/login`.
   - Spot-check recent bookings, invoices, payments, and `audit_logs`.
