import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin, isValidIndianMobile, normalizeMobile } from '../_shared/supabaseAdmin.ts';

interface BookingPayload {
  customer_name: string;
  mobile: string;
  alternate_mobile?: string;
  service_type: 'AC Installation' | 'AC Servicing';
  ac_brand: string;
  ac_type: 'Split' | 'Window';
  unit_count: number;
  address: string;
  area: string;
  landmark?: string;
  preferred_date: string;
  preferred_slot: string;
  notes?: string;
  source?: 'website' | 'qr';
  photo_base64?: string;
  photo_mime?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = (await req.json()) as BookingPayload;
    const mobile = normalizeMobile(body.mobile);
    const customerName = (body.customer_name ?? '').trim();

    if (!customerName || customerName.length < 2) {
      return jsonResponse({ error: 'Please enter a valid customer name.' }, 400);
    }
    if (!isValidIndianMobile(mobile)) {
      return jsonResponse({ error: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.' }, 400);
    }
    const rawAlt = (body.alternate_mobile ?? '').trim();
    const alternateMobile = rawAlt ? normalizeMobile(rawAlt) : null;
    if (alternateMobile && !isValidIndianMobile(alternateMobile)) {
      return jsonResponse({ error: 'Alternate mobile number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.' }, 400);
    }
    if (body.service_type !== 'AC Installation' && body.service_type !== 'AC Servicing') {
      return jsonResponse({ error: 'Service type must be AC Installation or AC Servicing.' }, 400);
    }
    if (body.ac_type !== 'Split' && body.ac_type !== 'Window') {
      return jsonResponse({ error: 'AC type must be Split or Window.' }, 400);
    }
    if (!body.address?.trim() || !body.area?.trim() || !body.ac_brand?.trim()) {
      return jsonResponse({ error: 'AC brand, complete address, and area/locality are required.' }, 400);
    }
    if (!body.preferred_date || !body.preferred_slot) {
      return jsonResponse({ error: 'Preferred service date and time slot are required.' }, 400);
    }

    const unitCount = Math.min(200, Math.max(1, Number(body.unit_count) || 1));
    const admin = getSupabaseAdmin();

    // 1. Upsert or find customer by 10-digit mobile
    const { data: existingCustomer } = await admin
      .from('customers')
      .select('id')
      .eq('mobile', mobile)
      .maybeSingle();

    let customerId = existingCustomer?.id as string | undefined;

    if (!customerId) {
      const { data: createdCustomer, error: custErr } = await admin
        .from('customers')
        .insert({
          full_name: customerName,
          mobile,
          address: body.address.trim(),
          area: body.area.trim(),
          landmark: body.landmark?.trim() || null,
        })
        .select('id')
        .single();
      if (custErr) throw custErr;
      customerId = createdCustomer.id;
    } else {
      await admin
        .from('customers')
        .update({
          full_name: customerName,
          address: body.address.trim(),
          area: body.area.trim(),
          landmark: body.landmark?.trim() || null,
        })
        .eq('id', customerId);
    }

    // 2. Optional AC photo upload into private booking-photos bucket
    let customerPhotoPath: string | null = null;
    if (body.photo_base64 && body.photo_mime) {
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedMimes.includes(body.photo_mime)) {
        return jsonResponse({ error: 'Unsupported photo format. Use JPEG, PNG, or WebP.' }, 400);
      }
      const base64Clean = body.photo_base64.includes(',')
        ? body.photo_base64.split(',')[1]
        : body.photo_base64;
      const binary = Uint8Array.from(atob(base64Clean), (c) => c.charCodeAt(0));
      if (binary.byteLength > 5 * 1024 * 1024) {
        return jsonResponse({ error: 'Photo must be smaller than 5 MB.' }, 400);
      }
      const ext = body.photo_mime === 'image/png' ? 'png' : body.photo_mime === 'image/webp' ? 'webp' : 'jpg';
      const path = `${customerId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await admin.storage
        .from('booking-photos')
        .upload(path, binary, { contentType: body.photo_mime, upsert: false });
      if (uploadErr) throw uploadErr;
      customerPhotoPath = path;
    }

    // 3. Create booking (trigger generates unique booking_code)
    const { data: booking, error: bookErr } = await admin
      .from('bookings')
      .insert({
        booking_code: '',
        customer_id: customerId,
        alternate_mobile: alternateMobile,
        service_type: body.service_type,
        ac_brand: body.ac_brand.trim(),
        ac_type: body.ac_type,
        unit_count: unitCount,
        address: body.address.trim(),
        area: body.area.trim(),
        landmark: body.landmark?.trim() || null,
        preferred_date: body.preferred_date,
        preferred_slot: body.preferred_slot,
        notes: body.notes?.trim() || null,
        customer_photo_url: customerPhotoPath,
        source: body.source === 'qr' ? 'qr' : 'website',
        status: 'New Booking',
      })
      .select('id, booking_code, status, preferred_date, preferred_slot, service_type')
      .single();

    if (bookErr) throw bookErr;

    // 4. Write initial booking status history
    await admin.from('booking_status_history').insert({
      booking_id: booking.id,
      from_status: null,
      to_status: 'New Booking',
      changed_by: null,
      changed_by_role: 'customer',
      note: `Booked via ${body.source === 'qr' ? 'QR Code' : 'Website'}`,
    });

    // 5. Log system alert + honest WhatsApp status
    await admin.from('notification_logs').insert({
      channel: 'system',
      recipient_mobile: '9009718857',
      template_key: 'new_booking_alert',
      message_body: `New booking ${booking.booking_code} (${booking.service_type}) from ${customerName} (${mobile}) in ${body.area.trim()}.`,
      delivery_status: 'sent',
      related_booking_id: booking.id,
    });

    return jsonResponse({
      booking_code: booking.booking_code,
      status: booking.status,
      preferred_date: booking.preferred_date,
      preferred_slot: booking.preferred_slot,
      service_type: booking.service_type,
    }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to create booking.';
    return jsonResponse({ error: message }, 500);
  }
});
