import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, PhoneCall, MessageCircle, AlertCircle } from 'lucide-react';
import { invokeFunction } from '../lib/invokeFunction';
import { supabase } from '../lib/supabase';
import {
  AC_BRANDS,
  AC_TYPES,
  BUSINESS_INFO,
  SERVICE_TYPES,
  TIME_SLOTS,
} from '../lib/constants';
import { buildWhatsAppLink, isValidIndianMobile, normalizeMobile } from '../lib/formatters';

interface BookingSuccessResult {
  booking_code: string;
  status: string;
  preferred_date: string;
  preferred_slot: string;
  service_type: string;
}

export function PublicBookingForm({ source = 'website' }: { source?: 'website' | 'qr' }) {
  const { t } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);

  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [alternateMobile, setAlternateMobile] = useState('');
  const [serviceType, setServiceType] = useState<'AC Installation' | 'AC Servicing'>('AC Servicing');
  const [acBrand, setAcBrand] = useState<string>('Voltas');
  const [acType, setAcType] = useState<'Split' | 'Window'>('Split');
  const [unitCount, setUnitCount] = useState(1);
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [livePhone, setLivePhone] = useState<string>(BUSINESS_INFO.phone);
  const [liveWhatsapp, setLiveWhatsapp] = useState<string>(BUSINESS_INFO.whatsapp);
  const [landmark, setLandmark] = useState('');
  const [preferredDate, setPreferredDate] = useState(today);
  const [preferredSlot, setPreferredSlot] = useState<string>(TIME_SLOTS[0]);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingSuccessResult | null>(null);

  const loadSiteAreas = useCallback(async () => {
    const { data } = await supabase.rpc('get_public_site_data');
    const company = data?.company as { phone?: string; whatsapp?: string } | undefined;
    if (company?.phone) setLivePhone(company.phone);
    if (company?.whatsapp) setLiveWhatsapp(company.whatsapp);
  }, []);

  useEffect(() => {
    loadSiteAreas();
  }, [loadSiteAreas]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanMobile = normalizeMobile(mobile);
    if (!isValidIndianMobile(cleanMobile)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    const cleanAlt = alternateMobile.trim() ? normalizeMobile(alternateMobile) : '';
    if (cleanAlt && !isValidIndianMobile(cleanAlt)) {
      setError('Alternate mobile number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: fnErr } = await invokeFunction<BookingSuccessResult>('create-public-booking', {
        customer_name: customerName,
        mobile: cleanMobile,
        alternate_mobile: cleanAlt || undefined,
        service_type: serviceType,
        ac_brand: acBrand,
        ac_type: acType,
        unit_count: unitCount,
        address,
        area,
        landmark,
        preferred_date: preferredDate,
        preferred_slot: preferredSlot,
        notes,
        source,
      });

      if (fnErr || !data) throw new Error(fnErr || 'Unable to submit booking.');
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit booking. Please call 9009718857.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const waText = `Hello EKVANT AC SERVICE, I booked ${result.service_type} (Booking ID: ${result.booking_code}) for ${result.preferred_date} (${result.preferred_slot}).`;
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="rounded-full bg-emerald-100 p-3 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h3 className="mt-4 text-2xl font-bold text-ekvant-navy">{t('booking.successTitle')}</h3>
          <p className="mt-2 max-w-md text-sm text-slate-600">{t('booking.successMsg')}</p>

          <div className="mt-5 w-full max-w-sm rounded-2xl bg-ekvant-surface p-4 ring-1 ring-ekvant-royal/20">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Unique Booking ID</p>
            <p className="mt-1 text-2xl font-extrabold tracking-wide text-ekvant-royal">{result.booking_code}</p>
            <p className="mt-2 text-xs text-slate-600">
              {result.service_type} • {result.preferred_date} • {result.preferred_slot}
            </p>
          </div>

          <div className="mt-4 w-full max-w-md rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">
              Important: Please take a screenshot of this Booking / Tracking ID or save it to track your order status anytime.
            </p>
            <p className="mt-1 text-[11px] text-amber-800">
              कृपया इस बुकिंग / ट्रैकिंग आईडी का स्क्रीनशॉट ले लें या इसे याद रखें, ताकि भविष्य में कभी भी आप अपना ऑर्डर स्टेटस देख सकें।
            </p>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href={`tel:${livePhone}`}
              className="inline-flex items-center gap-2 rounded-xl bg-ekvant-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-ekvant-royal"
            >
              <PhoneCall className="h-4 w-4" />
              Call Customer Care
            </a>
            <a
              href={buildWhatsAppLink(liveWhatsapp, waText)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Confirmation
            </a>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setCustomerName('');
                setMobile('');
                setAlternateMobile('');
                setAddress('');
                setNotes('');
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Book Another Service
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
      <div className="mb-6">
        <h3 className="text-xl font-bold text-ekvant-navy sm:text-2xl">{t('booking.title')}</h3>
        <p className="mt-1 text-sm text-slate-600">{t('booking.subtitle')}</p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.customerName')} *</label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Rajesh Sharma"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none focus:ring-2 focus:ring-ekvant-cyan/30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.mobile')} *</label>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            required
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="98XXXXXXXX"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none focus:ring-2 focus:ring-ekvant-cyan/30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.alternateMobile')}</label>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={alternateMobile}
            onChange={(e) => setAlternateMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="Optional 2nd number"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none focus:ring-2 focus:ring-ekvant-cyan/30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.serviceType')} *</label>
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value as 'AC Installation' | 'AC Servicing')}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          >
            {SERVICE_TYPES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.acBrand')} *</label>
          <select
            value={acBrand}
            onChange={(e) => setAcBrand(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          >
            {AC_BRANDS.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.acType')} *</label>
          <select
            value={acType}
            onChange={(e) => setAcType(e.target.value as 'Split' | 'Window')}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          >
            {AC_TYPES.map((at) => (
              <option key={at} value={at}>
                {at}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.unitCount')} *</label>
          <input
            type="number"
            min={1}
            max={200}
            required
            value={unitCount}
            onChange={(e) => setUnitCount(Number(e.target.value) || 1)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700">{t('booking.address')} *</label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House / Flat / Shop No., Street Name"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.area')} *</label>
          <input
            type="text"
            required
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Enter your city, area, or colony"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.landmark')}</label>
          <input
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder="Near Temple / School / Square"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.date')} *</label>
          <input
            type="date"
            min={today}
            required
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">{t('booking.slot')} *</label>
          <select
            value={preferredSlot}
            onChange={(e) => setPreferredSlot(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700">{t('booking.notes')}</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Floor info, outdoor unit access, or special instructions"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 w-full rounded-xl bg-ekvant-royal py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-ekvant-navy disabled:opacity-60"
      >
        {submitting ? t('booking.submitting') : t('booking.submit')}
      </button>
    </form>
  );
}
