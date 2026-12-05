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
