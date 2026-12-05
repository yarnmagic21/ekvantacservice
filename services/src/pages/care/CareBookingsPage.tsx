import { useEffect, useState } from 'react';
import { PhoneCall, MessageCircle, Search, CalendarPlus, CheckCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { BOOKING_STATUSES } from '../../lib/constants';
import { buildWhatsAppLink, formatDate } from '../../lib/formatters';
import type { Booking } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function CareBookingsPage() {
  const { profile } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [mechanics, setMechanics] = useState<Record<string, { full_name: string; mobile: string; availability_status: string }>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [reminderBooking, setReminderBooking] = useState<Booking | null>(null);
  const [reminderDate, setReminderDate] = useState('');

  const loadData = async () => {
    setLoading(true);
    const [bRes, mRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('*, customer:customers(*)')
        .order('created_at', { ascending: false }),
      supabase.rpc('get_mechanic_roster'),
    ]);

    const mechMap: Record<string, { full_name: string; mobile: string; availability_status: string }> = {};
    if (Array.isArray(mRes.data)) {
      for (const m of mRes.data) {
        mechMap[m.id] = {
          full_name: m.full_name,
          mobile: m.mobile,
          availability_status: m.availability_status,
        };
      }
    }
    setMechanics(mechMap);
    setBookings((bRes.data as unknown as Booking[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useRealtimeSync(['bookings', 'customers', 'staff_profiles'], loadData);

  const updateCareStatus = async (booking: Booking, nextStatus: 'Customer Care Confirmation' | 'Confirmed' | 'Cancelled' | 'Rescheduled') => {
    setFeedbackMsg(null);
    const { error } = await supabase
      .from('bookings')
      .update({ status: nextStatus, confirmed_by: profile?.id })
      .eq('id', booking.id);

    if (error) {
      setFeedbackMsg(`Error: ${error.message}`);
      return;
    }

    await supabase.from('booking_status_history').insert({
      booking_id: booking.id,
      from_status: booking.status,
      to_status: nextStatus,
      changed_by: profile?.id,
      changed_by_role: 'customer_care',
      note: `Updated by Customer Care (${profile?.full_name})`,
    });

    if (booking.customer_id && profile?.id) {
      await supabase.from('call_logs').insert({
        customer_id: booking.customer_id,
        booking_id: booking.id,
        staff_id: profile.id,
        call_direction: 'outbound',
        outcome: `Booking marked ${nextStatus}`,
        notes: `Confirmation call for ${booking.booking_code}`,
      });
    }

    setFeedbackMsg(`Booking ${booking.booking_code} updated to ${nextStatus}.`);
    loadData();
  };

  const saveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderBooking || !reminderDate) return;
    await supabase
      .from('customers')
      .update({ next_service_reminder_date: reminderDate })
      .eq('id', reminderBooking.customer_id);
    setFeedbackMsg(`Next service reminder set for ${reminderBooking.customer?.full_name} on ${reminderDate}.`);
    setReminderBooking(null);
    setReminderDate('');
    loadData();
  };

  const filtered = bookings.filter((b) => {
    const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      b.booking_code.toLowerCase().includes(q) ||
      (b.customer?.full_name ?? '').toLowerCase().includes(q) ||
      (b.customer?.mobile ?? '').includes(q) ||
      b.area.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Booking Confirmation &amp; Status Queue</h2>
          <p className="text-xs text-slate-500">Call customers to confirm details, check assigned technician status, or schedule next reminders.</p>
        </div>
      </div>

      {feedbackMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Booking ID, customer name, mobile, area..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-ekvant-royal focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-ekvant-royal focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading bookings...</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const mech = b.assigned_mechanic_id ? mechanics[b.assigned_mechanic_id] : null;
            return (
              <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-ekvant-royal">{b.booking_code}</span>
                      <StatusBadge status={b.status} />
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {b.service_type} • {b.ac_brand} ({b.ac_type} × {b.unit_count})
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      {b.customer?.full_name} — {b.customer?.mobile}
                      {b.alternate_mobile && <span className="ml-2 text-xs font-medium text-slate-600">• Alt: {b.alternate_mobile}</span>}
                    </p>
                    <p className="text-xs text-slate-600">
                      {b.address}, {b.area} {b.landmark ? `(Near ${b.landmark})` : ''}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Preferred: {formatDate(b.preferred_date)} ({b.preferred_slot})
                      {mech ? ` • Technician: ${mech.full_name} (${mech.availability_status})` : ' • Technician: Not Assigned Yet'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {b.customer?.mobile && (
                      <>
                        <a
                          href={`tel:${b.customer.mobile}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekvant-navy hover:bg-slate-50"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          Call
                        </a>
                        <a
                          href={buildWhatsAppLink(
                            b.customer.mobile,
                            `Namaste ${b.customer.full_name}, regarding your EKVANT AC SERVICE booking ${b.booking_code} (${b.service_type}).`,
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </>
                    )}

                    {b.alternate_mobile && (
                      <a
                        href={`tel:${b.alternate_mobile}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        Alt Call
                      </a>
                    )}
                    {b.status === 'New Booking' && (
                      <button
                        type="button"
                        onClick={() => updateCareStatus(b, 'Customer Care Confirmation')}
                        className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Start Confirmation
                      </button>
                    )}

                    {['New Booking', 'Customer Care Confirmation', 'Rescheduled'].includes(b.status) && (
                      <button
                        type="button"
                        onClick={() => updateCareStatus(b, 'Confirmed')}
                        className="rounded-xl bg-ekvant-royal px-3 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-navy"
                      >
                        Mark Confirmed
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setReminderBooking(b);
                        setReminderDate(b.customer?.next_service_reminder_date || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-ekvant-cyan/50 bg-ekvant-cyanSoft/40 px-3 py-1.5 text-xs font-semibold text-ekvant-navy hover:bg-ekvant-cyanSoft"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Next Reminder
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No bookings match your search or filter.
            </div>
          )}
        </div>
      )}

      {reminderBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={saveReminder} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-ekvant-navy">Set Next Service Reminder</h3>
            <p className="mt-1 text-xs text-slate-500">
              Customer: {reminderBooking.customer?.full_name} ({reminderBooking.customer?.mobile})
            </p>
            <input
              type="date"
              required
              value={reminderDate}
              onChange={(e) => setReminderDate(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReminderBooking(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
                Save Reminder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
