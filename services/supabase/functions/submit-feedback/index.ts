import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin, isValidIndianMobile, normalizeMobile } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const { booking_code, mobile, rating, comments } = await req.json();
    const cleanCode = (booking_code ?? '').trim().toUpperCase();
    const cleanMobile = normalizeMobile(mobile ?? '');
    const numericRating = Number(rating);

    if (!cleanCode || !isValidIndianMobile(cleanMobile)) {
      return jsonResponse({ error: 'Valid Booking ID and 10-digit Indian mobile number are required.' }, 400);
    }
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return jsonResponse({ error: 'Rating must be between 1 and 5.' }, 400);
    }

    const admin = getSupabaseAdmin();

    const { data: booking, error: findErr } = await admin
      .from('bookings')
      .select('id, customer_id, status, customers!inner(mobile)')
      .eq('booking_code', cleanCode)
      .eq('customers.mobile', cleanMobile)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!booking) {
      return jsonResponse({ error: 'Booking not found for this mobile number.' }, 404);
    }
    if (booking.status !== 'Completed') {
      return jsonResponse({ error: 'Feedback can only be submitted after the service is Completed.' }, 400);
    }

    const { data: existing } = await admin
      .from('customer_feedback')
      .select('id')
      .eq('booking_id', booking.id)
      .maybeSingle();

    if (existing) {
      return jsonResponse({ error: 'Feedback has already been submitted for this booking.' }, 409);
    }

    const { data: inserted, error: insertErr } = await admin
      .from('customer_feedback')
      .insert({
        booking_id: booking.id,
        customer_id: booking.customer_id,
        rating: numericRating,
        comments: (comments ?? '').trim() || null,
        is_published: numericRating >= 4,
      })
      .select('id, rating, comments, created_at')
      .single();

    if (insertErr) throw insertErr;

    return jsonResponse({ feedback: inserted }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to submit feedback.';
    return jsonResponse({ error: message }, 500);
  }
});
