import { useEffect, useState } from 'react';
import { Search, Edit3, PhoneCall, MessageCircle, History } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { buildWhatsAppLink, formatDate } from '../../lib/formatters';
import type { Booking, Customer } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function CareCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [history, setHistory] = useState<Booking[]>([]);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await supabase.from('customers').select('*').order('created_at', { ascending: false });
    setCustomers((data as Customer[]) ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['customers', 'bookings'], load);

  const openHistory = async (cust: Customer) => {
    setSelected(cust);
    const { data } = await supabase
      .from('bookings')
      .select('*')
      .eq('customer_id', cust.id)
      .order('created_at', { ascending: false });
    setHistory((data as Booking[]) ?? []);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    await supabase
      .from('customers')
      .update({
        full_name: editing.full_name,
        address: editing.address,
        area: editing.area,
        landmark: editing.landmark,
        next_service_reminder_date: editing.next_service_reminder_date,
        notes: editing.notes,
      })
      .eq('id', editing.id);
    setSaving(false);
    setEditing(null);
    load();
  };

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    return !q || c.full_name.toLowerCase().includes(q) || c.mobile.includes(q) || c.area.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-ekvant-navy">Customer Directory &amp; Service History</h2>
        <p className="text-xs text-slate-500">View customer booking history, call/WhatsApp shortcuts, and update permitted contact details.</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer name, mobile, area..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Address &amp; Area</th>
              <th className="px-4 py-3">Next Reminder</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ekvant-navy">{c.full_name}</p>
                  <p className="text-xs text-slate-500">{c.mobile}</p>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {c.address} ({c.area})
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-700">
                  {formatDate(c.next_service_reminder_date)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <a
                      href={`tel:${c.mobile}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-ekvant-navy hover:bg-slate-50"
                      title="Call"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={buildWhatsAppLink(c.mobile)}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                      title="WhatsApp"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openHistory(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5" />
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(c)}
                      className="inline-flex items-center gap-1 rounded-lg bg-ekvant-royal px-2.5 py-1 text-xs font-semibold text-white hover:bg-ekvant-navy"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-ekvant-navy">{selected.full_name} — Service History</h3>
                <p className="text-xs text-slate-500">{selected.mobile} • {selected.address}, {selected.area}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold"
              >
                Close
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {history.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-ekvant-surface p-3">
                  <div>
                    <p className="text-sm font-bold text-ekvant-royal">{b.booking_code}</p>
                    <p className="text-xs text-slate-600">
                      {b.service_type} • {b.ac_brand} ({b.ac_type} × {b.unit_count}) • {formatDate(b.preferred_date)}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
              {history.length === 0 && <p className="text-xs text-slate-500">No bookings found for this customer.</p>}
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleSave} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-3">
            <h3 className="text-base font-bold text-ekvant-navy">Update Permitted Customer Details</h3>
            <input
              type="text"
              required
              value={editing.full_name}
              onChange={(e) => setEditing({ ...editing, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder="Full Name"
            />
            <input
              type="text"
              value={editing.address}
              onChange={(e) => setEditing({ ...editing, address: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder="Address"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={editing.area}
                onChange={(e) => setEditing({ ...editing, area: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                placeholder="Area"
              />
              <input
                type="text"
                value={editing.landmark || ''}
                onChange={(e) => setEditing({ ...editing, landmark: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                placeholder="Landmark"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Next Service Reminder Date</label>
              <input
                type="date"
                value={editing.next_service_reminder_date || ''}
                onChange={(e) => setEditing({ ...editing, next_service_reminder_date: e.target.value || null })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={editing.notes || ''}
              onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder="Notes"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
