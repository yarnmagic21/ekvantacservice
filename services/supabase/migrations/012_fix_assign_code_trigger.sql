-- ============================================================================
-- EKVANT AC SERVICE - Fix assign_code_on_insert() trigger (012)
-- Separates TG_TABLE_NAME checks from NEW.<field> checks so PL/pgSQL does not
-- evaluate NEW.booking_code on invoices/payments/tickets/ac_inventory/amc_contracts.
-- ============================================================================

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
