# EKVANT AC SERVICE — Testing & Verification Report

**Date:** 2026-12-03  
**Workspace:** `c:\Users\LENOVO\Desktop\services`  
**Runtime Verified:** Node.js `v26.14.0`

---

## 1. Executed Automated Checks (Verified Locally)

| Check | Command | Result | Scope & Notes |
| :--- | :--- | :--- | :--- |
| **TypeScript Typecheck** | `npm.cmd run typecheck` (`tsc --noEmit`) | **PASSED (0 errors)** | Verified strict TypeScript types across all public, Admin, Customer Care, Mechanic, Commercial, AMC, Finance, and Report modules. |
| **Unit & Static Security Tests** | `npm.cmd test` (`vitest run`) | **PASSED (6 / 6 tests)** | Verified Indian mobile normalization & staff auth mapping (`9009718857`), invoice subtotal/tax/pending calculation, WhatsApp & Google Maps link generation, launch service scope (`AC Installation`, `AC Servicing` only — no `AC Repairing` advertised in `en.json`/`hi.json`), absence of `SERVICE_ROLE_KEY`/`service_role` in `src/`, and `ENABLE ROW LEVEL SECURITY` on all 20 tables in `003_rls_policies.sql`. |
| **Production Build** | `npm.cmd run build` (`tsc -b && vite build`) | **PASSED (22.81s)** | Built 1,930 modules into `dist/` including `dist/ekvant-logo.jpg` (31,075 bytes) and `dist/_redirects`. |
| **Built Bundle Secret Scan** | `Select-String -Path "dist\assets\*.js" -Pattern "service_role\|SERVICE_ROLE"` | **PASSED (`0` hits)** | Confirmed zero `service_role` strings in compiled frontend JS bundles. |
| **Preview HTTP & Asset Probe** | `vite preview` + `Invoke-WebRequest` | **PASSED (`200 OK`)** | `http://127.0.0.1:4173/` returned HTTP `200` with `EKVANT AC SERVICE` title; `/ekvant-logo.jpg` returned HTTP `200` (31,075 bytes). |

---

## 2. Live Supabase Integration Verified (`zwpyntvaudkymjkyauji`)

All 5 SQL migrations (`001_schema.sql` through `005_seed_defaults.sql`), all 5 Edge Functions, and the Owner/Super Admin account were deployed and verified live against `https://zwpyntvaudkymjkyauji.supabase.co`:

| Live Check | Endpoint / Method | Result | Observed Output |
| :--- | :--- | :--- | :--- |
| **SQL Migrations & Seed** | Supabase Management API (`001`–`005`) | **PASSED** | `MIGRATED_OK` for all 5 migration scripts. |
| **Edge Functions Deploy** | `supabase functions deploy --use-api` | **PASSED (5 / 5)** | Deployed `create-public-booking`, `track-booking`, `submit-feedback`, `manage-staff`, `send-notification`. |
| **Public Site RPC** | `POST /rest/v1/rpc/get_public_site_data` | **PASSED** | `business_name=EKVANT AC SERVICE`, `service_catalog.Count=4`. |
| **Anonymous RLS Block** | `GET /rest/v1/customers?select=id` (anon) | **PASSED (`0` rows)** | Returned `0` rows to unauthenticated callers. |
| **Owner / Super Admin Login** | `POST /auth/v1/token` + `staff_profiles` | **PASSED** | `role=owner_admin`, `mobile=9009718857`, `is_active=True`. |
| **Edge Function Execution** | `POST /functions/v1/track-booking` | **PASSED** | Returned sanitized JSON `{"error":"No matching booking found for that Booking ID and mobile number."}`. |

### Recommended Post-Setup Checks in UI
- Submit a test booking on `/book?src=qr`, verify it appears in `/admin/bookings` and `/care/bookings`.
- Create a Customer Care user and a Mechanic user inside `/admin`, then test `/care` and `/mechanic` logins to confirm UI & RLS isolation.
- Confirm `send-notification` logs `provider_not_configured` until real WhatsApp/SMS provider secrets are added.
