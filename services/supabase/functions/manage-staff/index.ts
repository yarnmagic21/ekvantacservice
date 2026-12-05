import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin, isValidIndianMobile, normalizeMobile, staffMobileToAuthEmail } from '../_shared/supabaseAdmin.ts';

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
      return jsonResponse({ error: 'Missing Authorization token.' }, 401);
    }

    const admin = getSupabaseAdmin();
    const { data: callerAuth, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !callerAuth.user) {
      return jsonResponse({ error: 'Invalid or expired session.' }, 401);
    }

    // Verify caller is an active Owner / Super Admin
    const { data: callerProfile } = await admin
      .from('staff_profiles')
      .select('id, role, is_active')
      .eq('id', callerAuth.user.id)
      .maybeSingle();

    if (!callerProfile || !callerProfile.is_active || callerProfile.role !== 'owner_admin') {
      return jsonResponse({ error: 'Forbidden: Only Owner / Super Admin can manage staff accounts.' }, 403);
    }

    const payload = await req.json();
    const action = payload.action as 'create' | 'reset_password' | 'toggle_active';

    if (action === 'create') {
      const mobile = normalizeMobile(payload.mobile ?? '');
      const password = String(payload.password ?? '');
      const fullName = String(payload.full_name ?? '').trim();
      const role = payload.role as 'owner_admin' | 'customer_care' | 'mechanic';

      if (!isValidIndianMobile(mobile)) {
        return jsonResponse({ error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.' }, 400);
      }
      if (password.length < 8) {
        return jsonResponse({ error: 'Password must be at least 8 characters.' }, 400);
      }
      if (!fullName) {
        return jsonResponse({ error: 'Full name is required.' }, 400);
      }
      if (!['owner_admin', 'customer_care', 'mechanic'].includes(role)) {
        return jsonResponse({ error: 'Invalid staff role.' }, 400);
      }

      const authEmail = staffMobileToAuthEmail(mobile);
      const { data: createdUser, error: userErr } = await admin.auth.admin.createUser({
        email: authEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, mobile, role },
      });

      if (userErr || !createdUser.user) {
        return jsonResponse({ error: userErr?.message ?? 'Failed to create staff auth user.' }, 400);
      }

      const { data: profile, error: profErr } = await admin
        .from('staff_profiles')
        .insert({
          id: createdUser.user.id,
          role,
          full_name: fullName,
          mobile,
          address: payload.address?.trim() || null,
          experience_years: Number(payload.experience_years) || 0,
          skills: Array.isArray(payload.skills) ? payload.skills : [],
          service_area: payload.service_area?.trim() || null,
          joining_date: payload.joining_date || new Date().toISOString().slice(0, 10),
          availability_status: role === 'mechanic' ? 'Available' : 'Inactive',
          commission_type: payload.commission_type === 'percentage' ? 'percentage' : 'fixed',
          commission_value: Number(payload.commission_value) || 0,
          is_active: true,
        })
        .select('*')
        .single();

      if (profErr) {
        await admin.auth.admin.deleteUser(createdUser.user.id);
        return jsonResponse({ error: profErr.message }, 400);
      }

      return jsonResponse({ staff: profile }, 201);
    }

    if (action === 'reset_password') {
      const staffId = String(payload.staff_id ?? '');
      const newPassword = String(payload.new_password ?? '');
      if (!staffId || newPassword.length < 8) {
        return jsonResponse({ error: 'Staff ID and password (min 8 chars) are required.' }, 400);
      }

      const { error: resetErr } = await admin.auth.admin.updateUserById(staffId, {
        password: newPassword,
      });
      if (resetErr) {
        return jsonResponse({ error: resetErr.message }, 400);
      }

      await admin.from('audit_logs').insert({
        actor_id: callerProfile.id,
        actor_role: 'owner_admin',
        action: 'PASSWORD_RESET',
        table_name: 'staff_profiles',
        record_id: staffId,
        new_data: { reset_by: callerProfile.id },
      });

      return jsonResponse({ success: true });
    }

    if (action === 'toggle_active') {
      const staffId = String(payload.staff_id ?? '');
      const isActive = Boolean(payload.is_active);
      if (!staffId) {
        return jsonResponse({ error: 'Staff ID is required.' }, 400);
      }
      if (staffId === callerProfile.id && !isActive) {
        return jsonResponse({ error: 'You cannot deactivate your own Owner/Admin account.' }, 400);
      }

      const { error: updErr } = await admin
        .from('staff_profiles')
        .update({
          is_active: isActive,
          availability_status: isActive ? 'Available' : 'Inactive',
        })
        .eq('id', staffId);

      if (updErr) return jsonResponse({ error: updErr.message }, 400);

      await admin.auth.admin.updateUserById(staffId, {
        ban_duration: isActive ? 'none' : '876000h',
      });

      return jsonResponse({ success: true, is_active: isActive });
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    return jsonResponse({ error: message }, 500);
  }
});
