import { useCallback, useEffect, useState } from 'react';
import { Search, History, PhoneCall, MessageCircle, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { buildWhatsAppLink, formatDate, formatINR } from '../../lib/formatters';
import type { Booking, Customer, Invoice } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';

export function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    const { data } = await supabase.from('customers').select('*').order('created_at', { ascending: false });
    setCustomers((data as Customer[]) ?? []);
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useRealtimeSync(['customers', 'bookings', 'invoices'], loadCustomers);

  const openHistory = async (cust: Customer) => {
    setSelected(cust);
    const [bRes, iRes] = await Promise.all([
      supabase.from('bookings').select('*').eq('customer_id', cust.id).order('created_at', { ascending: false }),
      supabase.from('invoices').select('*').eq('customer_id', cust.id).order('invoice_date', { ascending: false }),
    ]);
    setBookings((bRes.data as Booking[]) ?? []);
    setInvoices((iRes.data as Invoice[]) ?? []);
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const { count: invCount, error: invErr } = await supabase
      .from('invoices')
      .select('id', { count: 'exact', head: true })
      .eq('customer_id', deleteTarget.id);

    if (invErr) {
      setErrorMsg(invErr.message);
      setDeleteTarget(null);
      return;
    }
    if ((invCount ?? 0) > 0) {
      setErrorMsg(`Cannot delete ${deleteTarget.full_name} because ${invCount} invoice(s) exist for this customer.`);
      setDeleteTarget(null);
      return;
    }

    await supabase.from('enquiries_and_complaints').delete().eq('customer_id', deleteTarget.id);
    const { error: bookDelErr } = await supabase.from('bookings').delete().eq('customer_id', deleteTarget.id);
    if (bookDelErr) {
      setErrorMsg(bookDelErr.message);
      setDeleteTarget(null);
      return;
    }

    const { error: custDelErr } = await supabase.from('customers').delete().eq('id', deleteTarget.id);
    if (custDelErr) {
      setErrorMsg(custDelErr.message);
      setDeleteTarget(null);
      return;
    }

    if (selected?.id === deleteTarget.id) setSelected(null);
    setSuccessMsg(`Customer ${deleteTarget.full_name} (${deleteTarget.mobile}) deleted.`);
    setDeleteTarget(null);
    loadCustomers();
  };

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    return !q || c.full_name.toLowerCase().includes(q) || c.mobile.includes(q) || c.area.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-ekvant-navy">All Customers &amp; Complete Service History</h2>
        <p className="text-xs text-slate-500">Full customer directory with booking and billing history.</p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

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
              <th className="px-4 py-3">Address</th>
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
                <td className="px-4 py-3 text-xs text-slate-600">{c.address} ({c.area})</td>
                <td className="px-4 py-3 text-xs">{formatDate(c.next_service_reminder_date)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <a href={`tel:${c.mobile}`} className="rounded-lg border p-1.5 text-ekvant-navy"><PhoneCall className="h-3.5 w-3.5" /></a>
                    <a href={buildWhatsAppLink(c.mobile)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 p-1.5 text-white"><MessageCircle className="h-3.5 w-3.5" /></a>
                    <button
                      type="button"
                      onClick={() => openHistory(c)}
                      className="inline-flex items-center gap-1 rounded-lg bg-ekvant-royal px-3 py-1 text-xs font-semibold text-white"
                    >
                      <History className="h-3.5 w-3.5" />
                      Full History
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(c)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete Customer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-ekvant-navy">{selected.full_name} ({selected.mobile})</h3>
                <p className="text-xs text-slate-500">{selected.address}, {selected.area}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Close</button>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500">Service Bookings ({bookings.length})</h4>
              <div className="mt-2 space-y-2">
                {bookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-xl bg-ekvant-surface p-3 text-xs">
                    <div>
                      <span className="font-bold text-ekvant-royal">{b.booking_code}</span> — {b.service_type} ({b.ac_brand}) on {formatDate(b.preferred_date)}
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500">Invoices ({invoices.length})</h4>
              <div className="mt-2 space-y-2">
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded-xl bg-ekvant-surface p-3 text-xs">
                    <div>
                      <span className="font-bold text-ekvant-navy">{inv.invoice_number}</span> • Total {formatINR(inv.total_amount)} • Pending {formatINR(inv.pending_amount)}
                    </div>
                    <StatusBadge status={inv.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Customer?"
        message={`Permanently delete ${deleteTarget?.full_name} (${deleteTarget?.mobile}) and their non-invoiced bookings? Customers with invoices cannot be deleted.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCustomer}
      />
    </div>
  );
}
