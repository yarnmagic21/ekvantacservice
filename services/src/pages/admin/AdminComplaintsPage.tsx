import { useEffect, useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { formatDateTime } from '../../lib/formatters';
import { StatusBadge } from '../../components/StatusBadge';

interface ComplaintRow {
  id: string;
  ticket_code: string;
  record_type: string;
  category: string;
  description: string;
  priority: string;
  status: string;
  forwarded_to_admin: boolean;
  created_at: string;
  customer?: { full_name: string; mobile: string };
}

interface FeedbackRow {
  id: string;
  rating: number;
  comments: string | null;
  is_published: boolean;
  created_at: string;
  customer?: { full_name: string };
  booking?: { booking_code: string; service_type: string };
}

export function AdminComplaintsPage() {
  const [tickets, setTickets] = useState<ComplaintRow[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);

  const load = async () => {
    const [tRes, fRes] = await Promise.all([
      supabase.from('enquiries_and_complaints').select('*, customer:customers(full_name, mobile)').order('created_at', { ascending: false }),
      supabase.from('customer_feedback').select('*, customer:customers(full_name), booking:bookings(booking_code, service_type)').order('created_at', { ascending: false }),
    ]);
    setTickets((tRes.data as unknown as ComplaintRow[]) ?? []);
    setFeedbacks((fRes.data as unknown as FeedbackRow[]) ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['enquiries_and_complaints', 'customer_feedback'], load);

  const resolve = async (id: string) => {
    await supabase.from('enquiries_and_complaints').update({ status: 'Resolved', resolved_at: new Date().toISOString() }).eq('id', id);
    load();
  };

  const togglePublish = async (f: FeedbackRow) => {
    await supabase.from('customer_feedback').update({ is_published: !f.is_published }).eq('id', f.id);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-ekvant-navy">Complaints, Escalations &amp; Customer Feedback</h2>
        <p className="text-xs text-slate-500">Review unresolved complaints forwarded by Customer Care and moderate published reviews.</p>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-ekvant-navy">All Enquiries &amp; Complaints</h3>
        {tickets.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-ekvant-royal">{t.ticket_code}</span>
                <StatusBadge status={t.priority} />
                <StatusBadge status={t.status} />
                {t.forwarded_to_admin && <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-800">Escalated</span>}
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">{t.customer?.full_name} ({t.customer?.mobile}) — {t.category}</p>
              <p className="text-xs text-slate-600">{t.description}</p>
              <p className="text-[11px] text-slate-400">{formatDateTime(t.created_at)}</p>
            </div>
            {t.status !== 'Resolved' && (
              <button
                type="button"
                onClick={() => resolve(t.id)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Resolved
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-ekvant-navy">Customer Feedback &amp; Ratings</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {feedbacks.map((f) => (
            <div key={f.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: f.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400" />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => togglePublish(f)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    f.is_published ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f.is_published ? 'Published on Website' : 'Hidden'}
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-700">{f.comments || 'No comment provided.'}</p>
              <p className="mt-1 text-xs text-slate-500">
                {f.customer?.full_name} • {f.booking?.booking_code} ({f.booking?.service_type})
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
