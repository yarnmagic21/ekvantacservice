import { useEffect, useState } from 'react';
import { Star, PhoneCall } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/formatters';

interface CompletedJobForFeedback {
  id: string;
  booking_code: string;
  customer_id: string;
  service_type: string;
  preferred_date: string;
  customer?: { full_name: string; mobile: string };
}

export function CareFeedbackPage() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<CompletedJobForFeedback[]>([]);
  const [feedbackIds, setFeedbackIds] = useState<Set<string>>(new Set());
  const [activeJob, setActiveJob] = useState<CompletedJobForFeedback | null>(null);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');

  const load = async () => {
    const [bRes, fRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('id, booking_code, customer_id, service_type, preferred_date, customer:customers(full_name, mobile)')
        .eq('status', 'Completed')
        .order('updated_at', { ascending: false }),
      supabase.from('customer_feedback').select('booking_id'),
    ]);
    setJobs((bRes.data as unknown as CompletedJobForFeedback[]) ?? []);
    setFeedbackIds(new Set((fRes.data ?? []).map((x) => x.booking_id)));
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['bookings', 'customer_feedback'], load);

  const saveFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    await supabase.from('customer_feedback').insert({
      booking_id: activeJob.id,
      customer_id: activeJob.customer_id,
      rating,
      comments: comments || null,
      is_published: rating >= 4,
      collected_by: profile?.id,
    });
    setActiveJob(null);
    setComments('');
    setRating(5);
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-ekvant-navy">Post-Service Feedback Calls</h2>
        <p className="text-xs text-slate-500">Call customers after service completion to collect ratings and schedule next reminders.</p>
      </div>

      <div className="grid gap-3">
        {jobs.map((j) => {
          const collected = feedbackIds.has(j.id);
          return (
            <div key={j.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm font-bold text-ekvant-royal">{j.booking_code} — {j.service_type}</p>
                <p className="text-xs text-slate-700">{j.customer?.full_name} ({j.customer?.mobile}) • {formatDate(j.preferred_date)}</p>
              </div>
              <div className="flex items-center gap-2">
                {j.customer?.mobile && (
                  <a
                    href={`tel:${j.customer.mobile}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekvant-navy"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call Customer
                  </a>
                )}
                {collected ? (
                  <span className="rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                    Feedback Collected
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveJob(j)}
                    className="rounded-xl bg-ekvant-royal px-3 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-navy"
                  >
                    Record Feedback
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {jobs.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No completed jobs awaiting feedback yet.
          </div>
        )}
      </div>

      {activeJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={saveFeedback} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-ekvant-navy">Record Customer Rating ({activeJob.booking_code})</h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" onClick={() => setRating(s)}>
                  <Star className={`h-7 w-7 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Customer remarks..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveJob(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
                Save Feedback
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
