import { useEffect, useState } from 'react';
import { Plus, AlertTriangle, CalendarCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { formatDate, formatINR } from '../../lib/formatters';
import type { AmcContract, CommercialClient } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminAmcPage() {
  const [contracts, setContracts] = useState<AmcContract[]>([]);
  const [clients, setClients] = useState<CommercialClient[]>([]);
  const [showNew, setShowNew] = useState(false);

  const [form, setForm] = useState({
    commercial_client_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    ac_units_count: 10,
    included_visits: 4,
    service_frequency: 'Quarterly',
    contract_amount: 25000,
    payment_schedule: 'Quarterly',
    notes: '',
  });

  const load = async () => {
    const [aRes, cRes] = await Promise.all([
      supabase.from('amc_contracts').select('*, commercial_client:commercial_clients(id, org_name, contact_person, mobile)').order('end_date', { ascending: true }),
      supabase.from('commercial_clients').select('*').order('org_name'),
    ]);
    setContracts((aRes.data as unknown as AmcContract[]) ?? []);
    const cList = (cRes.data as CommercialClient[]) ?? [];
    setClients(cList);
    if (!form.commercial_client_id && cList[0]) setForm((p) => ({ ...p, commercial_client_id: cList[0].id }));
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['amc_contracts', 'commercial_clients', 'amc_scheduled_visits'], load);

  const createContract = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: created } = await supabase
      .from('amc_contracts')
      .insert({ ...form, contract_code: '' })
      .select('id, start_date, included_visits')
      .single();

    if (created) {
      const startMs = new Date(created.start_date).getTime();
      const stepDays = Math.floor(365 / Math.max(1, created.included_visits));
      const visits = Array.from({ length: created.included_visits }).map((_, idx) => ({
        amc_contract_id: created.id,
        scheduled_date: new Date(startMs + idx * stepDays * 86400000).toISOString().slice(0, 10),
        status: 'Scheduled',
      }));
      await supabase.from('amc_scheduled_visits').insert(visits);
    }

    setShowNew(false);
    load();
  };

  const in30Days = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const expiringSoon = contracts.filter((c) => c.end_date <= in30Days && c.status !== 'Cancelled');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Annual Maintenance Contracts (AMC)</h2>
          <p className="text-xs text-slate-500">Manage commercial contracts, scheduled service visits, renewal &amp; expiry alerts.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-1 rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          New AMC Contract
        </button>
      </div>

      {expiringSoon.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Renewal / Expiry Alert ({expiringSoon.length} contract(s) within 30 days)</p>
            <p>{expiringSoon.map((e) => `${e.contract_code} (${e.commercial_client?.org_name} — ends ${formatDate(e.end_date)})`).join(' • ')}</p>
          </div>
        </div>
      )}

      {showNew && (
        <form onSubmit={createContract} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Commercial Client *</label>
            <select required value={form.commercial_client_id} onChange={(e) => setForm({ ...form, commercial_client_id: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
              {clients.length === 0 ? <option value="">Add a commercial client first...</option> : clients.map((c) => <option key={c.id} value={c.id}>{c.org_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Start Date *</label>
            <input type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">End Date *</label>
            <input type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">AC Units Covered</label>
            <input type="number" min={1} value={form.ac_units_count} onChange={(e) => setForm({ ...form, ac_units_count: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Included Service Visits</label>
            <input type="number" min={1} value={form.included_visits} onChange={(e) => setForm({ ...form, included_visits: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Contract Amount (₹)</label>
            <input type="number" min={0} value={form.contract_amount} onChange={(e) => setForm({ ...form, contract_amount: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Service Frequency</label>
            <select value={form.service_frequency} onChange={(e) => setForm({ ...form, service_frequency: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
              <option value="Monthly">Monthly</option>
              <option value="Quarterly">Quarterly</option>
              <option value="Half-Yearly">Half-Yearly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Payment Schedule</label>
            <select value={form.payment_schedule} onChange={(e) => setForm({ ...form, payment_schedule: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
              <option value="Full Upfront">Full Upfront</option>
              <option value="Quarterly">Quarterly</option>
              <option value="Half-Yearly">Half-Yearly</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={clients.length === 0} className="w-full rounded-xl bg-ekvant-royal px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
              Create AMC &amp; Schedule Visits
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {contracts.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-ekvant-royal">{c.contract_code}</span>
                <StatusBadge status={c.status} />
              </div>
              <p className="mt-1 text-base font-bold text-ekvant-navy">{c.commercial_client?.org_name}</p>
              <p className="text-xs text-slate-600">
                {formatDate(c.start_date)} → {formatDate(c.end_date)} • {c.ac_units_count} Units • {c.included_visits} Visits ({c.service_frequency})
              </p>
            </div>
            <div className="text-right">
              <p className="text-base font-extrabold text-ekvant-navy">{formatINR(c.contract_amount)}</p>
              <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                <CalendarCheck className="h-3.5 w-3.5" />
                {c.payment_schedule}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
