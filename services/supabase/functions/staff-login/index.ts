import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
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
    const { identifier, password } = await req.json();
    const rawId = String(identifier ?? '').trim();
    const cleanPassword = String(password ?? '');

    if (!rawId || !cleanPassword) {
      return jsonResponse({ error: 'Mobile number (or official Admin Gmail) and password are required.' }, 400);
    }

    const admin = getSupabaseAdmin();
    let authEmail = '';

    if (rawId.includes('@')) {
      authEmail = rawId.toLowerCase();
    } else {
      const cleanMobile = normalizeMobile(rawId);
      if (!isValidIndianMobile(cleanMobile)) {
        return jsonResponse({ error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.' }, 400);
      }

      const { data: staffRow, error: staffErr } = await admin
        .from('staff_profiles')
        .select('id, is_active')
        .eq('mobile', cleanMobile)
        .maybeSingle();

      if (staffErr || !staffRow) {
        return jsonResponse({ error: 'Invalid mobile number or password.' }, 401);
      }
      if (!staffRow.is_active) {
        return jsonResponse({ error: 'This staff account is inactive. Contact Owner/Admin.' }, 403);
      }

      const { data: userRes, error: uErr } = await admin.auth.admin.getUserById(staffRow.id);
      if (uErr || !userRes.user?.email) {
        return jsonResponse({ error: 'Staff auth record not found.' }, 401);
      }
      authEmail = userRes.user.email;
    }

    const url = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: signInData, error: signInErr } = await client.auth.signInWithPassword({
      email: authEmail,
      password: cleanPassword,
    });

    if (signInErr || !signInData.session || !signInData.user) {
      return jsonResponse({ error: 'Invalid mobile number or password.' }, 401);
    }

    const { data: profile } = await admin
      .from('staff_profiles')
      .select('*')
      .eq('id', signInData.user.id)
      .maybeSingle();

    if (!profile || !profile.is_active) {
      return jsonResponse({ error: 'This staff account is inactive or missing a valid role profile.' }, 403);
    }

    return jsonResponse({
      session: {
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
      },
      profile,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Login failed.';
    return jsonResponse({ error: message }, 500);
  }
});
