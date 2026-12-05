import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/formatters';
import type { Booking } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function MechanicHistoryPage() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<Booking[]>([]);

  const loadHistory = useCallback(async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('bookings')
      .select('*, customer:customers(full_name)')
      .eq('assigned_mechanic_id', profile.id)
      .in('status', ['Completed', 'Cancelled'])
      .order('updated_at', { ascending: false });
    setJobs((data as unknown as Booking[]) ?? []);
  }, [profile?.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useRealtimeSync(['bookings'], loadHistory, Boolean(profile?.id));

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-ekvant-navy">My Completed Job History</h2>
      <div className="space-y-3">
        {jobs.map((j) => (
          <div key={j.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <p className="text-sm font-bold text-ekvant-royal">{j.booking_code} — {j.service_type}</p>
              <p className="text-xs text-slate-600">{j.customer?.full_name} • {j.area} • {formatDate(j.preferred_date)}</p>
            </div>
            <StatusBadge status={j.status} />
          </div>
        ))}
        {jobs.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No completed jobs recorded yet.
          </p>
        )}
      </div>
    </div>
  );
}
