-- ============================================================================
-- EKVANT AC SERVICE - Storage Buckets & Policies (004_storage_buckets.sql)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('company-assets', 'company-assets', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('booking-photos', 'booking-photos', FALSE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('job-photos', 'job-photos', FALSE, 8388608, ARRAY['image/jpeg','image/png','image/webp']),
  ('ac-inventory-photos', 'ac-inventory-photos', FALSE, 8388608, ARRAY['image/jpeg','image/png','image/webp']),
  ('amc-documents', 'amc-documents', FALSE, 15728640, ARRAY['application/pdf','image/jpeg','image/png']),
  ('expense-receipts', 'expense-receipts', FALSE, 8388608, ARRAY['application/pdf','image/jpeg','image/png'])
ON CONFLICT (id) DO NOTHING;

-- Company assets: public read, admin write
CREATE POLICY "public_read_company_assets"
ON storage.objects FOR SELECT
USING (bucket_id = 'company-assets');

CREATE POLICY "admin_manage_company_assets"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'company-assets' AND public.is_owner_admin())
WITH CHECK (bucket_id = 'company-assets' AND public.is_owner_admin());

-- Booking photos: Admin & Care read; public uploads via Edge Function (service_role)
CREATE POLICY "staff_read_booking_photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'booking-photos'
  AND (public.is_owner_admin() OR public.is_customer_care() OR public.is_mechanic())
);

-- Job photos (before/after service): Admin full; Mechanic upload/read under own folder <mechanic_id>/...
CREATE POLICY "admin_manage_job_photos"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'job-photos' AND public.is_owner_admin())
WITH CHECK (bucket_id = 'job-photos' AND public.is_owner_admin());

CREATE POLICY "care_read_job_photos"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'job-photos' AND public.is_customer_care());

CREATE POLICY "mechanic_manage_own_job_photos"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'job-photos'
  AND public.is_mechanic()
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
)
WITH CHECK (
  bucket_id = 'job-photos'
  AND public.is_mechanic()
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
);

-- Commercial AC inventory photos, AMC documents, and expense receipts: Admin only
CREATE POLICY "admin_manage_commercial_and_finance_files"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id IN ('ac-inventory-photos', 'amc-documents', 'expense-receipts')
  AND public.is_owner_admin()
)
WITH CHECK (
  bucket_id IN ('ac-inventory-photos', 'amc-documents', 'expense-receipts')
  AND public.is_owner_admin()
);
