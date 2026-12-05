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
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace('Bearer ', '').trim();
    if (!jwt) {
      return jsonResponse({ error: 'Authentication required.' }, 401);
    }

    const admin = getSupabaseAdmin();
    const { data: callerAuth, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !callerAuth.user) {
      return jsonResponse({ error: 'Invalid session.' }, 401);
    }

    const { data: staff } = await admin
      .from('staff_profiles')
      .select('id, role, is_active')
      .eq('id', callerAuth.user.id)
      .maybeSingle();

    if (!staff || !staff.is_active || !['owner_admin', 'customer_care'].includes(staff.role)) {
      return jsonResponse({ error: 'Forbidden.' }, 403);
    }

    const { channel, recipient_mobile, template_key, message_body, related_booking_id } = await req.json();
    const mobile = normalizeMobile(recipient_mobile ?? '');

    if (!['whatsapp', 'sms'].includes(channel) || !isValidIndianMobile(mobile) || !message_body) {
      return jsonResponse({ error: 'Valid channel (whatsapp|sms), valid 10-digit Indian mobile, and message_body are required.' }, 400);
    }

    // Check real messaging provider configuration (NEVER fake success if unconfigured)
    if (channel === 'whatsapp') {
      const waToken = Deno.env.get('WHATSAPP_API_TOKEN');
      const waPhoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');

      if (!waToken || !waPhoneId) {
        const { data: logRow } = await admin
          .from('notification_logs')
          .insert({
            channel: 'whatsapp',
            recipient_mobile: mobile,
            template_key: template_key || 'custom',
            message_body,
            delivery_status: 'provider_not_configured',
            error_message: 'WhatsApp provider credentials (WHATSAPP_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured.',
            related_booking_id: related_booking_id || null,
            created_by: staff.id,
          })
          .select('*')
          .single();

        return jsonResponse({
          sent: false,
          delivery_status: 'provider_not_configured',
          message: 'WhatsApp provider is not connected. Use the WhatsApp chat link shortcut instead.',
          log: logRow,
        }, 200);
      }

      const waRes = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: `91${mobile}`,
          type: 'text',
          text: { body: message_body },
        }),
      });
      const waJson = await waRes.json();
      const ok = waRes.ok && Boolean(waJson?.messages?.[0]?.id);

      const { data: logRow } = await admin
        .from('notification_logs')
        .insert({
          channel: 'whatsapp',
          recipient_mobile: mobile,
          template_key: template_key || 'custom',
          message_body,
          delivery_status: ok ? 'sent' : 'failed',
          provider_message_id: waJson?.messages?.[0]?.id ?? null,
          error_message: ok ? null : JSON.stringify(waJson),
          related_booking_id: related_booking_id || null,
          created_by: staff.id,
        })
        .select('*')
        .single();

      return jsonResponse({ sent: ok, delivery_status: ok ? 'sent' : 'failed', log: logRow }, ok ? 200 : 502);
    }

    // SMS channel
    const smsWebhookUrl = Deno.env.get('SMS_PROVIDER_WEBHOOK_URL');
    const smsApiKey = Deno.env.get('SMS_PROVIDER_API_KEY');
    if (!smsWebhookUrl || !smsApiKey) {
      const { data: logRow } = await admin
        .from('notification_logs')
        .insert({
          channel: 'sms',
          recipient_mobile: mobile,
          template_key: template_key || 'custom',
          message_body,
          delivery_status: 'provider_not_configured',
          error_message: 'SMS provider credentials (SMS_PROVIDER_WEBHOOK_URL / SMS_PROVIDER_API_KEY) are not configured.',
          related_booking_id: related_booking_id || null,
          created_by: staff.id,
        })
        .select('*')
        .single();

      return jsonResponse({
        sent: false,
        delivery_status: 'provider_not_configured',
        message: 'SMS provider is not connected.',
        log: logRow,
      }, 200);
    }

    const smsRes = await fetch(smsWebhookUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${smsApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ to: `91${mobile}`, message: message_body }),
    });
    const smsText = await smsRes.text();
    const smsOk = smsRes.ok;

    const { data: logRow } = await admin
      .from('notification_logs')
      .insert({
        channel: 'sms',
        recipient_mobile: mobile,
        template_key: template_key || 'custom',
        message_body,
        delivery_status: smsOk ? 'sent' : 'failed',
        error_message: smsOk ? null : smsText,
        related_booking_id: related_booking_id || null,
        created_by: staff.id,
      })
      .select('*')
      .single();

    return jsonResponse({ sent: smsOk, delivery_status: smsOk ? 'sent' : 'failed', log: logRow }, smsOk ? 200 : 502);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Notification dispatch failed.';
    return jsonResponse({ error: message }, 500);
  }
});
