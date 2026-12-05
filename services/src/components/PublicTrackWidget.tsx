import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, Star, AlertCircle, CheckCircle2, PhoneCall, MessageCircle, Wrench, IndianRupee, ThumbsUp, ThumbsDown } from 'lucide-react';
import { invokeFunction } from '../lib/invokeFunction';
import { supabase } from '../lib/supabase';
import { BUSINESS_INFO } from '../lib/constants';
import { buildWhatsAppLink, formatDate, formatDateTime, formatINR, isValidIndianMobile, normalizeMobile } from '../lib/formatters';
import { StatusBadge } from './StatusBadge';

interface TrackResponse {
  booking: {
    booking_code: string;
    customer_name: string;
    service_type: string;
    ac_brand: string;
    ac_type: string;
    unit_count: number;
    area: string;
    preferred_date: string;
    preferred_slot: string;
    rescheduled_date: string | null;
    rescheduled_slot: string | null;
    status: string;
    estimated_price?: number | null;
    estimated_price_note?: string | null;
    customer_quote_response?: 'pending' | 'accepted' | 'declined' | null;
    customer_quote_responded_at?: string | null;
    assigned_mechanic_name: string | null;
    assigned_mechanic_mobile?: string | null;
    created_at: string;
  };
  history: Array<{ to_status: string; note: string | null; created_at: string }>;
  feedback: { rating: number; comments: string | null; created_at: string } | null;
}

export function PublicTrackWidget() {
  const { t } = useTranslation();
  const [bookingCode, setBookingCode] = useState('');
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackResponse | null>(null);

  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [quoteResponding, setQuoteResponding] = useState(false);

  const fetchTracking = useCallback(async (code: string, mob: string): Promise<{ res: TrackResponse | null; err: string | null }> => {
    const { data: rpcData, error: rpcErr } = await supabase.rpc('get_public_booking_track', {
      p_booking_code: code,
      p_mobile: mob,
    });
    if (!rpcErr && rpcData) {
      const parsed = rpcData as TrackResponse & { error?: string };
      if (parsed.error) return { res: null, err: parsed.error };
      if (parsed.booking) return { res: parsed, err: null };
    }
    const { data: fnRes, error: fnErr } = await invokeFunction<TrackResponse>('track-booking', {
      booking_code: code,
      mobile: mob,
    });
    return { res: fnRes, err: fnErr };
  }, []);

  const refreshLookup = useCallback(async (code: string, mob: string) => {
    const { res } = await fetchTracking(code, mob);
    if (res) setData(res);
  }, [fetchTracking]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qCode = params.get('code')?.trim().toUpperCase() || '';
    const qMob = normalizeMobile(params.get('mobile') || '');
    if (qCode && isValidIndianMobile(qMob)) {
      setBookingCode(qCode);
      setMobile(qMob);
      setLoading(true);
      fetchTracking(qCode, qMob).then(({ res, err }) => {
        if (res) setData(res);
        else if (err) setError(err);
        setLoading(false);
      });
    }
  }, [fetchTracking]);

  useEffect(() => {
    if (!data?.booking.booking_code) return;
    const cleanMob = normalizeMobile(mobile);
    if (!/^[0-9]{10}$/.test(cleanMob)) return;

    const timer = window.setInterval(() => {
      refreshLookup(data.booking.booking_code, cleanMob);
    }, 15000);
    const onFocus = () => refreshLookup(data.booking.booking_code, cleanMob);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [data?.booking.booking_code, mobile, refreshLookup]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedbackMsg(null);
    const cleanMobile = normalizeMobile(mobile);
    if (!bookingCode.trim() || !isValidIndianMobile(cleanMobile)) {
      setError('Enter your Booking ID and a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      const { res, err: fnErr } = await fetchTracking(bookingCode.trim().toUpperCase(), cleanMobile);
      if (fnErr || !res) throw new Error(fnErr || 'No matching booking found.');
      setData(res);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Unable to locate booking.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuoteResponse = async (response: 'accepted' | 'declined') => {
    if (!data) return;
    setQuoteResponding(true);
    setError(null);
    const cleanMob = normalizeMobile(mobile);
    try {
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('respond_to_booking_quote', {
        p_booking_code: data.booking.booking_code,
        p_mobile: cleanMob,
        p_response: response,
      });
      if (rpcErr) throw rpcErr;
      const parsed = rpcRes as { error?: string } | null;
      if (parsed?.error) throw new Error(parsed.error);
      await refreshLookup(data.booking.booking_code, cleanMob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your response.');
    } finally {
      setQuoteResponding(false);
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setFeedbackSubmitting(true);
    setError(null);
    try {
      const { data: res, error: fnErr } = await invokeFunction<{ feedback: TrackResponse['feedback'] }>('submit-feedback', {
        booking_code: data.booking.booking_code,
        mobile: normalizeMobile(mobile),
        rating,
        comments,
      });
      if (fnErr || !res) throw new Error(fnErr || 'Unable to submit feedback.');
      setData({ ...data, feedback: res.feedback });
      setFeedbackMsg('Thank you! Your feedback has been recorded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
      <h3 className="text-xl font-bold text-ekvant-navy sm:text-2xl">{t('track.title')}</h3>
      <p className="mt-1 text-sm text-slate-600">{t('track.subtitle')}</p>

      <form onSubmit={handleTrack} className="mt-5 grid gap-3 sm:grid-cols-3">
        <input
          type="text"
          required
          value={bookingCode}
          onChange={(e) => setBookingCode(e.target.value)}
          placeholder={t('track.bookingId')}
          className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm uppercase focus:border-ekvant-royal focus:outline-none"
        />
        <input
          type="tel"
          inputMode="numeric"
          maxLength={10}
          required
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder={t('track.mobile')}
          className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-ekvant-royal focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-ekvant-royal px-4 py-2.5 text-sm font-semibold text-white hover:bg-ekvant-navy disabled:opacity-60"
        >
          <Search className="h-4 w-4" />
          {loading ? 'Checking...' : t('track.checkBtn')}
        </button>
      </form>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <div className="mt-6 space-y-5 border-t border-slate-100 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ekvant-surface p-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">Booking ID: {data.booking.booking_code}</p>
              <p className="text-base font-bold text-ekvant-navy">
                {data.booking.service_type} — {data.booking.ac_brand} ({data.booking.ac_type} × {data.booking.unit_count})
              </p>
              <p className="text-xs text-slate-600">
                Area: {data.booking.area} • Date:{' '}
                {formatDate(data.booking.rescheduled_date || data.booking.preferred_date)} (
                {data.booking.rescheduled_slot || data.booking.preferred_slot})
              </p>
            </div>
            <StatusBadge status={data.booking.status} />
          </div>

          {data.booking.estimated_price != null && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-800">
                    <IndianRupee className="h-3.5 w-3.5" />
                    Approximate Service Cost
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-ekvant-navy">
                    {formatINR(data.booking.estimated_price)}
                  </p>
                  {data.booking.estimated_price_note && (
                    <p className="text-xs text-slate-600">{data.booking.estimated_price_note}</p>
                  )}
                </div>

                {data.booking.customer_quote_response === 'accepted' && (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    You confirmed YES • Ready for Technician
                  </span>
                )}
                {data.booking.customer_quote_response === 'declined' && (
                  <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
                    You selected NO (Declined)
                  </span>
                )}
              </div>

              {(!data.booking.customer_quote_response || data.booking.customer_quote_response === 'pending') && (
                <div className="mt-3 border-t border-indigo-200/70 pt-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Kya aap is approximate cost par booking continue karna chahte hain?
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={quoteResponding}
                      onClick={() => handleQuoteResponse('accepted')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Yes, Continue Booking
                    </button>
                    <button
                      type="button"
                      disabled={quoteResponding}
                      onClick={() => handleQuoteResponse('declined')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      No, Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {data.booking.assigned_mechanic_name && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ekvant-cyan/50 bg-ekvant-cyanSoft/30 p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-ekvant-royal p-2 text-white">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-ekvant-royal">
                    Technician Assigned
                  </p>
                  <p className="text-sm font-bold text-ekvant-navy">
                    {data.booking.assigned_mechanic_name}
                  </p>
                  <p className="text-xs text-slate-600">
                    Aapki AC service/installation ke liye ye technician assign kiye gaye hain.
                  </p>
                </div>
              </div>
              {data.booking.assigned_mechanic_mobile && (
                <a
                  href={`tel:${data.booking.assigned_mechanic_mobile}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-ekvant-navy px-4 py-2 text-xs font-semibold text-white hover:bg-ekvant-royal"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Call Mechanic ({data.booking.assigned_mechanic_mobile})
                </a>
              )}
            </div>
          )}

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Status Timeline</h4>
            <ol className="mt-3 space-y-2.5">
              {data.history.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-ekvant-cyan ring-4 ring-ekvant-cyanSoft" />
                  <div>
                    <p className="font-semibold text-slate-800">{item.to_status}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(item.created_at)} {item.note ? `• ${item.note}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={`tel:${BUSINESS_INFO.phone}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-ekvant-navy hover:bg-slate-50"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Call Customer Care ({BUSINESS_INFO.phone})
            </a>
            <a
              href={buildWhatsAppLink(
                BUSINESS_INFO.whatsapp,
                `Hi EKVANT AC SERVICE, checking status for Booking ID ${data.booking.booking_code}.`,
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Support
            </a>
          </div>

          {data.booking.status === 'Completed' && !data.feedback && (
            <form onSubmit={handleFeedback} className="rounded-2xl border border-ekvant-cyan/40 bg-ekvant-cyanSoft/20 p-4">
              <h4 className="text-sm font-bold text-ekvant-navy">{t('track.feedbackTitle')}</h4>
              <div className="mt-2 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share your feedback about our technician and service quality..."
                className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-ekvant-royal focus:outline-none"
              />
              <button
                type="submit"
                disabled={feedbackSubmitting}
                className="mt-3 rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white hover:bg-ekvant-navy disabled:opacity-60"
              >
                {feedbackSubmitting ? 'Saving...' : t('track.submitFeedback')}
              </button>
            </form>
          )}

          {(data.feedback || feedbackMsg) && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {feedbackMsg ||
                  `Your Rating: ${data.feedback?.rating}/5 ${data.feedback?.comments ? `— "${data.feedback.comments}"` : ''}`}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
