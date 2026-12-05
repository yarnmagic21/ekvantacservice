import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  customerMobileToAuthEmail,
  getSupabaseAdmin,
  isValidIndianMobile,
  normalizeMobile,
} from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = await req.json();
    const action = body.action as 'register';
    if (action !== 'register') {
      return jsonResponse({ error: 'Unsupported action.' }, 400);
    }

    const fullName = String(body.full_name ?? '').trim();
    const mobile = normalizeMobile(String(body.mobile ?? ''));
    const password = String(body.password ?? '');
    const address = String(body.address ?? '').trim();
    const area = String(body.area ?? '').trim();

    if (fullName.length < 2) {
      return jsonResponse({ error: 'Please enter your full name.' }, 400);
    }
    if (!isValidIndianMobile(mobile)) {
      return jsonResponse({
        error: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400);
    }

    const admin = getSupabaseAdmin();
    const authEmail = customerMobileToAuthEmail(mobile);

    // Check if this mobile already has a customer login
    const { data: existingCust } = await admin
      .from('customers')
      .select('id, auth_user_id')
      .eq('mobile', mobile)
      .maybeSingle();

    if (existingCust?.auth_user_id) {
      return jsonResponse({
        error: 'This mobile number is already registered. Please sign in with your password.',
      }, 409);
    }

    const { data: createdUser, error: userErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, mobile, role: 'customer' },
    });

    if (userErr || !createdUser.user) {
      return jsonResponse({
        error: userErr?.message?.includes('already')
          ? 'This mobile number is already registered. Please sign in with your password.'
          : (userErr?.message ?? 'Unable to create customer account.'),
      }, 400);
    }

    if (existingCust) {
      const { error: updErr } = await admin
        .from('customers')
        .update({
          full_name: fullName,
          auth_user_id: createdUser.user.id,
          ...(address ? { address } : {}),
          ...(area ? { area } : {}),
        })
        .eq('id', existingCust.id);
      if (updErr) throw updErr;
    } else {
      const { error: insErr } = await admin
        .from('customers')
        .insert({
          full_name: fullName,
          mobile,
          address: address || '',
          area: area || 'Ratlam City',
          auth_user_id: createdUser.user.id,
        });
      if (insErr) {
        await admin.auth.admin.deleteUser(createdUser.user.id);
        throw insErr;
      }
    }

    return jsonResponse({ success: true, mobile }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    return jsonResponse({ error: message }, 500);
  }
});
