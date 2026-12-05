import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatINR } from '../../lib/formatters';
import type { MechanicCommission } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function MechanicCommissionsPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<MechanicCommission[]>([]);

  const loadCommissions = useCallback(async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('mechanic_commissions')
      .select('*, booking:bookings(booking_code, service_type, preferred_date)')
      .eq('mechanic_id', profile.id)
      .order('created_at', { ascending: false });
    setItems((data as unknown as MechanicCommission[]) ?? []);
  }, [profile?.id]);

  useEffect(() => {
    loadCommissions();
  }, [loadCommissions]);

  useRealtimeSync(['mechanic_commissions'], loadCommissions, Boolean(profile?.id));

  const totalEarned = items.reduce((s, c) => s + Number(c.commission_amount), 0);
  const totalPaid = items.filter((c) => c.status === 'Paid').reduce((s, c) => s + Number(c.commission_amount), 0);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-ekvant-navy">My Commission &amp; Payout History</h2>
        <p className="text-xs text-slate-500">Shows strictly your own commission records.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Total Earned</p>
          <p className="mt-1 text-xl font-extrabold text-ekvant-navy">{formatINR(totalEarned)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Paid Out</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-600">{formatINR(totalPaid)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Pending Payout</p>
          <p className="mt-1 text-xl font-extrabold text-amber-600">{formatINR(totalEarned - totalPaid)}</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Payout Date &amp; Ref</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-bold text-ekvant-royal">{c.booking?.booking_code}</p>
                  <p className="text-xs text-slate-500">{c.booking?.service_type} • {formatDate(c.booking?.preferred_date)}</p>
                </td>
                <td className="px-4 py-3 font-bold text-ekvant-navy">{formatINR(c.commission_amount)}</td>
                <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {c.payout_date ? `${formatDate(c.payout_date)} (${c.payout_reference || 'Paid'})` : 'Pending'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
