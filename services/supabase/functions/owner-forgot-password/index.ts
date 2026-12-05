import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

const ALLOWED_OWNER_EMAIL = 'ekvantgroup.info@gmail.com';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const { email, redirect_to } = await req.json();
    const cleanEmail = String(email ?? '').trim().toLowerCase();

    const admin = getSupabaseAdmin();
    const { data: settings } = await admin
      .from('company_settings')
      .select('email')
      .limit(1)
      .maybeSingle();

    const officialEmail = (settings?.email || ALLOWED_OWNER_EMAIL).trim().toLowerCase();

    if (!cleanEmail || cleanEmail !== officialEmail) {
      return jsonResponse({
        error: `Password reset is strictly allowed only for the official EKVANT Gmail (${officialEmail}). Other emails are blocked.`,
      }, 403);
    }

    const url = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await client.auth.resetPasswordForEmail(officialEmail, {
      redirectTo: typeof redirect_to === 'string' && redirect_to ? redirect_to : undefined,
    });

    if (error) {
      return jsonResponse({ error: error.message }, 400);
    }

    return jsonResponse({
      success: true,
      message: `Password reset link sent to ${officialEmail}. Check Inbox / Spam folder.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to send reset email.';
    return jsonResponse({ error: message }, 500);
  }
});
