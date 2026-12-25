import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Camera, MapPin, PhoneCall, Plus, CheckCircle2, IndianRupee, QrCode } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { buildGoogleMapsLink, formatINR } from '../../lib/formatters';
import type { Booking, BookingJobDetails, BookingStatus } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function MechanicJobDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [details, setDetails] = useState<BookingJobDetails | null>(null);
  const [parts, setParts] = useState<Array<{ name: string; qty: number; cost: number }>>([]);
  const [serviceCharge, setServiceCharge] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI'>('Cash');
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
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
      const cleanParts = parts.filter((p) => p.name.trim());
      const partsTotal = cleanParts.reduce((s, p) => s + (Number(p.qty) || 1) * (Number(p.cost) || 0), 0);
      const svcCharge = Number(serviceCharge) || 0;
      const finalTotal = svcCharge + partsTotal;
      const paidAmt = Number(paymentAmount) || finalTotal;

      await ensureJobDetails({
        parts_used: cleanParts,
        completion_notes: notes,
        customer_confirmation_name: customerConfName || booking.customer?.full_name || 'Customer',
        customer_confirmed: true,
        customer_confirmed_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      });

      // Auto-generate invoice from mechanic payment
      const ym = new Date().toISOString().slice(0, 7).replace('-', '');
      const rand = Math.floor(1000 + Math.random() * 9000);
      const pendingAmt = Math.max(0, finalTotal - paidAmt);
      const invStatus = pendingAmt === 0 ? 'Paid' : paidAmt > 0 ? 'Partial' : 'Unpaid';
      const partsSummary = cleanParts.map((p) => `${p.name} x${Number(p.qty) || 1} (₹${Number(p.cost) || 0})`).join(', ');

      const { data: createdInv } = await supabase
        .from('invoices')
        .insert({
          invoice_number: `EKV-INV-${ym}-${rand}`,
          booking_id: booking.id,
          customer_id: booking.customer_id,
          service_charge: svcCharge,
          material_charge: partsTotal,
          discount: 0,
          tax_rate: 0,
          tax_amount: 0,
          subtotal: finalTotal,
          total_amount: finalTotal,
          paid_amount: paidAmt,
          pending_amount: pendingAmt,
          status: invStatus,
          notes: `Payment Mode: ${paymentMode}${partsSummary ? ` | Parts: ${partsSummary}` : ''}`,
        })
        .select('id')
        .single();

      if (createdInv?.id && paidAmt > 0) {
        await supabase.from('payments').insert({
          invoice_id: createdInv.id,
          amount: paidAmt,
          payment_method: paymentMode,
          notes: `Collected by mechanic (${paymentMode}) on job completion`,
        });
      }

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
            href={buildGoogleMapsLink(booking.address, booking.area, booking.landmark, booking.notes)}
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
                next[idx].qty = e.target.value === '' ? ('' as unknown as number) : Number(e.target.value);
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
                next[idx].cost = e.target.value === '' ? ('' as unknown as number) : Number(e.target.value);
                setParts(next);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        ))}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Service Charge (₹)</label>
            <input
              type="number"
              min={0}
              value={serviceCharge}
              onChange={(e) => {
                const val = e.target.value === '' ? ('' as unknown as number) : Number(e.target.value);
                setServiceCharge(val);
                const pTotal = parts.reduce((s, p) => s + (Number(p.qty) || 1) * (Number(p.cost) || 0), 0);
                setPaymentAmount((Number(val) || 0) + pTotal);
              }}
              placeholder="e.g. 500"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col justify-end rounded-xl bg-ekvant-surface px-3 py-2 text-xs">
            <span className="text-slate-600">Parts Total: <strong>{formatINR(parts.reduce((s, p) => s + (Number(p.qty) || 1) * (Number(p.cost) || 0), 0))}</strong></span>
            <span className="text-sm font-extrabold text-ekvant-navy">
              Final Total: {formatINR((Number(serviceCharge) || 0) + parts.reduce((s, p) => s + (Number(p.qty) || 1) * (Number(p.cost) || 0), 0))}
            </span>
          </div>
        </div>

        {booking.status === 'Work Started' && (
          <div className="rounded-2xl border border-ekvant-royal/20 bg-ekvant-surface/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-ekvant-navy flex items-center gap-1.5">
                <IndianRupee className="h-4 w-4 text-ekvant-royal" />
                Collect Payment (Generates Invoice)
              </h4>
              <div className="flex gap-1.5">
                {(['Cash', 'UPI'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaymentMode(mode)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${
                      paymentMode === mode ? 'bg-ekvant-royal text-white' : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                {paymentMode === 'UPI' ? 'Enter UPI Amount (₹) for Dynamic QR' : 'Cash Received (₹)'}
              </label>
              <input
                type="number"
                min={0}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value === '' ? ('' as unknown as number) : Number(e.target.value))}
                placeholder="e.g. 500"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold"
              />
            </div>

            {paymentMode === 'UPI' && (Number(paymentAmount) || 0) > 0 && (
              <div className="flex flex-col items-center rounded-xl bg-white p-4 border border-slate-200 text-center">
                <p className="text-xs font-bold text-ekvant-navy flex items-center gap-1 mb-2">
                  <QrCode className="h-4 w-4 text-ekvant-royal" />
                  Scan &amp; Pay {formatINR(Number(paymentAmount) || 0)}
                </p>
                <QRCodeCanvas
                  value={`upi://pay?pa=9302291500@ybl&pn=EKVANT%20AC%20SERVICE&am=${Number(paymentAmount) || 0}&cu=INR`}
                  size={160}
                  level="M"
                />
                <p className="mt-2 text-[11px] font-semibold text-slate-600">UPI ID: 9302291500@ybl</p>
              </div>
            )}
          </div>
        )}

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
