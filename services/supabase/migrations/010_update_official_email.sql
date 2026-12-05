-- ============================================================================
-- EKVANT AC SERVICE - Update Official Email (010_update_official_email.sql)
-- ============================================================================

ALTER TABLE public.company_settings
  ALTER COLUMN email SET DEFAULT 'ekvantgroup.info@gmail.com';

UPDATE public.company_settings
SET email = 'ekvantgroup.info@gmail.com'
WHERE email = 'ekvantgroup.office@gmail.com' OR email IS NOT NULL;
