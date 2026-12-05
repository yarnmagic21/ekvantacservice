-- ============================================================================
-- EKVANT AC SERVICE - Customer Login Support Without OTP (007_customer_login.sql)
-- Links public.customers to auth.users and enforces strict per-customer RLS.
-- ============================================================================

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_customers_auth_user ON public.customers(auth_user_id);

-- Helper: check if caller is an authenticated customer (not staff)
CREATE OR REPLACE FUNCTION public.current_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.customers
  WHERE auth_user_id = auth.uid()
  LIMIT 1;
$$;

-- Customer RLS: read & update ONLY own customer row
CREATE POLICY "customer_read_own_profile"
ON public.customers FOR SELECT
TO authenticated
USING (auth_user_id = auth.uid());

CREATE POLICY "customer_update_own_profile"
ON public.customers FOR UPDATE
TO authenticated
USING (auth_user_id = auth.uid())
WITH CHECK (auth_user_id = auth.uid());

-- Customer RLS: read ONLY own bookings & status history & feedback & invoices
CREATE POLICY "customer_read_own_bookings"
ON public.bookings FOR SELECT
TO authenticated
USING (customer_id = public.current_customer_id());

CREATE POLICY "customer_read_own_booking_history"
ON public.booking_status_history FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_status_history.booking_id
      AND b.customer_id = public.current_customer_id()
  )
);

CREATE POLICY "customer_read_own_feedback"
ON public.customer_feedback FOR SELECT
TO authenticated
USING (customer_id = public.current_customer_id());

CREATE POLICY "customer_insert_own_feedback"
ON public.customer_feedback FOR INSERT
TO authenticated
WITH CHECK (
  customer_id = public.current_customer_id()
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = customer_feedback.booking_id
      AND b.customer_id = public.current_customer_id()
      AND b.status = 'Completed'
  )
);

CREATE POLICY "customer_read_own_invoices"
ON public.invoices FOR SELECT
TO authenticated
USING (customer_id = public.current_customer_id());

-- Tighten mobile check on customers & staff_profiles to valid Indian mobile format (starts 6-9, 10 digits)
ALTER TABLE public.customers DROP CONSTRAINT IF EXISTS customers_mobile_check;
ALTER TABLE public.customers ADD CONSTRAINT customers_mobile_check CHECK (mobile ~ '^[6-9][0-9]{9}$');

ALTER TABLE public.staff_profiles DROP CONSTRAINT IF EXISTS staff_profiles_mobile_check;
ALTER TABLE public.staff_profiles ADD CONSTRAINT staff_profiles_mobile_check CHECK (mobile ~ '^[6-9][0-9]{9}$');
