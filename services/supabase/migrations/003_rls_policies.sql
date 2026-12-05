-- ============================================================================
-- EKVANT AC SERVICE - Row Level Security Policies (003_rls_policies.sql)
-- Strict Backend Enforcement for Owner/Admin, Customer Care, Mechanic & Public
-- ============================================================================

-- Enable RLS on ALL tables
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amc_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amc_scheduled_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_job_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_service_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries_and_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mechanic_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. COMPANY SETTINGS (Admin full; public reads via get_public_site_data RPC)
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_manage_company_settings"
ON public.company_settings FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

-- ----------------------------------------------------------------------------
-- 2. STAFF PROFILES
--    - Admin: full control
--    - Mechanic & Customer Care: read/update OWN profile (trigger locks role/commission)
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_staff_profiles"
ON public.staff_profiles FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "staff_read_own_profile"
ON public.staff_profiles FOR SELECT
TO authenticated
USING (id = auth.uid() AND is_active = TRUE);

CREATE POLICY "staff_update_own_availability"
ON public.staff_profiles FOR UPDATE
TO authenticated
USING (id = auth.uid() AND is_active = TRUE)
WITH CHECK (id = auth.uid() AND is_active = TRUE);

-- ----------------------------------------------------------------------------
-- 3. CUSTOMERS
--    - Admin: full control
--    - Customer Care: SELECT, INSERT, UPDATE (no DELETE)
--    - Mechanic: SELECT ONLY customers tied to their own assigned bookings
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_customers"
ON public.customers FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_read_customers"
ON public.customers FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_customers"
ON public.customers FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care());

CREATE POLICY "care_update_customers"
ON public.customers FOR UPDATE
TO authenticated
USING (public.is_customer_care())
WITH CHECK (public.is_customer_care());

CREATE POLICY "mechanic_read_assigned_customers_only"
ON public.customers FOR SELECT
TO authenticated
USING (
  public.is_mechanic()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.customer_id = customers.id
      AND b.assigned_mechanic_id = auth.uid()
  )
);

-- ----------------------------------------------------------------------------
-- 4. BOOKINGS
--    - Admin: full control
--    - Customer Care: SELECT, INSERT, UPDATE (no DELETE, cannot assign mechanic via trigger)
--    - Mechanic: SELECT & UPDATE ONLY own assigned_mechanic_id = auth.uid()
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_bookings"
ON public.bookings FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_read_bookings"
ON public.bookings FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_bookings"
ON public.bookings FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care());

CREATE POLICY "care_update_bookings"
ON public.bookings FOR UPDATE
TO authenticated
USING (public.is_customer_care())
WITH CHECK (public.is_customer_care());

CREATE POLICY "mechanic_read_own_bookings"
ON public.bookings FOR SELECT
TO authenticated
USING (public.is_mechanic() AND assigned_mechanic_id = auth.uid());

CREATE POLICY "mechanic_update_own_bookings"
ON public.bookings FOR UPDATE
TO authenticated
USING (public.is_mechanic() AND assigned_mechanic_id = auth.uid())
WITH CHECK (public.is_mechanic());

-- ----------------------------------------------------------------------------
-- 5. BOOKING STATUS HISTORY & JOB DETAILS
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_status_history"
ON public.booking_status_history FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_read_insert_status_history"
ON public.booking_status_history FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_status_history"
ON public.booking_status_history FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care());

CREATE POLICY "mechanic_read_own_status_history"
ON public.booking_status_history FOR SELECT
TO authenticated
USING (
  public.is_mechanic()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_status_history.booking_id
      AND b.assigned_mechanic_id = auth.uid()
  )
);

CREATE POLICY "mechanic_insert_own_status_history"
ON public.booking_status_history FOR INSERT
TO authenticated
WITH CHECK (
  public.is_mechanic()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_status_history.booking_id
      AND b.assigned_mechanic_id = auth.uid()
  )
);

CREATE POLICY "admin_full_job_details"
ON public.booking_job_details FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_read_job_details"
ON public.booking_job_details FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "mechanic_manage_own_job_details"
ON public.booking_job_details FOR ALL
TO authenticated
USING (
  public.is_mechanic()
  AND mechanic_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_job_details.booking_id
      AND b.assigned_mechanic_id = auth.uid()
  )
)
WITH CHECK (
  public.is_mechanic()
  AND mechanic_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_job_details.booking_id
      AND b.assigned_mechanic_id = auth.uid()
  )
);

-- ----------------------------------------------------------------------------
-- 6. ENQUIRIES, COMPLAINTS, CALL LOGS & FEEDBACK
--    - Admin: full control
--    - Customer Care: SELECT, INSERT, UPDATE (no DELETE)
--    - Mechanic: NO access
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_complaints"
ON public.enquiries_and_complaints FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_manage_complaints"
ON public.enquiries_and_complaints FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_complaints"
ON public.enquiries_and_complaints FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care());

CREATE POLICY "care_update_complaints"
ON public.enquiries_and_complaints FOR UPDATE
TO authenticated
USING (public.is_customer_care())
WITH CHECK (public.is_customer_care());

CREATE POLICY "admin_full_call_logs"
ON public.call_logs FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_read_insert_call_logs"
ON public.call_logs FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_call_logs"
ON public.call_logs FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care() AND staff_id = auth.uid());

CREATE POLICY "admin_full_feedback"
ON public.customer_feedback FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_manage_feedback"
ON public.customer_feedback FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_feedback"
ON public.customer_feedback FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care());

CREATE POLICY "care_update_feedback"
ON public.customer_feedback FOR UPDATE
TO authenticated
USING (public.is_customer_care())
WITH CHECK (public.is_customer_care());

-- ----------------------------------------------------------------------------
-- 7. COMMERCIAL CLIENTS, AC INVENTORY & AMC (Admin full; Mechanic reads assigned unit)
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_commercial_clients"
ON public.commercial_clients FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "mechanic_read_assigned_commercial_client"
ON public.commercial_clients FOR SELECT
TO authenticated
USING (
  public.is_mechanic()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.commercial_client_id = commercial_clients.id
      AND b.assigned_mechanic_id = auth.uid()
  )
);

CREATE POLICY "admin_full_ac_inventory"
ON public.ac_inventory FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "mechanic_read_assigned_ac_unit"
ON public.ac_inventory FOR SELECT
TO authenticated
USING (
  public.is_mechanic()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.ac_unit_id = ac_inventory.id
      AND b.assigned_mechanic_id = auth.uid()
  )
);

CREATE POLICY "admin_full_amc_contracts"
ON public.amc_contracts FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "admin_full_amc_visits"
ON public.amc_scheduled_visits FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "admin_full_ac_service_history"
ON public.ac_service_history FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "mechanic_insert_own_ac_service_history"
ON public.ac_service_history FOR INSERT
TO authenticated
WITH CHECK (public.is_mechanic() AND mechanic_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 8. FINANCE & COMMISSIONS (STRICTLY ADMIN; MECHANIC SEES ONLY OWN COMMISSIONS)
--    Customer Care has ZERO access to invoices, payments, expenses, commissions
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_invoices"
ON public.invoices FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "admin_full_payments"
ON public.payments FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "admin_full_expenses"
ON public.expenses FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "admin_full_commissions"
ON public.mechanic_commissions FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "mechanic_read_own_commissions_only"
ON public.mechanic_commissions FOR SELECT
TO authenticated
USING (public.is_mechanic() AND mechanic_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATION LOGS & AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_full_notification_logs"
ON public.notification_logs FOR ALL
TO authenticated
USING (public.is_owner_admin())
WITH CHECK (public.is_owner_admin());

CREATE POLICY "care_read_insert_notification_logs"
ON public.notification_logs FOR SELECT
TO authenticated
USING (public.is_customer_care());

CREATE POLICY "care_insert_notification_logs"
ON public.notification_logs FOR INSERT
TO authenticated
WITH CHECK (public.is_customer_care());

CREATE POLICY "admin_read_audit_logs_only"
ON public.audit_logs FOR SELECT
TO authenticated
USING (public.is_owner_admin());
