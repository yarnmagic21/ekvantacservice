# EKVANT AC SERVICE — Deployment Guide

## 1. Prerequisites
- **Node.js 20 LTS** (`node -v`, `npm -v`)
- **Supabase Account & Project** (Pro plan recommended for production daily backups)
- **Cloudflare Pages Account** (connected to your Git repository or direct `dist/` upload)
- **Supabase CLI** (`npm install -g supabase` or `npx supabase`)

---

## 2. Database & Storage Setup (Supabase)

1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and execute the migration files **in exact order**:
   1. `supabase/migrations/001_schema.sql`
   2. `supabase/migrations/002_functions_and_triggers.sql`
   3. `supabase/migrations/003_rls_policies.sql`
   4. `supabase/migrations/004_storage_buckets.sql`
   5. `supabase/migrations/005_seed_defaults.sql`
3. Verify under **Database → Tables** that Row Level Security (`RLS`) is **Enabled** on all 20 tables.

---

## 3. Deploy Supabase Edge Functions

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF

supabase functions deploy create-public-booking --no-verify-jwt
supabase functions deploy track-booking --no-verify-jwt
supabase functions deploy submit-feedback --no-verify-jwt
supabase functions deploy manage-staff --no-verify-jwt
supabase functions deploy send-notification --no-verify-jwt
```

### Optional Messaging Provider Secrets
To activate automated WhatsApp Cloud API or SMS sending (otherwise the system uses direct `wa.me` click-to-chat links and logs `provider_not_configured`):
```bash
supabase secrets set WHATSAPP_API_TOKEN=your_meta_token WHATSAPP_PHONE_NUMBER_ID=your_phone_id
# Optional SMS provider
supabase secrets set SMS_PROVIDER_WEBHOOK_URL=https://... SMS_PROVIDER_API_KEY=your_key
```

---

## 4. Create the First Owner / Super Admin Account

1. In **Supabase Dashboard → Authentication → Users → Add User**:
   - **Email**: `<10-digit-owner-mobile>@staff.ekvant.internal` (for example, `9009718857@staff.ekvant.internal`)
   - **Password**: Choose a strong password (min 8 characters)
   - Check **Auto Confirm User**
2. Copy the created User `UUID` and run in **SQL Editor**:
```sql
INSERT INTO public.staff_profiles (id, role, full_name, mobile, is_active)
VALUES ('PASTE-USER-UUID-HERE', 'owner_admin', 'EKVANT Owner', '9009718857', TRUE);
```
3. Log in at `/staff/login` using mobile `9009718857` and your password, then create all Customer Care and Mechanic accounts directly inside the Admin UI.

---

## 5. Frontend Build & Netlify / Cloudflare Pages Deployment

### Deploying to Netlify (Recommended)
1. **Option A (Git Deploy)** or **Option B (Drag & Drop `dist/` folder)**:
   - Run `npm run build` locally to produce `dist/`, or connect your Git repository to Netlify (Netlify automatically reads [netlify.toml](file:///c:/Users/LENOVO/Desktop/services/netlify.toml) for `npm run build`, `dist`, SPA `/* -> /index.html 200` redirects, and security headers).
2. In **Netlify → Site configuration → Environment variables**, set:
   - `VITE_SUPABASE_URL=https://zwpyntvaudkymjkyauji.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=sb_publishable_dwugWmcb7Png3Iu0KPrH9w_HlU5VquH`
   - `VITE_PUBLIC_SITE_URL=https://your-site-name.netlify.app` *(or leave unset to auto-detect the live domain)*
   > **Security Rule:** NEVER add `SUPABASE_SERVICE_ROLE_KEY` to Netlify or Cloudflare Pages frontend variables.
3. Also add your live Netlify URL (`https://your-site-name.netlify.app`) to **Supabase Dashboard → Authentication → URL Configuration → Site URL & Redirect URLs**.

---

## 6. QR Code Setup
Once your domain is live, open the Admin Dashboard → **Download QR PNG**. The QR code points permanently to `https://your-domain.in/book?src=qr`. Print it on stickers, invoices, technician ID cards, and visiting cards.
