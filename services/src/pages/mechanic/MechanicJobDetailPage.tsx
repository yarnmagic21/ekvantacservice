import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Camera, MapPin, PhoneCall, Plus, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { buildGoogleMapsLink } from '../../lib/formatters';
import type { Booking, BookingJobDetails, BookingStatus } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function MechanicJobDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [details, setDetails] = useState<BookingJobDetails | null>(null);
  const [parts, setParts] = useState<Array<{ name: string; qty: number; cost: number }>>([]);
  const [notes, setNotes] = useState('');
  const [customerConfName, setCustomerConfName] = useState('');
  const [customerConfirmed, setCustomerConfirmed] = useState(false);
  const [beforeUrls, setBeforeUrls] = useState<string[]>([]);
  const [afterUrls, setAfterUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    if (!bookingId || !profile?.id) return;
    const [bRes, dRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('*, customer:customers(full_name, mobile)')
        .eq('id', bookingId)
        .eq('assigned_mechanic_id', profile.id)
        .maybeSingle(),
      supabase.from('booking_job_details').select('*').eq('booking_id', bookingId).maybeSingle(),
    ]);

    if (bRes.data) setBooking(bRes.data as unknown as Booking);
    if (dRes.data) {
      const jd = dRes.data as BookingJobDetails;
      setDetails(jd);
      setParts(jd.parts_used ?? []);
      setNotes(jd.completion_notes ?? '');
      setCustomerConfName(jd.customer_confirmation_name ?? '');
      setCustomerConfirmed(jd.customer_confirmed);
      setBeforeUrls(jd.before_photo_urls ?? []);
      setAfterUrls(jd.after_photo_urls ?? []);
    }
  };

  useEffect(() => {
    load();
  }, [bookingId, profile?.id]);

  useRealtimeSync(['bookings', 'booking_job_details'], load, Boolean(bookingId && profile?.id));

  const ensureJobDetails = async (patch: Partial<BookingJobDetails>) => {
    if (!booking || !profile?.id) return;
    if (!details) {
      await supabase.from('booking_job_details').insert({
        booking_id: booking.id,
        mechanic_id: profile.id,
        before_photo_urls: beforeUrls,
        after_photo_urls: afterUrls,
        parts_used: parts,
        completion_notes: notes,
        customer_confirmation_name: customerConfName,
        customer_confirmed: customerConfirmed,
        ...patch,
      });
    } else {
      await supabase.from('booking_job_details').update(patch).eq('id', details.id);
    }
  };

  const transitionStatus = async (nextStatus: BookingStatus) => {
    if (!booking || !profile?.id) return;
    if (nextStatus === 'Completed' && !customerConfirmed) {
      setMsg('Please confirm customer sign-off before marking Completed.');
      return;
    }

    await supabase.from('bookings').update({ status: nextStatus }).eq('id', booking.id);
    await supabase.from('booking_status_history').insert({
      booking_id: booking.id,
      from_status: booking.status,
      to_status: nextStatus,
      changed_by: profile.id,
      changed_by_role: 'mechanic',
      note: `Mechanic updated status to ${nextStatus}`,
    });

    if (nextStatus === 'Work Started') {
      await ensureJobDetails({ started_at: new Date().toISOString() });
      await supabase.from('staff_profiles').update({ availability_status: 'In Field' }).eq('id', profile.id);
    } else if (nextStatus === 'Completed') {
      await ensureJobDetails({
        parts_used: parts,
        completion_notes: notes,
        customer_confirmation_name: customerConfName || booking.customer?.full_name || 'Customer',
        customer_confirmed: true,
        customer_confirmed_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      });
      await supabase.from('staff_profiles').update({ availability_status: 'Available' }).eq('id', profile.id);
      navigate('/mechanic');
      return;
    }

    setMsg(`Job updated to ${nextStatus}.`);
    load();
  };

  const uploadPhotos = async (kind: 'before' | 'after', files: FileList | null) => {
    if (!files || !booking || !profile?.id) return;
    setUploading(true);
    const paths: string[] = [];
    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${profile.id}/${booking.id}/${kind}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('job-photos').upload(path, file, { upsert: false });
      if (!error) paths.push(path);
    }

    if (kind === 'before') {
      const merged = [...beforeUrls, ...paths];
      setBeforeUrls(merged);
      await ensureJobDetails({ before_photo_urls: merged });
    } else {
      const merged = [...afterUrls, ...paths];
      setAfterUrls(merged);
      await ensureJobDetails({ after_photo_urls: merged });
    }
    setUploading(false);
    setMsg(`Uploaded ${paths.length} ${kind}-service photo(s).`);
    load();
  };

  const saveWorkDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    await ensureJobDetails({
      parts_used: parts,
      completion_notes: notes,
      customer_confirmation_name: customerConfName,
      customer_confirmed: customerConfirmed,
      customer_confirmed_at: customerConfirmed ? new Date().toISOString() : null,
    });
    setMsg('Job notes and parts saved.');
  };

  if (!booking) return <p className="text-sm text-slate-500">Loading job details...</p>;

  return (
    <div className="space-y-5 max-w-3xl">
      <Link to="/mechanic" className="inline-flex items-center gap-1 text-xs font-semibold text-ekvant-royal hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Jobs
      </Link>

      {msg && <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-900">{msg}</div>}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-sm font-extrabold text-ekvant-royal">{booking.booking_code}</span>
            <h2 className="text-lg font-bold text-ekvant-navy">
              {booking.service_type} — {booking.ac_brand} ({booking.ac_type} × {booking.unit_count})
            </h2>
          </div>
          <StatusBadge status={booking.status} />
        </div>
        <p className="text-sm text-slate-700">
          {booking.customer?.full_name} • {booking.address}, {booking.area}
        </p>
        <div className="flex flex-wrap gap-2">
          {booking.customer?.mobile && (
            <a href={`tel:${booking.customer.mobile}`} className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold">
              <PhoneCall className="h-3.5 w-3.5" />
              {booking.customer.mobile}
            </a>
          )}
          {booking.alternate_mobile && (
            <a href={`tel:${booking.alternate_mobile}`} className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold text-slate-700">
              <PhoneCall className="h-3.5 w-3.5" />
              Alt: {booking.alternate_mobile}
            </a>
          )}
          <a
            href={buildGoogleMapsLink(booking.address, booking.area, booking.landmark)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl bg-ekvant-cyanSoft px-3 py-1.5 text-xs font-semibold text-ekvant-navy"
          >
            <MapPin className="h-3.5 w-3.5 text-ekvant-royal" />
            Google Maps
          </a>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {booking.status === 'Accepted' && (
            <button
              type="button"
              onClick={() => transitionStatus('On The Way')}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white"
            >
              Mark On The Way
            </button>
          )}
          {['Accepted', 'On The Way'].includes(booking.status) && (
            <button
              type="button"
              onClick={() => transitionStatus('Work Started')}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white"
            >
              Mark Work Started
            </button>
          )}
          {booking.status === 'Work Started' && (
            <button
              type="button"
              onClick={() => transitionStatus('Completed')}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark Job Completed
            </button>
          )}
        </div>
      </div>

      {/* Photos */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-bold text-ekvant-navy">Before-Service AC Photos ({beforeUrls.length})</h3>
          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-3 text-xs font-semibold text-ekvant-royal">
            <Camera className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload Before Photos'}
            <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => uploadPhotos('before', e.target.files)} />
          </label>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-bold text-ekvant-navy">After-Service AC Photos ({afterUrls.length})</h3>
          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-3 text-xs font-semibold text-ekvant-royal">
            <Camera className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload After Photos'}
            <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => uploadPhotos('after', e.target.files)} />
          </label>
        </div>
      </div>

      {/* Parts, Notes & Customer Confirmation */}
      <form onSubmit={saveWorkDetails} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ekvant-navy">Parts / Material Used &amp; Completion Notes</h3>
          <button
            type="button"
            onClick={() => setParts([...parts, { name: '', qty: 1, cost: 0 }])}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Part
          </button>
        </div>

        {parts.map((part, idx) => (
          <div key={idx} className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Part / Material"
              value={part.name}
              onChange={(e) => {
                const next = [...parts];
                next[idx].name = e.target.value;
                setParts(next);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              placeholder="Qty"
              value={part.qty}
              onChange={(e) => {
                const next = [...parts];
                next[idx].qty = Number(e.target.value) || 1;
                setParts(next);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={0}
              placeholder="Cost ₹"
              value={part.cost}
              onChange={(e) => {
                const next = [...parts];
                next[idx].cost = Number(e.target.value) || 0;
                setParts(next);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        ))}

        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Service completion notes..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />

        <div className="rounded-xl bg-ekvant-surface p-3 space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-ekvant-navy">
            <input
              type="checkbox"
              checked={customerConfirmed}
              onChange={(e) => setCustomerConfirmed(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Customer verified completed work &amp; cooling check
          </label>
          <input
            type="text"
            value={customerConfName}
            onChange={(e) => setCustomerConfName(e.target.value)}
            placeholder="Confirmed by (Customer Name)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          />
        </div>

        <button type="submit" className="rounded-xl bg-ekvant-navy px-4 py-2 text-xs font-semibold text-white">
          Save Job Notes &amp; Confirmation
        </button>
      </form>
    </div>
  );
}
