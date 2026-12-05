-- ============================================================================
-- EKVANT AC SERVICE - Quote Confirmation & Public Tracking RPC (011)
-- ============================================================================

-- 1. Add approximate quote & customer Yes/No confirmation columns to bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS estimated_price NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS estimated_price_note TEXT,
  ADD COLUMN IF NOT EXISTS customer_quote_response TEXT
    CHECK (customer_quote_response IN ('pending', 'accepted', 'declined')),
  ADD COLUMN IF NOT EXISTS customer_quote_responded_at TIMESTAMPTZ;

-- 2. Public tracking RPC (returns assigned mechanic name & mobile + quote info)
CREATE OR REPLACE FUNCTION public.get_public_booking_track(
  p_booking_code TEXT,
  p_mobile TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := UPPER(TRIM(COALESCE(p_booking_code, '')));
  v_mobile TEXT := REGEXP_REPLACE(COALESCE(p_mobile, ''), '\D', '', 'g');
  v_booking RECORD;
  v_history JSONB;
  v_feedback JSONB;
BEGIN
  IF LENGTH(v_mobile) = 12 AND LEFT(v_mobile, 2) = '91' THEN
    v_mobile := SUBSTRING(v_mobile FROM 3);
  ELSIF LENGTH(v_mobile) = 11 AND LEFT(v_mobile, 1) = '0' THEN
    v_mobile := SUBSTRING(v_mobile FROM 2);
  END IF;

  IF v_code = '' OR v_mobile !~ '^[6-9][0-9]{9}$' THEN
    RETURN jsonb_build_object('error', 'Enter a valid Booking ID and valid 10-digit Indian mobile number.');
  END IF;

  SELECT
    b.id,
    b.booking_code,
    c.full_name AS customer_name,
    b.service_type,
    b.ac_brand,
    b.ac_type,
    b.unit_count,
    b.area,
    b.preferred_date,
    b.preferred_slot,
    b.rescheduled_date,
    b.rescheduled_slot,
    b.status,
    b.estimated_price,
    b.estimated_price_note,
    b.customer_quote_response,
    b.customer_quote_responded_at,
    b.created_at,
    m.full_name AS assigned_mechanic_name,
    m.mobile AS assigned_mechanic_mobile
  INTO v_booking
  FROM public.bookings b
  JOIN public.customers c ON c.id = b.customer_id
  LEFT JOIN public.staff_profiles m ON m.id = b.assigned_mechanic_id
  WHERE b.booking_code = v_code
    AND c.mobile = v_mobile
  LIMIT 1;

  IF v_booking.id IS NULL THEN
    RETURN jsonb_build_object('error', 'No matching booking found for that Booking ID and mobile number.');
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'to_status', h.to_status,
    'note', h.note,
    'created_at', h.created_at
  ) ORDER BY h.created_at ASC), '[]'::jsonb)
  INTO v_history
  FROM public.booking_status_history h
  WHERE h.booking_id = v_booking.id;

  SELECT jsonb_build_object(
    'rating', cf.rating,
    'comments', cf.comments,
    'created_at', cf.created_at
  )
  INTO v_feedback
  FROM public.customer_feedback cf
  WHERE cf.booking_id = v_booking.id
  LIMIT 1;

  RETURN jsonb_build_object(
    'booking', jsonb_build_object(
      'booking_code', v_booking.booking_code,
      'customer_name', v_booking.customer_name,
      'service_type', v_booking.service_type,
      'ac_brand', v_booking.ac_brand,
      'ac_type', v_booking.ac_type,
      'unit_count', v_booking.unit_count,
      'area', v_booking.area,
      'preferred_date', v_booking.preferred_date,
      'preferred_slot', v_booking.preferred_slot,
      'rescheduled_date', v_booking.rescheduled_date,
      'rescheduled_slot', v_booking.rescheduled_slot,
      'status', v_booking.status,
      'estimated_price', v_booking.estimated_price,
      'estimated_price_note', v_booking.estimated_price_note,
      'customer_quote_response', v_booking.customer_quote_response,
      'customer_quote_responded_at', v_booking.customer_quote_responded_at,
      'assigned_mechanic_name', v_booking.assigned_mechanic_name,
      'assigned_mechanic_mobile', v_booking.assigned_mechanic_mobile,
      'created_at', v_booking.created_at
    ),
    'history', v_history,
    'feedback', v_feedback
  );
END;
$$;

-- 3. Public RPC for customer Yes / No confirmation on approximate cost quote
CREATE OR REPLACE FUNCTION public.respond_to_booking_quote(
  p_booking_code TEXT,
  p_mobile TEXT,
  p_response TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := UPPER(TRIM(COALESCE(p_booking_code, '')));
  v_mobile TEXT := REGEXP_REPLACE(COALESCE(p_mobile, ''), '\D', '', 'g');
  v_resp TEXT := LOWER(TRIM(COALESCE(p_response, '')));
  v_booking RECORD;
BEGIN
  IF LENGTH(v_mobile) = 12 AND LEFT(v_mobile, 2) = '91' THEN
    v_mobile := SUBSTRING(v_mobile FROM 3);
  ELSIF LENGTH(v_mobile) = 11 AND LEFT(v_mobile, 1) = '0' THEN
    v_mobile := SUBSTRING(v_mobile FROM 2);
  END IF;

  IF v_resp NOT IN ('accepted', 'declined') THEN
    RETURN jsonb_build_object('error', 'Response must be accepted or declined.');
  END IF;

  SELECT b.id, b.status, b.estimated_price
  INTO v_booking
  FROM public.bookings b
  JOIN public.customers c ON c.id = b.customer_id
  WHERE b.booking_code = v_code
    AND c.mobile = v_mobile
  LIMIT 1;

  IF v_booking.id IS NULL THEN
    RETURN jsonb_build_object('error', 'No matching booking found.');
  END IF;

  UPDATE public.bookings
  SET
    customer_quote_response = v_resp,
    customer_quote_responded_at = NOW(),
    cancellation_reason = CASE
      WHEN v_resp = 'declined' THEN 'Customer declined approximate cost quote'
      ELSE cancellation_reason
    END
  WHERE id = v_booking.id;

  INSERT INTO public.booking_status_history (
    booking_id,
    from_status,
    to_status,
    changed_by_role,
    note
  ) VALUES (
    v_booking.id,
    v_booking.status,
    v_booking.status,
    'customer',
    CASE
      WHEN v_resp = 'accepted' THEN
        'Customer confirmed YES to approximate cost' || COALESCE(' (₹' || v_booking.estimated_price::TEXT || ')', '')
      ELSE
        'Customer selected NO / declined approximate cost' || COALESCE(' (₹' || v_booking.estimated_price::TEXT || ')', '')
    END
  );

  RETURN jsonb_build_object('success', TRUE, 'customer_quote_response', v_resp);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_booking_track(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_booking_quote(TEXT, TEXT, TEXT) TO anon, authenticated;
