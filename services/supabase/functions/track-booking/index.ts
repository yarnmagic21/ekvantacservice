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
    const { booking_code, mobile, action, quote_response } = await req.json();
    const cleanCode = (booking_code ?? '').trim().toUpperCase();
    const cleanMobile = normalizeMobile(mobile ?? '');

    if (!cleanCode || !isValidIndianMobile(cleanMobile)) {
      return jsonResponse({ error: 'Enter a valid Booking ID and valid 10-digit Indian mobile number.' }, 400);
    }

    const admin = getSupabaseAdmin();

    if (action === 'respond_quote') {
      const resp = String(quote_response ?? '').toLowerCase();
      if (resp !== 'accepted' && resp !== 'declined') {
        return jsonResponse({ error: 'Invalid quote response.' }, 400);
      }
      const { data: rpcRes, error: rpcErr } = await admin.rpc('respond_to_booking_quote', {
        p_booking_code: cleanCode,
        p_mobile: cleanMobile,
        p_response: resp,
      });
      if (rpcErr) throw rpcErr;
      if (rpcRes?.error) return jsonResponse({ error: rpcRes.error }, 404);
      return jsonResponse(rpcRes);
    }

    const { data: booking, error } = await admin
      .from('bookings')
      .select(`
        id,
        booking_code,
        service_type,
        ac_brand,
        ac_type,
        unit_count,
        area,
        preferred_date,
        preferred_slot,
        rescheduled_date,
        rescheduled_slot,
        status,
        estimated_price,
        estimated_price_note,
        customer_quote_response,
        customer_quote_responded_at,
        created_at,
        customer:customers!inner(full_name, mobile),
        mechanic:staff_profiles!bookings_assigned_mechanic_id_fkey(full_name, mobile)
      `)
      .eq('booking_code', cleanCode)
      .eq('customers.mobile', cleanMobile)
      .maybeSingle();

    if (error) throw error;
    if (!booking) {
      return jsonResponse({ error: 'No matching booking found for that Booking ID and mobile number.' }, 404);
    }

    const { data: history } = await admin
      .from('booking_status_history')
      .select('to_status, note, created_at')
      .eq('booking_id', booking.id)
      .order('created_at', { ascending: true });

    const { data: feedback } = await admin
      .from('customer_feedback')
      .select('rating, comments, created_at')
      .eq('booking_id', booking.id)
      .maybeSingle();

    return jsonResponse({
      booking: {
        booking_code: booking.booking_code,
        customer_name: (booking.customer as { full_name: string }).full_name,
        service_type: booking.service_type,
        ac_brand: booking.ac_brand,
        ac_type: booking.ac_type,
        unit_count: booking.unit_count,
        area: booking.area,
        preferred_date: booking.preferred_date,
        preferred_slot: booking.preferred_slot,
        rescheduled_date: booking.rescheduled_date,
        rescheduled_slot: booking.rescheduled_slot,
        status: booking.status,
        estimated_price: booking.estimated_price ?? null,
        estimated_price_note: booking.estimated_price_note ?? null,
        customer_quote_response: booking.customer_quote_response ?? null,
        customer_quote_responded_at: booking.customer_quote_responded_at ?? null,
        assigned_mechanic_name: (booking.mechanic as { full_name: string; mobile: string } | null)?.full_name ?? null,
        assigned_mechanic_mobile: (booking.mechanic as { full_name: string; mobile: string } | null)?.mobile ?? null,
        created_at: booking.created_at,
      },
      history: history ?? [],
      feedback: feedback ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lookup failed.';
    return jsonResponse({ error: message }, 500);
  }
});
