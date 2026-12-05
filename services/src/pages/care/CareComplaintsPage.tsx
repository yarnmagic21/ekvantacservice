import { useEffect, useState } from 'react';
import { Plus, Forward, PhoneCall, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { COMPLAINT_PRIORITIES } from '../../lib/constants';
import { formatDateTime } from '../../lib/formatters';
import type { Customer, TicketPriority, TicketStatus } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

interface TicketRow {
  id: string;
  ticket_code: string;
  record_type: 'enquiry' | 'complaint';
  customer_id: string;
  category: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  forwarded_to_admin: boolean;
  follow_up_at: string | null;
  created_at: string;
  customer?: { full_name: string; mobile: string };
}

interface CallLogRow {
  id: string;
  outcome: string;
  notes: string | null;
  next_follow_up_at: string | null;
  created_at: string;
  customer?: { full_name: string; mobile: string };
}

export function CareComplaintsPage() {
  const { profile } = useAuth();
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [callLogs, setCallLogs] = useState<CallLogRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showNew, setShowNew] = useState(false);

  const [recordType, setRecordType] = useState<'enquiry' | 'complaint'>('complaint');
  const [customerId, setCustomerId] = useState('');
  const [category, setCategory] = useState('Service Quality');
  const [priority, setPriority] = useState<TicketPriority>('Normal');
  const [description, setDescription] = useState('');
  const [followUpAt, setFollowUpAt] = useState('');

  const [callCustId, setCallCustId] = useState('');
  const [callOutcome, setCallOutcome] = useState('Follow-up Completed');
  const [callNotes, setCallNotes] = useState('');

  const load = async () => {
    const [tRes, cRes, logRes] = await Promise.all([
      supabase
        .from('enquiries_and_complaints')
        .select('*, customer:customers(full_name, mobile)')
        .order('created_at', { ascending: false }),
      supabase.from('customers').select('*').order('full_name'),
      supabase
        .from('call_logs')
        .select('*, customer:customers(full_name, mobile)')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
    setTickets((tRes.data as unknown as TicketRow[]) ?? []);
    const custList = (cRes.data as Customer[]) ?? [];
    setCustomers(custList);
    if (!customerId && custList[0]) setCustomerId(custList[0].id);
    if (!callCustId && custList[0]) setCallCustId(custList[0].id);
    setCallLogs((logRes.data as unknown as CallLogRow[]) ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['enquiries_and_complaints', 'call_logs', 'customers'], load);

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return;
    await supabase.from('enquiries_and_complaints').insert({
      ticket_code: '',
      record_type: recordType,
      customer_id: customerId,
      category,
      description,
      priority,
      status: 'Open',
      assigned_to: profile?.id,
      follow_up_at: followUpAt ? new Date(followUpAt).toISOString() : null,
      created_by: profile?.id,
    });
    setDescription('');
    setShowNew(false);
    load();
  };

  const forwardToAdmin = async (id: string) => {
    await supabase
      .from('enquiries_and_complaints')
      .update({ status: 'Forwarded to Admin', forwarded_to_admin: true })
      .eq('id', id);
    load();
  };

  const resolveTicket = async (id: string) => {
    await supabase
      .from('enquiries_and_complaints')
      .update({ status: 'Resolved', resolved_at: new Date().toISOString() })
      .eq('id', id);
    load();
  };

  const logCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callCustId || !profile?.id) return;
    await supabase.from('call_logs').insert({
      customer_id: callCustId,
      staff_id: profile.id,
      call_direction: 'outbound',
      outcome: callOutcome,
      notes: callNotes,
    });
    setCallNotes('');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Enquiries, Complaints &amp; Call Register</h2>
          <p className="text-xs text-slate-500">Log enquiries, track priority complaints, schedule follow-ups, and escalate unresolved issues to Admin.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white hover:bg-ekvant-navy"
        >
          <Plus className="h-4 w-4" />
          New Enquiry / Complaint
        </button>
      </div>

      {showNew && (
        <form onSubmit={createTicket} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm grid gap-4 sm:grid-cols-2">
          <select
            value={recordType}
            onChange={(e) => setRecordType(e.target.value as 'enquiry' | 'complaint')}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="complaint">Complaint (CMP)</option>
            <option value="enquiry">Enquiry (ENQ)</option>
          </select>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            required
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} ({c.mobile})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (e.g. Cooling, Delay, Pricing)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {COMPLAINT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                Priority: {p}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the customer's enquiry or complaint..."
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <div>
            <label className="text-xs font-semibold text-slate-600">Follow-up Reminder (Optional)</label>
            <input
              type="datetime-local"
              value={followUpAt}
              onChange={(e) => setFollowUpAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
              Create Ticket
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-ekvant-royal">{t.ticket_code}</span>
                    <StatusBadge status={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {t.customer?.full_name} ({t.customer?.mobile}) — {t.category}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">{t.description}</p>
                  {t.follow_up_at && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                      Follow-up: {formatDateTime(t.follow_up_at)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {t.status !== 'Resolved' && !t.forwarded_to_admin && (
                    <button
                      type="button"
                      onClick={() => forwardToAdmin(t.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-800 hover:bg-purple-100"
                    >
                      <Forward className="h-3.5 w-3.5" />
                      Forward to Admin
                    </button>
                  )}
                  {t.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={() => resolveTicket(t.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {tickets.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No enquiries or complaints logged yet.
            </div>
          )}
        </div>

        <div className="space-y-4">
          <form onSubmit={logCall} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-ekvant-navy">
              <PhoneCall className="h-4 w-4 text-ekvant-royal" />
              Log Customer Call
            </h3>
            <select
              value={callCustId}
              onChange={(e) => setCallCustId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              required
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.mobile})
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={callOutcome}
              onChange={(e) => setCallOutcome(e.target.value)}
              placeholder="Call outcome"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={callNotes}
              onChange={(e) => setCallNotes(e.target.value)}
              placeholder="Notes from call..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button type="submit" className="w-full rounded-xl bg-ekvant-navy py-2 text-xs font-semibold text-white">
              Save Call Record
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-ekvant-navy">Recent Call History</h3>
            <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto">
              {callLogs.map((log) => (
                <div key={log.id} className="rounded-xl bg-ekvant-surface p-2.5 text-xs">
                  <p className="font-semibold text-ekvant-navy">{log.customer?.full_name} — {log.outcome}</p>
                  {log.notes && <p className="text-slate-600">{log.notes}</p>}
                  <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(log.created_at)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
