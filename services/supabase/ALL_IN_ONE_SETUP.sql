-- ============================================================================
-- EKVANT AC SERVICE - Complete PostgreSQL Schema (001_schema.sql)
-- Parent Company: EKVANT GROUP | Location: Ratlam, Madhya Pradesh, India
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE staff_role AS ENUM ('owner_admin', 'customer_care', 'mechanic');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE mechanic_availability AS ENUM ('Available', 'Assigned', 'In Field', 'On Break', 'Inactive');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM (
    'New Booking',
    'Customer Care Confirmation',
    'Confirmed',
    'Technician Assigned',
    'Accepted',
    'On The Way',
    'Work Started',
    'Completed',
    'Cancelled',
    'Rescheduled'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE service_type_enum AS ENUM ('AC Installation', 'AC Servicing');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ac_type_enum AS ENUM ('Split', 'Window');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ticket_record_type AS ENUM ('enquiry', 'complaint');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ticket_priority AS ENUM ('Normal', 'High', 'Urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ticket_status AS ENUM ('Open', 'In Progress', 'Forwarded to Admin', 'Resolved');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE commercial_category AS ENUM (
    'Hotel', 'Hospital', 'Marriage Garden', 'Factory', 'Office', 'School', 'Mall', 'Shop', 'Other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ac_condition AS ENUM ('Good', 'Needs Service', 'Critical', 'Out of Order');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE amc_status AS ENUM ('Active', 'Expiring Soon', 'Expired', 'Renewed', 'Cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE amc_visit_status AS ENUM ('Scheduled', 'Completed', 'Missed', 'Rescheduled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE invoice_status AS ENUM ('Unpaid', 'Partial', 'Paid', 'Void');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method_enum AS ENUM ('Cash', 'UPI', 'Bank Transfer', 'Online');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE commission_status AS ENUM ('Pending', 'Approved', 'Paid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_delivery_status AS ENUM ('queued', 'sent', 'failed', 'provider_not_configured');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 2. SEQUENCES FOR HUMAN-READABLE CODES
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS seq_booking_code START 1001;
CREATE SEQUENCE IF NOT EXISTS seq_ticket_code START 1001;
CREATE SEQUENCE IF NOT EXISTS seq_invoice_num START 1001;
CREATE SEQUENCE IF NOT EXISTS seq_receipt_num START 1001;
CREATE SEQUENCE IF NOT EXISTS seq_ac_code START 1001;
CREATE SEQUENCE IF NOT EXISTS seq_amc_code START 1001;

-- ----------------------------------------------------------------------------
-- 3. COMPANY SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL DEFAULT 'EKVANT AC SERVICE',
  parent_company TEXT NOT NULL DEFAULT 'EKVANT GROUP',
  logo_url TEXT NOT NULL DEFAULT '/ekvant-logo.jpg',
  phone TEXT NOT NULL DEFAULT '9009718857',
  whatsapp TEXT NOT NULL DEFAULT '9009718857',
  email TEXT NOT NULL DEFAULT 'ekvantgroup.info@gmail.com',
  location TEXT NOT NULL DEFAULT 'Ratlam, Madhya Pradesh, India',
  gst_number TEXT,
  default_tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (default_tax_rate >= 0 AND default_tax_rate <= 100),
  invoice_prefix TEXT NOT NULL DEFAULT 'EKV-INV',
  service_areas JSONB NOT NULL DEFAULT '["Station Road","Freeganj","Do Batti","Alkapuri","Shastri Nagar","Kasturba Nagar","Sailana Road","Mhow Road","Industrial Area","Jaora Road"]'::jsonb,
  service_catalog JSONB NOT NULL DEFAULT '[]'::jsonb,
  whatsapp_provider_configured BOOLEAN NOT NULL DEFAULT FALSE,
  sms_provider_configured BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. STAFF PROFILES (Owner/Admin, Customer Care, Mechanics)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role staff_role NOT NULL,
  full_name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE CHECK (mobile ~ '^[0-9]{10}$'),
  address TEXT,
  experience_years NUMERIC(4,1) DEFAULT 0,
  skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  service_area TEXT,
  joining_date DATE DEFAULT CURRENT_DATE,
  photo_url TEXT,
  availability_status mechanic_availability NOT NULL DEFAULT 'Available',
  commission_type TEXT NOT NULL DEFAULT 'fixed' CHECK (commission_type IN ('fixed', 'percentage')),
  commission_value NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (commission_value >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_role_active ON public.staff_profiles(role, is_active);

-- ----------------------------------------------------------------------------
-- 5. CUSTOMERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE CHECK (mobile ~ '^[0-9]{10}$'),
  email TEXT,
  address TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  landmark TEXT,
  next_service_reminder_date DATE,
  notes TEXT,
  created_by UUID REFERENCES public.staff_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_mobile ON public.customers(mobile);
CREATE INDEX IF NOT EXISTS idx_customers_reminder ON public.customers(next_service_reminder_date);

-- ----------------------------------------------------------------------------
-- 6. COMMERCIAL CLIENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.commercial_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_name TEXT NOT NULL,
  business_category commercial_category NOT NULL,
  contact_person TEXT NOT NULL,
  mobile TEXT NOT NULL CHECK (mobile ~ '^[0-9]{10}$'),
  email TEXT,
  address TEXT NOT NULL,
  building_floor_details TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. AC INVENTORY (Commercial / Multi-Unit Assets)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ac_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ac_code TEXT NOT NULL UNIQUE,
  commercial_client_id UUID NOT NULL REFERENCES public.commercial_clients(id) ON DELETE CASCADE,
  building TEXT,
  floor TEXT,
  room_location TEXT,
  brand TEXT NOT NULL,
  model TEXT,
  ac_type ac_type_enum NOT NULL DEFAULT 'Split',
  capacity TEXT NOT NULL DEFAULT '1.5 Ton',
  serial_number TEXT,
  installation_date DATE,
  warranty_expiry DATE,
  last_service_date DATE,
  next_service_date DATE,
  condition ac_condition NOT NULL DEFAULT 'Good',
  photo_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ac_inventory_client ON public.ac_inventory(commercial_client_id);

-- ----------------------------------------------------------------------------
-- 8. AMC CONTRACTS & SCHEDULED VISITS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.amc_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_code TEXT NOT NULL UNIQUE,
  commercial_client_id UUID NOT NULL REFERENCES public.commercial_clients(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  ac_units_count INTEGER NOT NULL CHECK (ac_units_count > 0),
  included_visits INTEGER NOT NULL CHECK (included_visits > 0),
  service_frequency TEXT NOT NULL DEFAULT 'Quarterly',
  contract_amount NUMERIC(12,2) NOT NULL CHECK (contract_amount >= 0),
  payment_schedule TEXT NOT NULL DEFAULT 'Full Upfront',
  document_url TEXT,
  status amc_status NOT NULL DEFAULT 'Active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_amc_client ON public.amc_contracts(commercial_client_id);
CREATE INDEX IF NOT EXISTS idx_amc_end_date ON public.amc_contracts(end_date);

-- ----------------------------------------------------------------------------
-- 9. BOOKINGS & WORKFLOW HISTORY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  commercial_client_id UUID REFERENCES public.commercial_clients(id) ON DELETE SET NULL,
  ac_unit_id UUID REFERENCES public.ac_inventory(id) ON DELETE SET NULL,
  service_type service_type_enum NOT NULL,
  ac_brand TEXT NOT NULL,
  ac_type ac_type_enum NOT NULL,
  unit_count INTEGER NOT NULL DEFAULT 1 CHECK (unit_count > 0 AND unit_count <= 200),
  address TEXT NOT NULL,
  area TEXT NOT NULL,
  landmark TEXT,
  preferred_date DATE NOT NULL,
  preferred_slot TEXT NOT NULL,
  notes TEXT,
  customer_photo_url TEXT,
  source TEXT NOT NULL DEFAULT 'website' CHECK (source IN ('website', 'qr', 'admin', 'care', 'amc')),
  status booking_status NOT NULL DEFAULT 'New Booking',
  assigned_mechanic_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  confirmed_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  cancellation_reason TEXT,
  rescheduled_date DATE,
  rescheduled_slot TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_preferred_date ON public.bookings(preferred_date);
CREATE INDEX IF NOT EXISTS idx_bookings_mechanic ON public.bookings(assigned_mechanic_id);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON public.bookings(customer_id);

CREATE TABLE IF NOT EXISTS public.booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  from_status booking_status,
  to_status booking_status NOT NULL,
  changed_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  changed_by_role TEXT NOT NULL DEFAULT 'system',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bsh_booking ON public.booking_status_history(booking_id);

CREATE TABLE IF NOT EXISTS public.booking_job_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  mechanic_id UUID NOT NULL REFERENCES public.staff_profiles(id) ON DELETE RESTRICT,
  before_photo_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  after_photo_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  parts_used JSONB NOT NULL DEFAULT '[]'::jsonb,
  completion_notes TEXT,
  customer_confirmation_name TEXT,
  customer_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  customer_confirmed_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.amc_scheduled_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amc_contract_id UUID NOT NULL REFERENCES public.amc_contracts(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  status amc_visit_status NOT NULL DEFAULT 'Scheduled',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ac_service_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ac_unit_id UUID NOT NULL REFERENCES public.ac_inventory(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  amc_contract_id UUID REFERENCES public.amc_contracts(id) ON DELETE SET NULL,
  mechanic_id UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  service_date DATE NOT NULL DEFAULT CURRENT_DATE,
  summary TEXT NOT NULL,
  condition_after ac_condition NOT NULL DEFAULT 'Good',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. CUSTOMER CARE, COMPLAINTS, CALL LOGS & FEEDBACK
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries_and_complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  record_type ticket_record_type NOT NULL DEFAULT 'complaint',
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  priority ticket_priority NOT NULL DEFAULT 'Normal',
  status ticket_status NOT NULL DEFAULT 'Open',
  assigned_to UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  forwarded_to_admin BOOLEAN NOT NULL DEFAULT FALSE,
  follow_up_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  created_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_status ON public.enquiries_and_complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_priority ON public.enquiries_and_complaints(priority);

CREATE TABLE IF NOT EXISTS public.call_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  ticket_id UUID REFERENCES public.enquiries_and_complaints(id) ON DELETE SET NULL,
  staff_id UUID NOT NULL REFERENCES public.staff_profiles(id) ON DELETE RESTRICT,
  call_direction TEXT NOT NULL DEFAULT 'outbound' CHECK (call_direction IN ('outbound', 'inbound')),
  outcome TEXT NOT NULL,
  notes TEXT,
  next_follow_up_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_call_logs_staff ON public.call_logs(staff_id, created_at);

CREATE TABLE IF NOT EXISTS public.customer_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  collected_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. ACCOUNTS, INVOICES, PAYMENTS, COMMISSIONS & EXPENSES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE RESTRICT,
  amc_contract_id UUID REFERENCES public.amc_contracts(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
  commercial_client_id UUID REFERENCES public.commercial_clients(id) ON DELETE RESTRICT,
  service_charge NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (service_charge >= 0),
  material_charge NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (material_charge >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  pending_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (pending_amount >= 0),
  status invoice_status NOT NULL DEFAULT 'Unpaid',
  notes TEXT,
  created_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON public.invoices(invoice_date);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT NOT NULL UNIQUE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method payment_method_enum NOT NULL,
  reference_no TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  collected_for TEXT NOT NULL DEFAULT 'EKVANT AC SERVICE' CHECK (collected_for = 'EKVANT AC SERVICE'),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON public.payments(paid_at);

CREATE TABLE IF NOT EXISTS public.mechanic_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE RESTRICT,
  mechanic_id UUID NOT NULL REFERENCES public.staff_profiles(id) ON DELETE RESTRICT,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  commission_amount NUMERIC(12,2) NOT NULL CHECK (commission_amount >= 0),
  status commission_status NOT NULL DEFAULT 'Pending',
  payout_date DATE,
  payout_reference TEXT,
  paid_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_commissions_mechanic ON public.mechanic_commissions(mechanic_id, status);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method payment_method_enum NOT NULL DEFAULT 'Cash',
  receipt_url TEXT,
  is_void BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date);

-- ----------------------------------------------------------------------------
-- 12. NOTIFICATIONS & AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'system')),
  recipient_mobile TEXT NOT NULL,
  template_key TEXT NOT NULL,
  message_body TEXT NOT NULL,
  delivery_status notification_delivery_status NOT NULL DEFAULT 'provider_not_configured',
  provider_message_id TEXT,
  error_message TEXT,
  related_booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  actor_role TEXT,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_table ON public.audit_logs(table_name);


-- ============================================================================
-- EKVANT AC SERVICE - Functions, Code Generators & Triggers (002_functions_and_triggers.sql)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ROLE & AUTHENTICATION HELPER FUNCTIONS (Used in RLS Policies)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS staff_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.staff_profiles
  WHERE id = auth.uid() AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND role = 'owner_admin' AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_customer_care()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND role = 'customer_care' AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_mechanic()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND role = 'mechanic' AND is_active = TRUE
  );
$$;

-- Safe public read RPC for company profile + published reviews (no PII leaked)
CREATE OR REPLACE FUNCTION public.get_public_site_data()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings JSONB;
  v_reviews JSONB;
BEGIN
  SELECT jsonb_build_object(
    'business_name', business_name,
    'parent_company', parent_company,
    'logo_url', logo_url,
    'phone', phone,
    'whatsapp', whatsapp,
    'email', email,
    'location', location,
    'service_areas', service_areas,
    'service_catalog', service_catalog
  )
  INTO v_settings
  FROM public.company_settings
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(r ORDER BY r.created_at DESC), '[]'::jsonb)
  INTO v_reviews
  FROM (
    SELECT
      cf.id,
      cf.rating,
      cf.comments,
      cf.created_at,
      SPLIT_PART(c.full_name, ' ', 1) AS customer_first_name,
      b.service_type,
      b.area
    FROM public.customer_feedback cf
    JOIN public.customers c ON c.id = cf.customer_id
    JOIN public.bookings b ON b.id = cf.booking_id
    WHERE cf.is_published = TRUE AND cf.rating >= 4
    ORDER BY cf.created_at DESC
    LIMIT 12
  ) r;

  RETURN jsonb_build_object(
    'company', COALESCE(v_settings, '{}'::jsonb),
    'reviews', v_reviews
  );
END;
$$;

-- Safe Customer Care mechanic directory RPC (without revealing financial commission terms)
CREATE OR REPLACE FUNCTION public.get_mechanic_roster()
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  mobile TEXT,
  service_area TEXT,
  skills TEXT[],
  availability_status mechanic_availability,
  is_active BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, full_name, mobile, service_area, skills, availability_status, is_active
  FROM public.staff_profiles
  WHERE role = 'mechanic' AND public.is_active_staff();
$$;

-- ----------------------------------------------------------------------------
-- 2. UPDATED_AT TIMESTAMP TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_company_settings_touch BEFORE UPDATE ON public.company_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_staff_profiles_touch BEFORE UPDATE ON public.staff_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_customers_touch BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_commercial_touch BEFORE UPDATE ON public.commercial_clients FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_ac_inventory_touch BEFORE UPDATE ON public.ac_inventory FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_amc_touch BEFORE UPDATE ON public.amc_contracts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_bookings_touch BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_job_details_touch BEFORE UPDATE ON public.booking_job_details FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_complaints_touch BEFORE UPDATE ON public.enquiries_and_complaints FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_invoices_touch BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_commissions_touch BEFORE UPDATE ON public.mechanic_commissions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- 3. AUTO-CODE GENERATORS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_code_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'bookings' AND (NEW.booking_code IS NULL OR NEW.booking_code = '') THEN
    NEW.booking_code := 'EKV-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_booking_code')::TEXT, 4, '0');
  ELSIF TG_TABLE_NAME = 'enquiries_and_complaints' AND (NEW.ticket_code IS NULL OR NEW.ticket_code = '') THEN
    NEW.ticket_code := CASE WHEN NEW.record_type = 'enquiry' THEN 'ENQ-' ELSE 'CMP-' END
      || TO_CHAR(CURRENT_DATE, 'YYYYMM') || '-' || LPAD(NEXTVAL('seq_ticket_code')::TEXT, 4, '0');
  ELSIF TG_TABLE_NAME = 'invoices' AND (NEW.invoice_number IS NULL OR NEW.invoice_number = '') THEN
    NEW.invoice_number := 'EKV-INV-' || TO_CHAR(CURRENT_DATE, 'YYYYMM') || '-' || LPAD(NEXTVAL('seq_invoice_num')::TEXT, 4, '0');
  ELSIF TG_TABLE_NAME = 'payments' AND (NEW.receipt_number IS NULL OR NEW.receipt_number = '') THEN
    NEW.receipt_number := 'EKV-RCP-' || TO_CHAR(CURRENT_DATE, 'YYYYMM') || '-' || LPAD(NEXTVAL('seq_receipt_num')::TEXT, 4, '0');
  ELSIF TG_TABLE_NAME = 'ac_inventory' AND (NEW.ac_code IS NULL OR NEW.ac_code = '') THEN
    NEW.ac_code := 'EKV-AC-' || LPAD(NEXTVAL('seq_ac_code')::TEXT, 5, '0');
  ELSIF TG_TABLE_NAME = 'amc_contracts' AND (NEW.contract_code IS NULL OR NEW.contract_code = '') THEN
    NEW.contract_code := 'EKV-AMC-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(NEXTVAL('seq_amc_code')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_bookings_code BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.assign_code_on_insert();
CREATE TRIGGER trg_ticket_code BEFORE INSERT ON public.enquiries_and_complaints FOR EACH ROW EXECUTE FUNCTION public.assign_code_on_insert();
CREATE TRIGGER trg_invoice_code BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.assign_code_on_insert();
CREATE TRIGGER trg_receipt_code BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.assign_code_on_insert();
CREATE TRIGGER trg_ac_code BEFORE INSERT ON public.ac_inventory FOR EACH ROW EXECUTE FUNCTION public.assign_code_on_insert();
CREATE TRIGGER trg_amc_code BEFORE INSERT ON public.amc_contracts FOR EACH ROW EXECUTE FUNCTION public.assign_code_on_insert();

-- ----------------------------------------------------------------------------
-- 4. INVOICE MATH & PAYMENT RECONCILIATION TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compute_invoice_amounts()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_subtotal NUMERIC(12,2);
BEGIN
  v_subtotal := GREATEST(0, COALESCE(NEW.service_charge, 0) + COALESCE(NEW.material_charge, 0) - COALESCE(NEW.discount, 0));
  NEW.tax_amount := ROUND(v_subtotal * (COALESCE(NEW.tax_rate, 0) / 100.0), 2);
  NEW.total_amount := v_subtotal + NEW.tax_amount;
  NEW.pending_amount := GREATEST(0, NEW.total_amount - COALESCE(NEW.paid_amount, 0));

  IF NEW.status <> 'Void' THEN
    IF NEW.paid_amount >= NEW.total_amount AND NEW.total_amount > 0 THEN
      NEW.status := 'Paid';
    ELSIF NEW.paid_amount > 0 THEN
      NEW.status := 'Partial';
    ELSE
      NEW.status := 'Unpaid';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_invoice_math
BEFORE INSERT OR UPDATE OF service_charge, material_charge, discount, tax_rate, paid_amount, status
ON public.invoices
FOR EACH ROW
EXECUTE FUNCTION public.compute_invoice_amounts();

CREATE OR REPLACE FUNCTION public.sync_invoice_paid_amount()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_paid NUMERIC(12,2);
  v_invoice_id UUID;
BEGIN
  v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
  SELECT COALESCE(SUM(amount), 0) INTO v_total_paid
  FROM public.payments
  WHERE invoice_id = v_invoice_id;

  UPDATE public.invoices
  SET paid_amount = v_total_paid
  WHERE id = v_invoice_id;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_payments_sync_invoice
AFTER INSERT OR UPDATE ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.sync_invoice_paid_amount();

-- ----------------------------------------------------------------------------
-- 5. PROTECT FINANCIAL HISTORY & ROLE ESCALATION GUARDS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_financial_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Hard deletion of financial record in % is prohibited to preserve accounting history. Use Void/Adjustment instead.', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER trg_no_delete_invoices BEFORE DELETE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();
CREATE TRIGGER trg_no_delete_payments BEFORE DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();
CREATE TRIGGER trg_no_delete_commissions BEFORE DELETE ON public.mechanic_commissions FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();
CREATE TRIGGER trg_no_delete_expenses BEFORE DELETE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();

-- Prevent non-admin staff from modifying protected columns on staff_profiles or bookings
CREATE OR REPLACE FUNCTION public.guard_staff_profile_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_owner_admin() AND auth.role() = 'authenticated' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.commission_type IS DISTINCT FROM OLD.commission_type
       OR NEW.commission_value IS DISTINCT FROM OLD.commission_value
       OR NEW.mobile IS DISTINCT FROM OLD.mobile THEN
      RAISE EXCEPTION 'Only Owner/Admin may alter staff role, active status, mobile, or commission terms.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_staff_update
BEFORE UPDATE ON public.staff_profiles
FOR EACH ROW
EXECUTE FUNCTION public.guard_staff_profile_update();

CREATE OR REPLACE FUNCTION public.guard_booking_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role staff_role;
BEGIN
  IF auth.role() <> 'authenticated' OR public.is_owner_admin() THEN
    RETURN NEW;
  END IF;

  v_role := public.current_staff_role();

  IF v_role = 'mechanic' THEN
    IF OLD.assigned_mechanic_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Mechanics can only update their own assigned bookings.';
    END IF;
    -- Mechanics can only transition between assigned/active field statuses or reject
    IF NEW.status NOT IN ('Accepted', 'On The Way', 'Work Started', 'Completed', 'Confirmed') THEN
      RAISE EXCEPTION 'Invalid booking status update for mechanic.';
    END IF;
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.service_type IS DISTINCT FROM OLD.service_type
       OR NEW.unit_count IS DISTINCT FROM OLD.unit_count THEN
      RAISE EXCEPTION 'Mechanics cannot modify customer or service scope fields.';
    END IF;
    -- If mechanic rejects job, clear assignment and record rejection reason
    IF NEW.status = 'Confirmed' AND OLD.status = 'Technician Assigned' THEN
      NEW.assigned_mechanic_id := NULL;
    END IF;
  ELSIF v_role = 'customer_care' THEN
    IF NEW.assigned_mechanic_id IS DISTINCT FROM OLD.assigned_mechanic_id THEN
      RAISE EXCEPTION 'Only Admin can assign or reassign mechanics.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_booking_update
BEFORE UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.guard_booking_update();

-- ----------------------------------------------------------------------------
-- 6. AUDIT LOGGING TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role TEXT;
  v_record_id TEXT;
BEGIN
  SELECT role::TEXT INTO v_actor_role FROM public.staff_profiles WHERE id = auth.uid();
  v_record_id := COALESCE((CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)::TEXT, 'unknown');

  INSERT INTO public.audit_logs(actor_id, actor_role, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    COALESCE(v_actor_role, auth.role()),
    TG_OP,
    TG_TABLE_NAME,
    v_record_id,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_audit_bookings AFTER INSERT OR UPDATE OR DELETE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_staff AFTER INSERT OR UPDATE OR DELETE ON public.staff_profiles FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_invoices AFTER INSERT OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_payments AFTER INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_commissions AFTER INSERT OR UPDATE ON public.mechanic_commissions FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_expenses AFTER INSERT OR UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_amc AFTER INSERT OR UPDATE OR DELETE ON public.amc_contracts FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
CREATE TRIGGER trg_audit_settings AFTER UPDATE ON public.company_settings FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();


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


-- ============================================================================
-- EKVANT AC SERVICE - Default Seed Data (005_seed_defaults.sql)
-- NOTE: Launch scope strictly includes AC Installation & AC Servicing ONLY.
-- ============================================================================

INSERT INTO public.company_settings (
  business_name,
  parent_company,
  logo_url,
  phone,
  whatsapp,
  email,
  location,
  default_tax_rate,
  invoice_prefix,
  service_areas,
  service_catalog,
  whatsapp_provider_configured,
  sms_provider_configured
)
SELECT
  'EKVANT AC SERVICE',
  'EKVANT GROUP',
  '/ekvant-logo.jpg',
  '9009718857',
  '9009718857',
  'ekvantgroup.info@gmail.com',
  'Ratlam, Madhya Pradesh, India',
  0.00,
  'EKV-INV',
  '["Station Road","Freeganj","Do Batti","Alkapuri","Shastri Nagar","Kasturba Nagar","Sailana Road","Mhow Road","Industrial Area","Jaora Road","Ratlam City"]'::jsonb,
  '[
    {
      "id": "svc-install-split",
      "service_type": "AC Installation",
      "ac_type": "Split",
      "title_en": "Split AC Standard Installation",
      "title_hi": "स्प्लिट एसी स्टैंडर्ड इंस्टॉलेशन",
      "base_price": 1499,
      "description_en": "Indoor & outdoor unit mounting, copper piping connection, vacuuming & cooling check.",
      "description_hi": "इनडोर व आउटडोर यूनिट माउंटिंग, कॉपर पाइप कनेक्शन, वैक्यूमिंग और कूलिंग जांच।"
    },
    {
      "id": "svc-install-window",
      "service_type": "AC Installation",
      "ac_type": "Window",
      "title_en": "Window AC Installation",
      "title_hi": "विंडो एसी इंस्टॉलेशन",
      "base_price": 799,
      "description_en": "Precision frame fitting, leveling, electrical check and airflow testing.",
      "description_hi": "सटीक फ्रेम फिटिंग, लेवलिंग, इलेक्ट्रिकल जांच और एयरफ्लो टेस्टिंग।"
    },
    {
      "id": "svc-service-split",
      "service_type": "AC Servicing",
      "ac_type": "Split",
      "title_en": "Split AC Foam-Jet Servicing",
      "title_hi": "स्प्लिट एसी फोम-जेट सर्विसिंग",
      "base_price": 599,
      "description_en": "Deep coil & blower cleaning, drain line flush, filter wash and performance inspection.",
      "description_hi": "डीप कॉइल व ब्लोअर क्लीनिंग, ड्रेन पाइप सफाई, फिल्टर वॉश और परफॉर्मेंस जांच।"
    },
    {
      "id": "svc-service-window",
      "service_type": "AC Servicing",
      "ac_type": "Window",
      "title_en": "Window AC Deep Servicing",
      "title_hi": "विंडो एसी डीप सर्विसिंग",
      "base_price": 499,
      "description_en": "High-pressure jet cleaning of condenser & evaporator coils with airflow optimization.",
      "description_hi": "कंडेंसर व इवैपोरेटर कॉइल की हाई-प्रेशर जेट सफाई और बेहतर कूलिंग जांच।"
    }
  ]'::jsonb,
  FALSE,
  FALSE
WHERE NOT EXISTS (SELECT 1 FROM public.company_settings);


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


-- ============================================================================
-- EKVANT AC SERVICE - Add Optional Alternate Mobile to Bookings (008_alternate_mobile.sql)
-- ============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS alternate_mobile TEXT;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_alternate_mobile_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_alternate_mobile_check
  CHECK (alternate_mobile IS NULL OR alternate_mobile ~ '^[6-9][0-9]{9}$');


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


-- ============================================================================
-- EKVANT AC SERVICE - Update Official Email (010_update_official_email.sql)
-- ============================================================================

ALTER TABLE public.company_settings
  ALTER COLUMN email SET DEFAULT 'ekvantgroup.info@gmail.com';

UPDATE public.company_settings
SET email = 'ekvantgroup.info@gmail.com'
WHERE email = 'ekvantgroup.office@gmail.com' OR email IS NOT NULL;
