import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export function getSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Edge Function environment.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function normalizeMobile(input: string): string {
  const digits = (input ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

const BLOCKED_FAKE_MOBILES = new Set([
  '9876543210',
  '9999999999',
  '8888888888',
  '7777777777',
  '6666666666',
]);

export function isValidIndianMobile(input: string): boolean {
  const clean = normalizeMobile(input);
  if (!/^[6-9][0-9]{9}$/.test(clean)) return false;
  if (/^(\d)\1{9}$/.test(clean)) return false;
  if (BLOCKED_FAKE_MOBILES.has(clean)) return false;
  return true;
}

export function staffMobileToAuthEmail(mobile: string): string {
  return `${normalizeMobile(mobile)}@staff.ekvant.internal`;
}

export function customerMobileToAuthEmail(mobile: string): string {
  return `${normalizeMobile(mobile)}@customer.ekvant.internal`;
}
