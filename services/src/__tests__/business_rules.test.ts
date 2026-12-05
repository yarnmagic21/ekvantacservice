import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildGoogleMapsLink,
  buildWhatsAppLink,
  computeInvoiceAmounts,
  customerMobileToAuthEmail,
  isValidIndianMobile,
  normalizeMobile,
  staffMobileToAuthEmail,
} from '../lib/formatters';
import { SERVICE_TYPES } from '../lib/constants';
import en from '../i18n/en.json';
import hi from '../i18n/hi.json';

function walkDir(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) results.push(...walkDir(full));
    else results.push(full);
  }
  return results;
}

describe('EKVANT Business & Security Rules', () => {
  it('normalizes and strictly validates real Indian mobile numbers', () => {
    expect(normalizeMobile('9009718857')).toBe('9009718857');
    expect(normalizeMobile('+91 90097-18857')).toBe('9009718857');
    expect(normalizeMobile('09009718857')).toBe('9009718857');
    expect(staffMobileToAuthEmail('9009718857')).toBe('9009718857@staff.ekvant.internal');
    expect(customerMobileToAuthEmail('9009718857')).toBe('9009718857@customer.ekvant.internal');

    expect(isValidIndianMobile('9009718857')).toBe(true);
    expect(isValidIndianMobile('6350123456')).toBe(true);
    expect(isValidIndianMobile('930169962')).toBe(false);
    expect(isValidIndianMobile('1234567890')).toBe(false);
    expect(isValidIndianMobile('9999999999')).toBe(false);
    expect(isValidIndianMobile('9876543210')).toBe(false);
  });

  it('computes invoice totals, tax, and pending balance accurately', () => {
    const res = computeInvoiceAmounts({
      serviceCharge: 1500,
      materialCharge: 500,
      discount: 200,
      taxRate: 18,
      paidAmount: 1000,
    });
    expect(res.subtotal).toBe(1800);
    expect(res.taxAmount).toBe(324);
    expect(res.totalAmount).toBe(2124);
    expect(res.pendingAmount).toBe(1124);
  });

  it('generates valid WhatsApp and Google Maps navigation links', () => {
    expect(buildWhatsAppLink('9009718857')).toBe('https://wa.me/919009718857');
    expect(buildGoogleMapsLink('Vijay Nagar', 'Indore')).toContain('google.com/maps/search');
  });

  it('does not hardcode Ratlam or old email in frontend src/', () => {
    const srcFiles = walkDir(join(process.cwd(), 'src'));
    for (const file of srcFiles) {
      if (file.includes('__tests__')) continue;
      const content = readFileSync(file, 'utf8').toLowerCase();
      expect(content).not.toContain('ratlam');
      expect(content).not.toContain('रतलाम');
      expect(content).not.toContain('ekvantgroup.office@gmail.com');
    }
  });

  it('does NOT advertise AC Repairing at launch in service constants or translations', () => {
    expect(SERVICE_TYPES).toEqual(['AC Installation', 'AC Servicing']);
    const enText = JSON.stringify(en).toLowerCase();
    const hiText = JSON.stringify(hi).toLowerCase();
    expect(enText).not.toContain('ac repairing');
    expect(hiText).not.toContain('ac repairing');
  });

  it('never references SUPABASE_SERVICE_ROLE_KEY in frontend src/', () => {
    const srcFiles = walkDir(join(process.cwd(), 'src'));
    for (const file of srcFiles) {
      if (file.includes('__tests__')) continue;
      const content = readFileSync(file, 'utf8');
      expect(content).not.toContain('SERVICE_ROLE_KEY');
      expect(content).not.toContain('service_role');
    }
  });

  it('enforces RLS on every public table in 003_rls_policies.sql', () => {
    const schemaSql = readFileSync(join(process.cwd(), 'supabase/migrations/001_schema.sql'), 'utf8');
    const rlsSql = readFileSync(join(process.cwd(), 'supabase/migrations/003_rls_policies.sql'), 'utf8');

    const tableMatches = [...schemaSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z_]+)/g)].map((m) => m[1]);
    expect(tableMatches.length).toBeGreaterThanOrEqual(19);
    for (const table of tableMatches) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });
});
