import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PhoneIncoming, AlertCircle, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../lib/formatters';
import { StatusBadge } from '../../components/StatusBadge';

export function CareDashboardPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    newBookings: 0,
    awaitingFeedback: 0,
    openComplaints: 0,
    callsToday: 0,
    remindersDue: 0,
  });
  const [recentBookings, setRecentBookings] = useState<
    Array<{
      id: string;
      booking_code: string;
      service_type: string;
      preferred_date: string;
      status: string;
      customer: { full_name: string; mobile: string } | null;
    }>
  >([]);

  const load = useCallback(async () => {
      const todayStr = new Date().toISOString().slice(0, 10);
      const todayIsoStart = `${todayStr}T00:00:00.000Z`;

      const [newRes, completedRes, complaintsRes, callsRes, remRes, recentRes] = await Promise.all([
        supabase.from('bookings').select('id', { count: 'exact', head: true }).in('status', ['New Booking', 'Customer Care Confirmation']),
        supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'Completed'),
        supabase.from('enquiries_and_complaints').select('id', { count: 'exact', head: true }).neq('status', 'Resolved'),
        supabase
          .from('call_logs')
          .select('id', { count: 'exact', head: true })
          .eq('staff_id', profile?.id ?? '')
          .gte('created_at', todayIsoStart),
        supabase
          .from('customers')
          .select('id', { count: 'exact', head: true })
          .lte('next_service_reminder_date', todayStr),
        supabase
          .from('bookings')
          .select('id, booking_code, service_type, preferred_date, status, customer:customers(full_name, mobile)')
          .order('created_at', { ascending: false })
          .limit(6),
      ]);

      setStats({
        newBookings: newRes.count ?? 0,
        awaitingFeedback: completedRes.count ?? 0,
        openComplaints: complaintsRes.count ?? 0,
        callsToday: callsRes.count ?? 0,
        remindersDue: remRes.count ?? 0,
      });
      setRecentBookings((recentRes.data as unknown as typeof recentBookings) ?? []);
      setLoading(false);
    }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeSync(['bookings', 'enquiries_and_complaints', 'call_logs', 'customers'], load);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading Customer Care dashboard...</p>;
  }

  const cards = [
    { label: 'New / To Confirm', value: stats.newBookings, icon: <ClipboardList className="h-5 w-5 text-ekvant-royal" />, to: '/care/bookings' },
    { label: 'Open Enquiries & Complaints', value: stats.openComplaints, icon: <AlertCircle className="h-5 w-5 text-amber-600" />, to: '/care/complaints' },
    { label: 'Completed Jobs (Feedback)', value: stats.awaitingFeedback, icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />, to: '/care/feedback' },
    { label: 'Calls Logged Today', value: stats.callsToday, icon: <PhoneIncoming className="h-5 w-5 text-ekvant-royal" />, to: '/care/complaints' },
    { label: 'Service Reminders Due', value: stats.remindersDue, icon: <CalendarClock className="h-5 w-5 text-rose-600" />, to: '/care/customers' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-ekvant-royal"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{c.label}</span>
              {c.icon}
            </div>
            <p className="mt-2 text-2xl font-extrabold text-ekvant-navy">{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ekvant-navy">Latest Customer Bookings</h2>
          <Link to="/care/bookings" className="text-xs font-semibold text-ekvant-royal hover:underline">
            Manage All →
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-2 pr-4">Booking ID</th>
                <th className="py-2 pr-4">Customer</th>
                <th className="py-2 pr-4">Service</th>
                <th className="py-2 pr-4">Preferred Date</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentBookings.map((b) => (
                <tr key={b.id}>
                  <td className="py-3 pr-4 font-semibold text-ekvant-navy">{b.booking_code}</td>
                  <td className="py-3 pr-4">
                    <p className="font-medium">{b.customer?.full_name}</p>
                    <p className="text-xs text-slate-500">{b.customer?.mobile}</p>
                  </td>
                  <td className="py-3 pr-4">{b.service_type}</td>
                  <td className="py-3 pr-4 text-xs text-slate-600">{formatDateTime(b.preferred_date)}</td>
                  <td className="py-3">
                    <StatusBadge status={b.status} />
                  </td>
                </tr>
              ))}
              {recentBookings.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                    No bookings recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
