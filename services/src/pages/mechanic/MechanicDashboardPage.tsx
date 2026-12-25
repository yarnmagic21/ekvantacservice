import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, PhoneCall, CheckCircle, XCircle, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { MECHANIC_AVAILABILITY_STATUSES } from '../../lib/constants';
import { buildGoogleMapsLink, formatDate } from '../../lib/formatters';
import type { Booking, MechanicAvailability } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function MechanicDashboardPage() {
  const { profile, refreshProfile } = useAuth();
  const [jobs, setJobs] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadJobs = async () => {
    if (!profile?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from('bookings')
      .select('*, customer:customers(full_name, mobile)')
      .eq('assigned_mechanic_id', profile.id)
      .in('status', [
        'New Booking',
        'Customer Care Confirmation',
        'Confirmed',
        'Technician Assigned',
        'Accepted',
        'On The Way',
        'Work Started',
        'Rescheduled',
      ])
      .order('preferred_date', { ascending: true });
    setJobs((data as unknown as Booking[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadJobs();
  }, [profile?.id]);

  useRealtimeSync(['bookings', 'staff_profiles'], loadJobs, Boolean(profile?.id));

  const updateAvailability = async (next: MechanicAvailability) => {
    if (!profile?.id) return;
    await supabase.from('staff_profiles').update({ availability_status: next }).eq('id', profile.id);
    await refreshProfile();
  };

  const acceptJob = async (b: Booking) => {
    await supabase.from('bookings').update({ status: 'Accepted' }).eq('id', b.id);
    await supabase.from('booking_status_history').insert({
      booking_id: b.id,
      from_status: b.status,
      to_status: 'Accepted',
      changed_by: profile?.id,
      changed_by_role: 'mechanic',
      note: 'Accepted by mechanic',
    });
    loadJobs();
  };

  const rejectJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    await supabase
      .from('bookings')
      .update({ status: 'Confirmed', rejection_reason: rejectReason.trim() })
      .eq('id', rejectTarget.id);
    await supabase.from('booking_status_history').insert({
      booking_id: rejectTarget.id,
      from_status: rejectTarget.status,
      to_status: 'Confirmed',
      changed_by: profile?.id,
      changed_by_role: 'mechanic',
      note: `Rejected by mechanic: ${rejectReason.trim()}`,
    });
    setRejectTarget(null);
    setRejectReason('');
    loadJobs();
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayJobs = jobs.filter((j) => (j.rescheduled_date || j.preferred_date) <= todayStr);
  const upcomingJobs = jobs.filter((j) => (j.rescheduled_date || j.preferred_date) > todayStr);

  const renderCard = (b: Booking) => (
    <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold text-ekvant-royal">{b.booking_code}</span>
            <StatusBadge status={b.status} />
          </div>
          <p className="mt-1 text-base font-bold text-ekvant-navy">
            {b.service_type} — {b.ac_brand} ({b.ac_type} × {b.unit_count})
          </p>
        </div>
        <span className="rounded-xl bg-ekvant-surface px-3 py-1 text-xs font-semibold text-ekvant-navy">
          {formatDate(b.rescheduled_date || b.preferred_date)} • {b.rescheduled_slot || b.preferred_slot}
        </span>
      </div>

      <div className="rounded-xl bg-ekvant-surface p-3 text-xs space-y-1">
        <p className="font-bold text-slate-900">{b.customer?.full_name}</p>
        <p className="text-slate-700">
          {b.address}, {b.area} {b.landmark ? `(Near ${b.landmark})` : ''}
        </p>
        {b.notes && <p className="text-slate-600">Notes: {b.notes}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {b.customer?.mobile && (
          <a
            href={`tel:${b.customer.mobile}`}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekvant-navy"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            Call {b.customer.mobile}
          </a>
        )}
        {b.alternate_mobile && (
          <a
            href={`tel:${b.alternate_mobile}`}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            Alt {b.alternate_mobile}
          </a>
        )}
        <a
          href={buildGoogleMapsLink(b.address, b.area, b.landmark, b.notes)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-xl border border-ekvant-cyan/60 bg-ekvant-cyanSoft/40 px-3 py-1.5 text-xs font-semibold text-ekvant-navy"
        >
          <MapPin className="h-3.5 w-3.5 text-ekvant-royal" />
          Navigate (Maps)
        </a>

        {b.status === 'Technician Assigned' ? (
          <>
            <button
              type="button"
              onClick={() => acceptJob(b)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <CheckCircle className="h-3.5 w-3.5" />
              Accept Job
            </button>
            <button
              type="button"
              onClick={() => setRejectTarget(b)}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </button>
          </>
        ) : (
          <Link
            to={`/mechanic/jobs/${b.id}`}
            className="inline-flex items-center gap-1 rounded-xl bg-ekvant-royal px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-navy"
          >
            Open Job Workflow
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-ekvant-navy">My Field Availability</h2>
          <p className="text-xs text-slate-500">Keep your availability status updated for dispatch.</p>
        </div>
        <select
          value={profile?.availability_status || 'Available'}
          onChange={(e) => updateAvailability(e.target.value as MechanicAvailability)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-ekvant-navy"
        >
          {MECHANIC_AVAILABILITY_STATUSES.filter((s) => s !== 'Inactive').map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading your assigned jobs...</p>
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-ekvant-navy">
              Today&apos;s Assigned Jobs ({todayJobs.length})
            </h3>
            {todayJobs.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                No jobs scheduled for today.
              </p>
            ) : (
              todayJobs.map(renderCard)
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
              Upcoming Assigned Jobs ({upcomingJobs.length})
            </h3>
            {upcomingJobs.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                No upcoming assigned jobs.
              </p>
            ) : (
              upcomingJobs.map(renderCard)
            )}
          </div>
        </>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={rejectJob} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-ekvant-navy">Reject Job {rejectTarget.booking_code}</h3>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide reason for rejecting this job..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="rounded-xl border px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white">
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
