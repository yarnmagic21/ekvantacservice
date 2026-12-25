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

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildWhatsAppLink(mobile: string, message?: string): string {
  const clean = normalizeMobile(mobile);
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/91${clean}${text}`;
}

export function buildGoogleMapsLink(
  address: string,
  area?: string,
  landmark?: string | null,
  notes?: string | null,
): string {
  const gpsMatch = notes?.match(/https:\/\/maps\.google\.com\/\?q=(-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?)/);
  if (gpsMatch?.[1]) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gpsMatch[1])}`;
  }
  const query = [address, area, landmark, 'India']
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function computeInvoiceAmounts(input: {
  serviceCharge: number;
  materialCharge: number;
  discount: number;
  taxRate: number;
  paidAmount: number;
}) {
  const subtotal = Math.max(0, input.serviceCharge + input.materialCharge - input.discount);
  const taxAmount = Math.round(subtotal * (input.taxRate / 100) * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
  const pendingAmount = Math.max(0, Math.round((totalAmount - input.paidAmount) * 100) / 100);
  return { subtotal, taxAmount, totalAmount, pendingAmount };
}
