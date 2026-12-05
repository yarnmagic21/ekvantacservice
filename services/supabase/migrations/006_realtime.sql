-- ============================================================================
-- EKVANT AC SERVICE - Enable Supabase Realtime Live Broadcasts (006_realtime.sql)
-- Ensures changes by Admin, Care, Mechanic, or Customer appear live on all devices.
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'bookings',
    'booking_status_history',
    'booking_job_details',
    'staff_profiles',
    'customers',
    'enquiries_and_complaints',
    'call_logs',
    'customer_feedback',
    'commercial_clients',
    'ac_inventory',
    'amc_contracts',
    'invoices',
    'payments',
    'mechanic_commissions',
    'expenses',
    'company_settings'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END;
  END LOOP;
END $$;
