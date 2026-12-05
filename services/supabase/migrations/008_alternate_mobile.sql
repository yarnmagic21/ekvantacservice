-- ============================================================================
-- EKVANT AC SERVICE - Add Optional Alternate Mobile to Bookings (008_alternate_mobile.sql)
-- ============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS alternate_mobile TEXT;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_alternate_mobile_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_alternate_mobile_check
  CHECK (alternate_mobile IS NULL OR alternate_mobile ~ '^[6-9][0-9]{9}$');
