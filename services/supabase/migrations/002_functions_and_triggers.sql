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
  IF TG_TABLE_NAME = 'bookings' THEN
    IF NEW.booking_code IS NULL OR NEW.booking_code = '' THEN
      NEW.booking_code := 'EKV-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_booking_code')::TEXT, 4, '0');
    END IF;
  ELSIF TG_TABLE_NAME = 'enquiries_and_complaints' THEN
    IF NEW.ticket_code IS NULL OR NEW.ticket_code = '' THEN
      NEW.ticket_code := CASE WHEN NEW.record_type = 'enquiry' THEN 'ENQ-' ELSE 'CMP-' END
        || TO_CHAR(CURRENT_DATE, 'YYYYMM') || '-' || LPAD(NEXTVAL('seq_ticket_code')::TEXT, 4, '0');
    END IF;
  ELSIF TG_TABLE_NAME = 'invoices' THEN
    IF NEW.invoice_number IS NULL OR NEW.invoice_number = '' THEN
      NEW.invoice_number := 'EKV-INV-' || TO_CHAR(CURRENT_DATE, 'YYYYMM') || '-' || LPAD(NEXTVAL('seq_invoice_num')::TEXT, 4, '0');
    END IF;
  ELSIF TG_TABLE_NAME = 'payments' THEN
    IF NEW.receipt_number IS NULL OR NEW.receipt_number = '' THEN
      NEW.receipt_number := 'EKV-RCP-' || TO_CHAR(CURRENT_DATE, 'YYYYMM') || '-' || LPAD(NEXTVAL('seq_receipt_num')::TEXT, 4, '0');
    END IF;
  ELSIF TG_TABLE_NAME = 'ac_inventory' THEN
    IF NEW.ac_code IS NULL OR NEW.ac_code = '' THEN
      NEW.ac_code := 'EKV-AC-' || LPAD(NEXTVAL('seq_ac_code')::TEXT, 5, '0');
    END IF;
  ELSIF TG_TABLE_NAME = 'amc_contracts' THEN
    IF NEW.contract_code IS NULL OR NEW.contract_code = '' THEN
      NEW.contract_code := 'EKV-AMC-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(NEXTVAL('seq_amc_code')::TEXT, 4, '0');
    END IF;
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
