-- ============================================================================
-- EKVANT AC SERVICE - Remove city-specific Ratlam lock (009_remove_ratlam_location.sql)
-- ============================================================================

ALTER TABLE public.company_settings
  ALTER COLUMN location SET DEFAULT 'Madhya Pradesh, India';

UPDATE public.company_settings
SET
  location = 'Madhya Pradesh, India',
  service_areas = '["All Areas"]'::jsonb
WHERE location ILIKE '%Ratlam%';
